#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

function arg(name, fallback = undefined) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  return process.argv[i + 1] ?? fallback;
}

const dir = path.resolve(arg("dir", "."));
const name = arg("name", "Mi App");
const baseUrl = arg("base-url", "http://127.0.0.1:8080");
const out = path.join(dir, "docs", "demo");

const dirs = [
  out,
  path.join(out, "media", "flujo-principal"),
  path.join(out, "tour"),
  path.join(out, "assets")
];
for (const d of dirs) fs.mkdirSync(d, { recursive: true });

const manifest = {
  contract: 1,
  app: {
    name,
    base_url: baseUrl,
    viewport: { width: 1280, height: 720 },
    locale: "es",
    theme: "light",
    subtitle: `Tutorial interactivo · ${name}`
  },
  run: {
    install: "<comando install>",
    start: "<comando start>",
    stop: "<comando stop>",
    healthcheck: "/"
  },
  demo: {
    dataset: `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-demo-v1`,
    seed: "<comando seed>",
    reset: "<comando reset>",
    frozen_date: "2026-01-01"
  },
  auth: {
    route: "/login",
    login: {
      user: { testid: "login-email" },
      pass: { testid: "login-password" },
      submit: { testid: "login-submit" }
    },
    success: { text: "<Texto visible tras login>" }
  },
  accounts: [
    { id: "demo", role: "Usuario demo", user_env: "DEMO_USER", pass_env: "DEMO_PASS" }
  ],
  tasks: [
    {
      id: "flujo-principal",
      title: "Flujo principal",
      goal: "Completar el flujo principal de la app",
      role: "Usuario demo",
      account: "demo",
      start_route: "/",
      media: "media/flujo-principal/",
      steps: [
        {
          id: "01-inicio",
          action: "goto",
          route: "/",
          title: "Abre la pantalla inicial",
          say: "Describe lo que el usuario ve al entrar.",
          hint: "Mira el área principal.",
          expect: { text: "<texto visible>" },
          image: "01-inicio.png"
        }
      ]
    }
  ]
};

const manifestPath = path.join(out, "tutorial.manifest.json");
if (!fs.existsSync(manifestPath)) {
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
}

const readmePath = path.join(out, "README.md");
if (!fs.existsSync(readmePath)) {
  fs.writeFileSync(
    readmePath,
    `# Demo ${name}\n\n## Arranque\n\n- Install: \`${manifest.run.install}\`\n- Start: \`${manifest.run.start}\`\n- Base URL: ${baseUrl}\n\n## Credenciales demo (env vars)\n\n- \`DEMO_USER\`\n- \`DEMO_PASS\`\n\n## Reset\n\n\`${manifest.demo.reset}\`\n\n## Generar tutorial (desde Tutorial_Clientes)\n\n\`\`\`bash\nnpx tsx src/cli/index.ts plan --project ${path.basename(dir)} --manifest ${out.replace(/\\/g, "/")}\nnpx tsx src/cli/index.ts verify --project ${path.basename(dir)} --manifest ${out.replace(/\\/g, "/")}\nnpx tsx src/cli/index.ts build --project ${path.basename(dir)} --manifest ${out.replace(/\\/g, "/")} --html\n\`\`\`\n`,
    "utf8"
  );
}

console.log(JSON.stringify({ ok: true, out, manifest: manifestPath }, null, 2));
