import type { ProjectConfig } from "../schema/config.schema.js";
import type { Inventory } from "../ingest/inventory.js";

export type PlanResult = {
  project: string;
  tasks: Array<{ id: string; role: string; goal: string; steps: number; status: "ready" | "empty" }>;
  suggested_gaps: string[];
  warnings: string[];
};

export function planProject(config: ProjectConfig, inventory: Inventory): PlanResult {
  const tasks = config.tasks.map((t) => ({
    id: t.id,
    role: t.role,
    goal: t.goal,
    steps: t.steps.length,
    status: t.steps.length > 0 ? ("ready" as const) : ("empty" as const)
  }));

  const suggested_gaps: string[] = [];
  const hasLogin = tasks.some((t) => /login|acceso|sesion/i.test(t.id + t.goal));
  if (!hasLogin) suggested_gaps.push("Agregar tarea de inicio de sesión por rol.");
  if (inventory.routes.some((r) => r.includes("dashboard")) && !tasks.some((t) => /dashboard|panel/i.test(t.id + t.goal))) {
    suggested_gaps.push("Agregar tarea de recorrido por panel/dashboard.");
  }

  return { project: config.name, tasks, suggested_gaps, warnings: inventory.warnings };
}
