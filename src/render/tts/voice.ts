import fs from "node:fs";
import path from "node:path";

/**
 * Stub TTS. MVP: genera script de voz y deja hook para proveedor local/cloud.
 * Recomendado: Kokoro local o edge-tts; cloud solo opt-in.
 */
export async function buildVoiceScript(taskId: string, projectDir: string) {
  const taskDir = path.join(projectDir, "tasks", taskId);
  const stepsPath = path.join(taskDir, "steps.json");
  const doc = JSON.parse(fs.readFileSync(stepsPath, "utf8"));
  const lines = doc.shots.map((s: any, i: number) => `Paso ${i + 1}. ${s.say}`);
  const out = path.join(taskDir, "voice.txt");
  fs.writeFileSync(out, lines.join("\n\n"), "utf8");
  return { ok: true, out, provider: process.env.TTS_PROVIDER ?? "local", note: "TTS no renderizado en MVP; usar voice.txt con proveedor local." };
}
