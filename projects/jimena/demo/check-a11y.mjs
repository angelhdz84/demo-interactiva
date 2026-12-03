import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";

// Auditoría de accesibilidad del visor sobre file://, en escritorio y móvil.
const carpeta = "F:\\REPOSITORIOS GitHUB\\Demo-Interactiva\\projects\\jimena\\tutorial";
const url = `file:///${path.join(carpeta, "index.html").replace(/\\/g, "/")}`;
const chrome = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe"
].find((p) => fs.existsSync(p));

const navegador = await chromium.launch(chrome ? { headless: true, executablePath: chrome } : { headless: true });
const tandas = [];

for (const [nombre, viewport] of [["escritorio", { width: 1440, height: 900 }], ["movil", { width: 390, height: 844 }]]) {
  const contexto = await navegador.newContext({ viewport, offline: true });
  const pagina = await contexto.newPage();
  pagina.setDefaultNavigationTimeout(120000);
  await pagina.goto(url);
  await pagina.waitForSelector("#stage img");
  await pagina.waitForTimeout(700);

  const informe = await new AxeBuilder({ page: pagina })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();

  tandas.push({
    vista: nombre,
    violaciones: informe.violations.map((v) => ({
      id: v.id,
      impacto: v.impact,
      regla: v.help,
      nodos: v.nodes.length,
      ejemplo: v.nodes[0]?.target?.join(" ") ?? ""
    }))
  });
  await contexto.close();
}

const graves = tandas.flatMap((t) => t.violaciones.filter((v) => v.impacto === "serious" || v.impacto === "critical"));
console.log(JSON.stringify({ tandas, graves: graves.length }, null, 2));
await navegador.close();
if (graves.length) process.exitCode = 1;
