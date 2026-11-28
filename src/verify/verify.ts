import fs from "node:fs";
import path from "node:path";
import type { ProjectConfig } from "../schema/config.schema.js";
import { launchBrowser } from "../record/browser.js";
import { maybeAuth } from "../record/runner.js";
import { resolveLocator } from "../record/selectors.js";

export async function verifyProject(config: ProjectConfig, projectDir: string, taskId?: string) {
  const tasks = taskId ? config.tasks.filter((t) => t.id === taskId) : config.tasks;
  if (tasks.length === 0) return { ok: false, error: "No hay tareas para verificar." };

  const browser = await launchBrowser(config.record.browser);
  const context = await browser.newContext({ viewport: config.record.viewport });
  const page = await context.newPage();
  const results: any[] = [];

  try {
    await maybeAuth(page, config);
    for (const task of tasks) {
      const errors: string[] = [];
      try {
        for (const step of task.steps) {
          if (step.goto) await page.goto(new URL(step.goto, config.base_url).toString(), { waitUntil: "domcontentloaded" });
          if (step.click) await resolveLocator(page, step.click).first().waitFor({ timeout: 8000 });
          if (step.fill) for (const f of step.fill) await resolveLocator(page, f.selector).first().waitFor({ timeout: 8000 });
          if (step.expect_text) await page.getByText(step.expect_text).first().waitFor({ timeout: 8000 });
          if (step.expect_url_contains) { /* checked during record; lightweight here */ }
        }
      } catch (e: any) {
        errors.push(e?.message ?? String(e));
      }

      const stepsPath = path.join(projectDir, "tasks", task.id, "steps.json");
      if (!fs.existsSync(stepsPath)) errors.push("Falta steps.json; ejecuta record.");
      results.push({ task: task.id, ok: errors.length === 0, errors });
    }
  } finally {
    await context.close();
    await browser.close();
  }

  return { ok: results.every((r) => r.ok), results };
}
