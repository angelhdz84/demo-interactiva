import fs from "node:fs";
import path from "node:path";
import fg from "fast-glob";
import type { ProjectConfig } from "../schema/config.schema.js";

export type Inventory = {
  name: string;
  base_url: string;
  source_path?: string;
  routes: string[];
  ui_files: string[];
  warnings: string[];
};

const ROUTE_PATTERNS = ["**/routes/**/*.php", "**/routes/**/*.ts", "**/routes/**/*.tsx", "**/app/**/page.tsx", "**/src/pages/**/*.{ts,tsx,vue}"];
const UI_PATTERNS = ["**/*.{blade.php,vue,tsx,jsx,html}"];

export async function inventoryProject(config: ProjectConfig): Promise<Inventory> {
  const warnings: string[] = [];
  const routes = new Set<string>();
  let ui_files: string[] = [];

  if (config.source_path && fs.existsSync(config.source_path)) {
    const routeFiles = await fg(ROUTE_PATTERNS, { cwd: config.source_path, ignore: ["**/node_modules/**", "**/vendor/**", "**/dist/**"], dot: false });
    for (const rel of routeFiles) {
      const abs = path.join(config.source_path, rel);
      const text = fs.readFileSync(abs, "utf8");
      for (const m of text.matchAll(/['"](\/[a-zA-Z0-9_\-\/{}:.]*)['"]/g)) {
        const route = m[1];
        if (!route.includes("*") && route.length < 120) routes.add(route);
      }
    }
    ui_files = await fg(UI_PATTERNS, { cwd: config.source_path, ignore: ["**/node_modules/**", "**/vendor/**", "**/dist/**"], dot: false });
  } else {
    warnings.push("source_path no existe o no fue configurado; el inventario será solo por config/base_url.");
  }

  if (config.data_policy !== "demo-only") warnings.push("data_policy debe ser demo-only.");
  if (!config.base_url.startsWith("http://127.0.0.1") && !config.base_url.startsWith("http://localhost")) {
    warnings.push("base_url no parece local/demo. Verifica que no sea producción.");
  }

  return {
    name: config.name,
    base_url: config.base_url,
    source_path: config.source_path,
    routes: [...routes].sort().slice(0, 200),
    ui_files: ui_files.slice(0, 200),
    warnings
  };
}
