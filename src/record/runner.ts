import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import type { Page, Video } from "playwright";
import { StepsDocumentSchema, type Shot, type StepsDocument } from "../schema/steps.schema.js";
import type { ProjectConfig, TaskConfig } from "../schema/config.schema.js";
import { highlightAndRect, resolveLocator } from "./selectors.js";
import { launchBrowser } from "./browser.js";

function ensureDir(p: string) {
  fs.mkdirSync(p, { recursive: true });
}

function getTask(config: ProjectConfig, taskId: string): TaskConfig {
  const task = config.tasks.find((t) => t.id === taskId);
  if (!task) throw new Error(`Tarea no encontrada: ${taskId}`);
  return task;
}

export { launchBrowser };

export async function maybeAuth(page: Page, config: ProjectConfig) {
  if (config.auth.strategy !== "form") return;
  const user = process.env[config.auth.username_env ?? "DEMO_USER"];
  const pass = process.env[config.auth.password_env ?? "DEMO_PASS"];
  if (!user || !pass) throw new Error("Faltan credenciales demo en env (DEMO_USER/DEMO_PASS o las configuradas).");
  await page.goto(new URL(config.auth.login_url ?? "/login", config.base_url).toString(), { waitUntil: "domcontentloaded" });
  if (config.auth.username_selector) await resolveLocator(page, config.auth.username_selector).fill(user);
  if (config.auth.password_selector) await resolveLocator(page, config.auth.password_selector).fill(pass);
  if (config.auth.submit_selector) await resolveLocator(page, config.auth.submit_selector).click();
  if (config.auth.success_url_contains) await page.waitForURL((u) => u.toString().includes(config.auth.success_url_contains!), { timeout: 15000 });
}

async function shot(page: Page, shotsDir: string, n: number, action: Shot["action"], say: string, caption: string, target?: string, locatorTarget?: any, extra?: Partial<Shot>) {
  let rect = null;
  if (locatorTarget) rect = await highlightAndRect(page, locatorTarget);
  const file = `shots/${String(n).padStart(2, "0")}-${action}.png`;
  await page.screenshot({ path: path.join(shotsDir, "..", file), fullPage: false });
  const shot: Shot = { n, file, rect, action, target, say, caption, url: page.url(), ts_ms: Date.now(), ...extra };
  return shot;
}

export async function recordTask(config: ProjectConfig, taskId: string, projectDir: string): Promise<string> {
  const task = getTask(config, taskId);
  const taskDir = path.join(projectDir, "tasks", taskId);
  const shotsDir = path.join(taskDir, "shots");
  ensureDir(shotsDir);

  const browser = await launchBrowser(config.record.browser);
  const videoConfig = config.record.video ?? { enabled: false, fps: 30, show_actions: true };
  const context = await browser.newContext({
    viewport: config.record.viewport,
    colorScheme: config.record.color_scheme,
    recordVideo: videoConfig.enabled
      ? {
          dir: path.join(taskDir, "video-recordings"),
          size: config.record.viewport,
          fps: videoConfig.fps,
          showActions: videoConfig.show_actions ? { cursor: "pointer" } : undefined
        }
      : undefined
  });
  const page = await context.newPage();
  let recordedVideo: Video | undefined;
  let recordedVideoPath: string | undefined;
  const shots: Shot[] = [];
  let n = 1;

  try {
    const hasLoginStep = task.steps.some((step) => step.goto && new URL(step.goto, config.base_url).pathname === "/login");
    if (!hasLoginStep) await maybeAuth(page, config);
    for (const step of task.steps) {
      const caption = step.caption ?? step.say;
      await page.waitForTimeout(videoConfig.enabled ? 800 : Math.min(config.record.wait_after_action_ms, 500));
      if (step.goto) {
        await page.goto(new URL(step.goto, config.base_url).toString(), { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(videoConfig.enabled ? 1600 : config.record.wait_after_action_ms);
        shots.push(await shot(page, shotsDir, n++, "goto", step.say, caption, step.goto));
      }
      if (step.fill) {
        for (const f of step.fill) {
          const value = f.value ?? (f.value_env ? process.env[f.value_env] : undefined) ?? "";
          const loc = resolveLocator(page, f.selector);
          if (videoConfig.enabled) {
            await loc.fill("", { timeout: 15000 });
            await loc.pressSequentially(value, { delay: 70, timeout: 15000 });
          } else {
            await loc.fill(value, { timeout: 15000 });
          }
          await page.waitForTimeout(videoConfig.enabled ? 500 : 200);
          shots.push(await shot(page, shotsDir, n++, "fill", step.say, caption, f.selector, loc, { value: f.value_env ? `[env:${f.value_env}]` : value }));
        }
      }
      if (step.click) {
        const loc = resolveLocator(page, step.click);
        if (videoConfig.enabled) {
          const box = await loc.first().boundingBox();
          if (box) {
            await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
            await page.waitForTimeout(350);
          }
        }
        shots.push(await shot(page, shotsDir, n++, "click", step.say, caption, step.click, loc));
        await loc.click({ timeout: 15000 });
        await page.waitForTimeout(videoConfig.enabled ? 1800 : config.record.wait_after_action_ms);
      }
      if (step.press) {
        await page.keyboard.press(step.press);
        await page.waitForTimeout(videoConfig.enabled ? 1200 : config.record.wait_after_action_ms);
        shots.push(await shot(page, shotsDir, n++, "press", step.say, caption, step.press));
      }
      if (step.wait_ms) await page.waitForTimeout(step.wait_ms);
      if (step.expect_url_contains) await page.waitForURL((u) => u.toString().includes(step.expect_url_contains!), { timeout: 15000 });
      if (step.expect_text) await page.getByText(step.expect_text).first().waitFor({ timeout: 15000 });
      if (!step.goto && !step.fill && !step.click && !step.press) {
        await page.waitForTimeout(videoConfig.enabled ? 2200 : 0);
        shots.push(await shot(page, shotsDir, n++, "note", step.say, caption));
      }
    }
    await page.waitForTimeout(videoConfig.enabled ? 3000 : Math.max(1000, config.record.wait_after_action_ms));
    if (videoConfig.enabled) {
      recordedVideo = page.video() ?? undefined;
      if (recordedVideo) recordedVideoPath = await recordedVideo.path();
    }
  } finally {
    await context.close();
    await browser.close();
  }

  if (recordedVideoPath && fs.existsSync(recordedVideoPath)) {
    const saved = path.join(taskDir, "interactions.webm");
    fs.copyFileSync(recordedVideoPath, saved);
    recordedVideoPath = saved;
  }

  const doc: StepsDocument = StepsDocumentSchema.parse({
    version: 1,
    project: config.name,
    task: task.id,
    role: task.role,
    goal: task.goal,
    base_url: config.base_url,
    locale: config.locale,
    generated_at: new Date().toISOString(),
    shots
  });

  const outPath = path.join(taskDir, "steps.json");
  fs.writeFileSync(outPath, JSON.stringify(doc, null, 2), "utf8");

  if (recordedVideoPath) {
    const mp4 = path.join(taskDir, "video.mp4");
    const ffmpeg = process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg";
    const r = spawnSync(ffmpeg, ["-y", "-i", recordedVideoPath, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4], { stdio: "inherit", shell: false });
    if (r.status !== 0) {
      console.warn(`No se pudo convertir ${recordedVideoPath} a MP4; queda WebM.`);
    }
    console.log(`video real: ${mp4}`);
  }

  return outPath;
}
