import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const aquí = path.dirname(fileURLToPath(import.meta.url));
const readJson = (file) => {
  let buf = fs.readFileSync(path.join(aquí, file));
  if (buf[0] === 0xff && buf[1] === 0xfe) buf = Buffer.from(buf.toString("utf16le"));
  const t = buf.toString("utf8").replace(/\u001b\[[0-9;]*m/g, "");
  const m = t.match(/\[\s*\{[\s\S]*\}\s*\]\s*$/);
  if (!m) throw new Error(file);
  return JSON.parse(m[0]);
};
const base = readJson("record-all.txt");
const ids = new Set(base.map((r) => r.id));
const archivos = fs.readdirSync(aquí).filter((f) => /^record-.+\.txt$/.test(f) && f !== "record-all.txt");
for (const archivo of archivos) {
  for (const r of readJson(archivo)) {
    if (ids.has(r.id)) base[base.findIndex((x) => x.id === r.id)] = r;
    else { base.push(r); ids.add(r.id); }
  }
}
fs.writeFileSync(path.join(aquí, "record-all.txt"), `${JSON.stringify(base, null, 2)}\n`);
console.log(base.length, base.every((r) => r.ok));
