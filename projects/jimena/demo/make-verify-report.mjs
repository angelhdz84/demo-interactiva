import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const aquí = path.dirname(fileURLToPath(import.meta.url));
const leer = (file) => {
  let buf = fs.readFileSync(path.join(aquí, file));
  // La redirección de PowerShell escribe UTF-16LE: sin esto el JSON llega partido.
  if (buf[0] === 0xff && buf[1] === 0xfe) buf = Buffer.from(buf.toString("utf16le"), "utf8");
  return buf.toString("utf8").replace(/\u001b\[[0-9;]*m/g, "");
};
const manifest = JSON.parse(leer("tutorial.manifest.json"));
const texto = leer("verify.txt");
const coincidencia = texto.match(/\{[\s\S]*\}\s*$/);
if (!coincidencia) throw new Error("verify.txt sin JSON final");
const salida = JSON.parse(coincidencia[0]);
if (!salida.ok) throw new Error("La verificación no pasó; no se escribe verify-report.json");

let gitSha = "";
try {
  gitSha = execFileSync("git", ["-C", "F:\\REPOSITORIOS GitHUB\\Jimena", "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
} catch {
  gitSha = "desconocido";
}

const reporte = {
  contract: 1,
  dataset: manifest.demo.dataset,
  git_sha: gitSha,
  ran_at: new Date().toISOString(),
  ok: true,
  tasks: salida.runs.map((tarea) => ({
    id: tarea.id,
    ok: tarea.ok,
    steps: tarea.steps.map((paso) => ({ id: paso.id, ok: paso.ok, ms: paso.ms })),
  })),
};
fs.writeFileSync(path.join(aquí, "verify-report.json"), `${JSON.stringify(reporte, null, 2)}\n`, "utf8");
console.log(`${reporte.tasks.length} tareas verificadas`);
