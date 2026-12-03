#!/usr/bin/env node
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { Command } from "commander";
import YAML from "yaml";
import { ProjectConfigSchema, type ProjectConfig } from "../schema/config.schema.js";
import { inventoryProject } from "../ingest/inventory.js";
import { planProject } from "../plan/tasks.js";
import { recordTask } from "../record/runner.js";
import { buildTask } from "../render/docs/build-md.js";
import { buildVideo } from "../render/video/build-video.js";
import { buildSubtitles } from "../render/subtitles/srt.js";
import { verifyProject } from "../verify/verify.js";
import { loadManifest, findProjectManifest } from "../demo/manifest.js";
import { validateManifest } from "../demo/validate.js";
import { runTask } from "../demo/run.js";
import { buildTutorialHtml, buildTutorialFolder } from "../render/html/build-html.js";

const program = new Command();
program
  .name("tutorial-clientes")
  .description("Genera manuales de usuario final (doc + video/html) desde URL, ruta local o manifest")
  .version("0.1.0");

function projectDir(name: string) {
  return path.resolve(process.cwd(), "projects", name);
}

function configPath(name: string) {
  return path.join(projectDir(name), "tutorial.config.yaml");
}

function loadConfig(name: string): ProjectConfig {
  const p = configPath(name);
  if (!fs.existsSync(p)) throw new Error(`No existe config: ${p}. Ejecuta init primero.`);
  const raw = YAML.parse(fs.readFileSync(p, "utf8"));
  return ProjectConfigSchema.parse(raw);
}

function ensureManifest(project: string, manifestPath?: string) {
  const loaded = loadManifest(project, manifestPath);
  if (!loaded) {
    const hint = manifestPath ?? findProjectManifest(project) ?? `projects/${project}/demo/tutorial.manifest.json`;
    throw new Error(`No se encontró manifest. Ruta buscada: ${hint}`);
  }
  return loaded;
}

program
  .command("init")
  .requiredOption("--name <name>", "Nombre del proyecto documentado")
  .requiredOption("--url <url>", "URL base demo/local")
  .option("--source <path>", "Ruta local del repo/proyecto")
  .option("--serve <command>", "Comando para levantar app local")
  .action((opts) => {
    const dir = projectDir(opts.name);
    fs.mkdirSync(dir, { recursive: true });
    const config = {
      name: opts.name,
      base_url: opts.url,
      source_path: opts.source,
      serve_command: opts.serve,
      data_policy: "demo-only",
      locale: "es",
      auth: { strategy: "none" },
      record: {
        viewport: { width: 1280, height: 720 },
        color_scheme: "light",
        wait_after_action_ms: 600,
        screenshot: "on-step"
      },
      render: { docs_format: "markdown", video: true, voice: "none", subtitles: true },
      tasks: [
        {
          id: "ejemplo-login",
          role: "Usuario",
          goal: "Iniciar sesión",
          steps: [
            { say: "Abre la pantalla de acceso.", goto: "/login" },
            { say: "Completa tus datos y entra.", click: "role=button[name='Entrar']" }
          ]
        }
      ]
    };
    const parsed = ProjectConfigSchema.parse(config);
    fs.writeFileSync(configPath(opts.name), YAML.stringify(parsed), "utf8");
    console.log(`Creado ${configPath(opts.name)}`);
    console.log("Edita tareas y credenciales demo antes de grabar.");
  });

program
  .command("plan")
  .requiredOption("--project <name>", "Proyecto")
  .option("--manifest <path>", "Ruta al tutorial.manifest.json")
  .action(async (opts) => {
    const manifestLoaded = loadManifest(opts.project, opts.manifest);
    if (manifestLoaded) {
      const v = validateManifest(manifestLoaded);
      console.log(
        JSON.stringify(
          {
            kind: "manifest",
            project: manifestLoaded.manifest.app.name,
            manifest: manifestLoaded.file,
            validation: v,
            tasks: manifestLoaded.manifest.tasks.map((t) => ({
              id: t.id,
              role: t.role,
              goal: t.goal,
              steps: t.steps.length
            }))
          },
          null,
          2
        )
      );
      if (!v.ok) process.exitCode = 1;
      return;
    }
    const config = loadConfig(opts.project);
    const inv = await inventoryProject(config);
    const plan = planProject(config, inv);
    console.log(JSON.stringify(plan, null, 2));
  });

program
  .command("record")
  .requiredOption("--project <name>", "Proyecto")
  .option("--task <id>", "Id de tarea (manifest: si falta, graba todas)")
  .option("--manifest <path>", "Ruta al tutorial.manifest.json")
  .action(async (opts) => {
    const manifestLoaded = loadManifest(opts.project, opts.manifest);
    if (manifestLoaded) {
      const { manifest } = manifestLoaded;
      const tasks = opts.task ? manifest.tasks.filter((t) => t.id === opts.task) : manifest.tasks;
      if (tasks.length === 0) throw new Error(`Tarea no encontrada: ${opts.task}`);
      const runs = [];
      for (const task of tasks) {
        const shotsDir = path.join(projectDir(opts.project), "tasks", task.id, "shots");
        const run = await runTask(manifest, task, {
          capture: true,
          shotsDir,
          viewport: manifest.app.viewport,
          colorScheme: manifest.app.theme === "dark" ? "dark" : "light"
        });
        runs.push(run);
        console.log(`task ${task.id}: ${run.ok ? "ok" : "fallos"} (${run.steps.length} pasos)`);
      }
      console.log(JSON.stringify(runs, null, 2));
      if (runs.some((r) => !r.ok)) process.exitCode = 1;
      return;
    }
    if (!opts.task) throw new Error("--task es obligatorio con tutorial.config.yaml");
    const config = loadConfig(opts.project);
    const out = await recordTask(config, opts.task, projectDir(opts.project));
    console.log(`steps.json: ${out}`);
  });

program
  .command("build")
  .requiredOption("--project <name>", "Proyecto")
  .option("--task <id>", "Id de tarea (modo config legacy)")
  .option("--manifest <path>", "Ruta al tutorial.manifest.json")
  .option("--html", "Generar tutorial desde manifest", false)
  .option("--single", "Un solo archivo HTML con todo embebido", false)
  .option("--out <path>", "Carpeta de salida (o archivo .html con --single)")
  .action(async (opts) => {
    const manifestLoaded = loadManifest(opts.project, opts.manifest);
    if (manifestLoaded && (opts.html || !opts.task)) {
      const out = opts.out ? path.resolve(opts.out) : undefined;
      const single = Boolean(opts.single) || (out ? path.extname(out).toLowerCase() === ".html" : false);
      const result = single
        ? await buildTutorialHtml(manifestLoaded, out)
        : await buildTutorialFolder(manifestLoaded, out);
      console.log(
        JSON.stringify(
          {
            salida: result.out,
            modo: single ? "archivo-unico" : "carpeta",
            scenes: result.scenes,
            chapters: result.chapters,
            media: result.media ?? null,
            bytes: result.bytes
          },
          null,
          2
        )
      );
      return;
    }
    if (!opts.task) throw new Error("--task es obligatorio para build legacy sin manifest");
    const config = loadConfig(opts.project);
    const dir = projectDir(opts.project);
    const md = await buildTask(config, opts.task, dir);
    const subs = await buildSubtitles(opts.task, dir);
    let video = null;
    if (config.render.video) video = await buildVideo(opts.task, dir);
    console.log(JSON.stringify({ manual: md, subtitles: subs, video }, null, 2));
  });

program
  .command("verify")
  .requiredOption("--project <name>", "Proyecto")
  .option("--task <id>", "Id de tarea")
  .option("--manifest <path>", "Ruta al tutorial.manifest.json")
  .action(async (opts) => {
    const manifestLoaded = loadManifest(opts.project, opts.manifest);
    if (manifestLoaded) {
      const staticValidation = validateManifest(manifestLoaded);
      const { manifest } = manifestLoaded;
      const tasks = opts.task ? manifest.tasks.filter((t) => t.id === opts.task) : manifest.tasks;
      if (tasks.length === 0) throw new Error(`Tarea no encontrada: ${opts.task}`);
      const runs = [];
      for (const task of tasks) {
        const run = await runTask(manifest, task, {
          capture: false,
          viewport: manifest.app.viewport,
          colorScheme: manifest.app.theme === "dark" ? "dark" : "light"
        });
        runs.push(run);
      }
      const result = {
        kind: "manifest",
        ok: staticValidation.ok && runs.every((r) => r.ok),
        static: staticValidation,
        runs
      };
      console.log(JSON.stringify(result, null, 2));
      if (!result.ok) process.exitCode = 1;
      return;
    }
    const config = loadConfig(opts.project);
    const result = await verifyProject(config, projectDir(opts.project), opts.task);
    console.log(JSON.stringify(result, null, 2));
    if (!result.ok) process.exitCode = 1;
  });

program.parseAsync().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
