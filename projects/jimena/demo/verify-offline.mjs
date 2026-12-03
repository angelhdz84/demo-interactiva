import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

// Validación offline real: file:// con toda la red bloqueada, recorrido completo.
const carpeta = "F:\\REPOSITORIOS GitHUB\\Demo-Interactiva\\projects\\jimena\\tutorial";
const entrada = path.join(carpeta, "index.html");
const url = `file:///${entrada.replace(/\\/g, "/")}`;

const chrome = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe"
].find((p) => fs.existsSync(p));
const navegador = await chromium.launch(chrome ? { headless: true, executablePath: chrome } : { headless: true });
const contexto = await navegador.newContext({ viewport: { width: 1280, height: 720 }, offline: true });
const intentosRed = [];
await contexto.route("**/*", (ruta) => {
  const u = ruta.request().url();
  if (u.startsWith("file://") || u.startsWith("data:")) return ruta.continue();
  intentosRed.push(u);
  return ruta.abort();
});

const pagina = await contexto.newPage();
pagina.setDefaultNavigationTimeout(180000);
const errores = [];
const faltantes = [];
pagina.on("console", (m) => m.type() === "error" && errores.push(m.text()));
pagina.on("pageerror", (e) => errores.push(String(e)));
pagina.on("requestfailed", (r) => {
  const u = r.url();
  if (u.startsWith("file://")) faltantes.push(`${u} ${r.failure()?.errorText ?? ""}`);
  else intentosRed.push(`${u} ${r.failure()?.errorText ?? ""}`);
});

await pagina.goto(url, { waitUntil: "load" });
const total = await pagina.evaluate(() => window.SCENES?.length ?? document.querySelectorAll("#timeline [data-scene]").length);
await pagina.waitForSelector("#stage img, #scene-world img");

const imagenesRotas = [];
let avances = 0;
for (let i = 0; i < total; i += 1) {
  await pagina.waitForTimeout(60);
  const estado = await pagina.evaluate(() => {
    const img = document.querySelector("#scene-world img.is-front");
    const src = img?.getAttribute("src") ?? "";
    return {
      src: src.slice(0, 60),
      externo: /^[a-z]+:\/\//i.test(src) && !src.startsWith("data:"),
      ancho: img?.naturalWidth ?? 0,
      frentes: document.querySelectorAll("#scene-world img.is-front").length,
      titulo: document.querySelector("#scene-title")?.textContent?.trim() ?? ""
    };
  });
  if (estado.externo || estado.ancho === 0 || estado.frentes !== 1) imagenesRotas.push({ escena: i, ...estado });
  await pagina.click("#next-btn");
  avances += 1;
}
await pagina.waitForTimeout(800);
const final = await pagina.evaluate(() => ({
  completado: document.querySelector("#completion")?.classList.contains("show") ?? false,
  indice: window.state?.index ?? null
}));

// Tras escribir, el recuadro temporal debe desaparecer: la captura ya trae el valor.
const escenaEscritura = await pagina.evaluate(() => {
  const data = window.DATA ?? JSON.parse(document.getElementById("tutorial-data")?.textContent ?? "{}");
  return data.scenes.findIndex((s) => s.typing);
});
let residuoEscritura = null;
if (escenaEscritura >= 0) {
  await pagina.click(`#timeline [data-scene="${escenaEscritura}"]`);
  await pagina.waitForTimeout(9000);
  residuoEscritura = await pagina.evaluate(() => ({
    overlays: document.querySelectorAll("#overlays .field-overlay").length,
    chip: document.querySelector("#typing-chip")?.classList.contains("visible") ?? false
  }));
}

const resumen = {
  entrada: "index.html",
  escenas: total,
  avances,
  imagenesRotas,
  faltantes: [...new Set(faltantes)].slice(0, 10),
  erroresConsola: errores.slice(0, 10),
  intentosRed: [...new Set(intentosRed)].slice(0, 10),
  completado: final.completado,
  escenaEscritura,
  residuoEscritura
};
console.log(JSON.stringify(resumen, null, 2));
await navegador.close();
const fallo =
  imagenesRotas.length ||
  faltantes.length ||
  errores.length ||
  intentosRed.length ||
  !final.completado ||
  (residuoEscritura && (residuoEscritura.overlays > 0 || residuoEscritura.chip));
if (fallo) process.exitCode = 1;
