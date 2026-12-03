import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

// Comprueba las funciones del visor sobre file://: práctica, búsqueda, rol, zoom, cine, guía e itinerario.
const carpeta = "F:\\REPOSITORIOS GitHUB\\Demo-Interactiva\\projects\\jimena\\tutorial";
const url = `file:///${path.join(carpeta, "index.html").replace(/\\/g, "/")}`;
const chrome = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe"
].find((p) => fs.existsSync(p));

const navegador = await chromium.launch(chrome ? { headless: true, executablePath: chrome } : { headless: true });
const contexto = await navegador.newContext({ viewport: { width: 1440, height: 900 }, offline: true });
await contexto.addInitScript(() => {
  // Evita el diálogo de impresión durante la comprobación.
  window.print = () => { window.__printed = true; };
});
const pagina = await contexto.newPage();
pagina.setDefaultNavigationTimeout(120000);
const errores = [];
pagina.on("pageerror", (e) => errores.push(String(e)));
pagina.on("console", (m) => m.type() === "error" && errores.push(m.text()));
await pagina.goto(url);
await pagina.waitForSelector("#stage img");

const fallos = [];
const check = (nombre, ok, dato) => { if (!ok) fallos.push({ prueba: nombre, dato }); };
const escena = () => pagina.evaluate(() => ({
  paso: document.querySelector("#step-count")?.textContent?.trim(),
  titulo: document.querySelector("#step-title")?.textContent?.trim(),
  rol: document.querySelector("#role-badge")?.textContent?.trim(),
  url: document.querySelector("#address-text")?.textContent?.trim(),
  hash: location.hash
}));

// 1 · rol y barra de dirección siguen al capítulo, no están fijos
const info = await pagina.evaluate(() => {
  const d = window.DATA;
  const mapa = d.chapters.map((c) => ({ rol: c.role, idx: d.scenes.findIndex((s) => s.chapter === c.title) }));
  const roles = [...new Set(d.chapters.map((c) => c.role))];
  return { mapa, roles, rutas: [...new Set(d.scenes.map((s) => s.route))] };
});
const roles = await pagina.evaluate(() => {
  const porRol = {};
  for (const c of window.DATA.chapters) porRol[c.role] = window.DATA.scenes.findIndex((s) => s.chapter === c.title);
  return porRol;
});
const vistas = {};
for (const [rol, idx] of Object.entries(roles)) {
  await pagina.evaluate((i) => { location.hash = `paso-${i + 1}`; }, idx);
  await pagina.waitForTimeout(320);
  const e = await escena();
  vistas[rol] = e.rol;
}
check("rol por capítulo", Object.entries(roles).every(([rol]) => vistas[rol] === `Rol · ${rol}`), vistas);
check("dirección variable", info.rutas.length >= 3, info.rutas.slice(0, 4));

// 2 · «Probar yo» sobrevive al paso: recuadro visible y clicable varias veces, sin ejecutarse solo
const objetivo = await pagina.evaluate(() => {
  const i = window.DATA.scenes.findIndex((s) => s.action === "click" && s.rect);
  return i;
});
const recuadro = () => pagina.evaluate(() => {
  const h = document.querySelector("#hotspot");
  const cs = getComputedStyle(h);
  return { opacidad: Number(cs.opacity), eventos: cs.pointerEvents, practica: document.querySelector("#stage").classList.contains("practice") };
});
await pagina.evaluate((i) => { location.hash = `paso-${i + 1}`; }, objetivo);
await pagina.waitForTimeout(400);
await pagina.click('[data-mode="practice"]');
await pagina.waitForTimeout(600);

const practica = [];
const pasos = [];
for (let n = 0; n < 2; n += 1) {
  const antes = await escena();
  const estado = await recuadro();
  if (!estado.practica) {
    practica.push({ vuelta: n, antes: antes.paso, ...estado });
    break;
  }
  if (estado.opacidad >= 0.9) await pagina.click("#hotspot");
  else {
    // Paso sin rectángulo: en «Probar yo» se avanza pulsando la captura.
    if (estado.eventos !== "none") { practica.push({ vuelta: n, antes: antes.paso, ...estado }); break; }
    await pagina.mouse.click(700, 460);
  }
  await pagina.waitForTimeout(1200);
  const despues = await escena();
  pasos.push({ antes: antes.paso, despues: despues.paso });
  practica.push({ vuelta: n, antes: antes.paso, despues: despues.paso });
}
check("práctica avanza dos pasos", pasos.length === 2 && pasos[0].antes !== pasos[0].despues && pasos[1].antes !== pasos[1].despues, practica);
await pagina.waitForTimeout(1600);
const quieto = await escena();
check("práctica no se ejecuta sola", quieto.paso === pasos[1]?.despues, { quieto: quieto.paso, esperado: pasos[1]?.despues });
await pagina.click('[data-mode="demo"]');
await pagina.waitForTimeout(200);

// 3 · buscador y filtro por rol
const total = await pagina.evaluate(() => window.DATA.scenes.length);
// Palabra que aparece en parte de los pasos, para probar el filtro sin adivinar textos.
const palabra = await pagina.evaluate(() => {
  const cuenta = new Map();
  for (const s of window.DATA.scenes) {
    for (const w of `${s.title} ${s.text}`.toLowerCase().match(/[a-záéíóúñü]{6,}/g) || []) {
      cuenta.set(w, (cuenta.get(w) || 0) + 1);
    }
  }
  const medio = [...cuenta].filter(([, n]) => n >= 2 && n <= 20).sort((a, b) => a[1] - b[1])[0];
  return medio ? medio[0] : "caja";
});
await pagina.fill("#search-input", palabra);
await pagina.waitForTimeout(250);
const encontrados = await pagina.evaluate(() => document.querySelectorAll("#timeline [data-scene]").length);
const textoEstado = await pagina.textContent("#timeline-status");
check("búsqueda filtra", encontrados > 0 && encontrados < total, { palabra, encontrados, total, estado: textoEstado });
await pagina.fill("#search-input", "zzzz");
await pagina.waitForTimeout(250);
const vacio = await pagina.evaluate(() => !document.querySelector("#timeline-empty").hidden);
check("búsqueda sin resultados avisa", vacio, { vacio });
await pagina.fill("#search-input", "");
await pagina.waitForTimeout(250);
const restaurado = await pagina.evaluate(() => document.querySelectorAll("#timeline [data-scene]").length);
check("búsqueda se limpia", restaurado === total, { restaurado, total });

const rolFiltro = info.roles[1] ?? info.roles[0];
await pagina.selectOption("#role-filter", rolFiltro);
await pagina.waitForTimeout(250);
const porRol = await pagina.evaluate(() => {
  const ids = [...document.querySelectorAll("#timeline [data-scene]")].map((b) => Number(b.dataset.scene));
  return { total: ids.length, roles: [...new Set(ids.map((i) => window.DATA.scenes[i].role))] };
});
check("filtro por rol", porRol.total > 0 && porRol.roles.length === 1 && porRol.roles[0] === rolFiltro, { rolFiltro, ...porRol });
await pagina.selectOption("#role-filter", "");
await pagina.waitForTimeout(200);

// 4 · ampliación con rueda y cierre
await pagina.click("#zoom-btn");
await pagina.waitForTimeout(350);
const zoom = await pagina.evaluate(() => {
  const d = document.querySelector("#zoom-dialog");
  const img = document.querySelector("#zoom-image");
  return { abierto: Boolean(d?.open), ancho: img?.naturalWidth ?? 0, titulo: document.querySelector("#zoom-title")?.textContent?.trim() };
});
check("zoom abre a tamaño real", zoom.abierto && zoom.ancho === 1280, zoom);
await pagina.hover("#zoom-body");
await pagina.mouse.wheel(0, -240);
await pagina.waitForTimeout(150);
const escala = await pagina.evaluate(() => {
  const t = getComputedStyle(document.querySelector("#zoom-image")).transform;
  const m = t.match(/matrix\(([^)]+)\)/);
  return m ? Number(m[1].split(",")[0]) : 1;
});
check("rueda amplía", escala > 1.05, { escala });
await pagina.keyboard.press("Escape");
await pagina.waitForTimeout(250);
check("zoom cierra con Esc", await pagina.evaluate(() => !document.querySelector("#zoom-dialog").open), {});

// 5 · modo cine
await pagina.keyboard.press("f");
await pagina.waitForTimeout(350);
const cine = await pagina.evaluate(() => ({
  clase: document.body.classList.contains("cine"),
  panel: getComputedStyle(document.querySelector(".coach")).display,
  salir: !document.querySelector("#cine-exit").hidden
}));
check("modo cine oculta paneles", cine.clase && cine.panel === "none" && cine.salir, cine);
await pagina.keyboard.press("Escape");
await pagina.waitForTimeout(350);
check("cine sale con Esc", await pagina.evaluate(() => !document.body.classList.contains("cine")), {});

// 6 · guía imprimible
await pagina.click("#print-btn");
await pagina.waitForTimeout(600);
const guia = await pagina.evaluate(() => ({
  capitulos: document.querySelectorAll("#print-guide .print-chapter").length,
  pasos: document.querySelectorAll("#print-guide .print-step").length,
  imagenes: document.querySelectorAll("#print-guide img").length,
  imprimio: window.__printed === true
}));
check("guía imprimible completa", guia.capitulos === 18 && guia.pasos > 90 && guia.imagenes === guia.pasos && guia.imprimio, guia);

// 7 · enlace directo a un paso
const pagina2 = await contexto.newPage();
await pagina2.goto(`${url}#paso-17`);
await pagina2.waitForTimeout(900);
const directo = await pagina2.evaluate(() => ({
  paso: document.querySelector("#step-count")?.textContent?.trim(),
  hash: location.hash
}));
check("enlace directo", directo.paso === "Paso 17", directo);
await pagina2.close();

const resumen = { pruebas: 12, fallos, errores: errores.slice(0, 5) };
console.log(JSON.stringify(resumen, null, 2));
await navegador.close();
if (fallos.length || errores.length) process.exitCode = 1;
