import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { parseSteps } from "../../schema/steps.schema.js";

export async function buildVideo(taskId: string, projectDir: string) {
  const taskDir = path.join(projectDir, "tasks", taskId);
  const stepsPath = path.join(taskDir, "steps.json");
  const outFile = path.join(taskDir, "video.mp4");
  if (!fs.existsSync(stepsPath)) throw new Error(`No existe ${stepsPath}. Ejecuta record primero.`);

  // Prioriza el video real grabado durante las interacciones Playwright.
  const realVideo = path.join(taskDir, "video.mp4");
  if (fs.existsSync(realVideo) && fs.statSync(realVideo).size > 0) {
    return { ok: true, outFile: realVideo, mode: "real-interactions", command: "Playwright recordVideo + ffmpeg" };
  }

  // Fallback: video estático Remotion.
  const propsPath = path.join(taskDir, "video.props.json");
  const doc = JSON.parse(fs.readFileSync(stepsPath, "utf8"));
  const secondsPerShot = 4;
  fs.writeFileSync(propsPath, JSON.stringify({ doc, secondsPerShot }, null, 2), "utf8");

  // staticFile() resuelve desde public dir; usamos taskDir para que shots/ sea accesible.
  const cmd = process.platform === "win32" ? "npx.cmd" : "npx";
  const args = [
    "remotion",
    "render",
    "src/render/video/index.ts",
    "Tutorial",
    outFile,
    `--props=${propsPath}`,
    `--public-dir=${taskDir}`,
    `--browser-executable=${process.env.REMOTION_BROWSER_EXECUTABLE ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"}`,
    `--durationInFrames=${Math.max(1, (doc.shots?.length ?? 1) * secondsPerShot * 30)}`
  ];
  const r = spawnSync(cmd, args, { cwd: process.cwd(), stdio: "inherit", shell: false });
  if (r.status !== 0) {
    return {
      ok: false,
      outFile,
      reason: "Fallo render Remotion. Verifica npm install, Chrome/Chromium y que existan shots.",
      command: [cmd, ...args].join(" ")
    };
  }
  return { ok: true, outFile, command: [cmd, ...args].join(" ") };
}
