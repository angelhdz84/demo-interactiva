import fs from "node:fs";
import path from "node:path";
import { parseSteps } from "../../schema/steps.schema.js";

function pad(n: number, len = 2) { return String(n).padStart(len, "0"); }
function ts(ms: number) {
  const h = Math.floor(ms / 3600000); ms %= 3600000;
  const m = Math.floor(ms / 60000); ms %= 60000;
  const s = Math.floor(ms / 1000); const msr = ms % 1000;
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(msr, 3)}`;
}
function vttTs(ms: number) { return ts(ms).replace(",", "."); }

export async function buildSubtitles(taskId: string, projectDir: string) {
  const taskDir = path.join(projectDir, "tasks", taskId);
  const stepsPath = path.join(taskDir, "steps.json");
  const doc = parseSteps(JSON.parse(fs.readFileSync(stepsPath, "utf8")));

  let cursor = 0;
  const blocks = doc.shots.map((s, i) => {
    const words = s.say.split(/\s+/).filter(Boolean).length;
    const duration = Math.max(2200, Math.round(words * 450)); // ~0.45s/palabra, mínimo legible
    const start = cursor;
    const end = cursor + duration;
    cursor = end + 250;
    return { i: i + 1, start, end, text: s.say };
  });

  const srt = blocks.map((b) => `${b.i}\n${ts(b.start)} --> ${ts(b.end)}\n${b.text}\n`).join("\n");
  const vtt = "WEBVTT\n\n" + blocks.map((b) => `${b.i}\n${vttTs(b.start)} --> ${vttTs(b.end)}\n${b.text}\n`).join("\n");
  const srtPath = path.join(taskDir, "captions.srt");
  const vttPath = path.join(taskDir, "captions.vtt");
  fs.writeFileSync(srtPath, srt, "utf8");
  fs.writeFileSync(vttPath, vtt, "utf8");
  return { srt: srtPath, vtt: vttPath, duration_ms: cursor };
}
