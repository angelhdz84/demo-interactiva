import fs from "node:fs";
import path from "node:path";
import type { Browser, Page } from "playwright";
import {
  targetSelector,
  type Account,
  type DemoStep,
  type DemoTask,
  type Manifest,
  type Rect
} from "../schema/manifest.schema.js";
import { launchBrowser, type BrowserOptions } from "../record/browser.js";
import { resolveLocator } from "../record/selectors.js";
import { accountFor, resolveStepValue } from "./manifest.js";

export type StepRun = {
  id: string;
  action: string;
  ok: boolean;
  ms: number;
  error?: string;
  rect?: Rect | null;
  shot?: string;
  value?: string;
};

export type TaskRun = {
  id: string;
  ok: boolean;
  steps: StepRun[];
};

export type RunOptions = {
  capture?: boolean;
  shotsDir?: string;
  viewport?: { width: number; height: number };
  colorScheme?: "light" | "dark";
  waitAfterActionMs?: number;
  browser?: BrowserOptions;
  headless?: boolean;
};

function absoluteUrl(manifest: Manifest, route: string): string {
  return new URL(route, manifest.app.base_url).toString();
}

function withDemoMode(manifest: Manifest, url: string): string {
  const param = manifest.demo.mode_param;
  if (!param) return url;
  const clean = param.startsWith("?") ? param.slice(1) : param;
  if (!clean) return url;
  return url.includes("?") ? `${url}&${clean}` : `${url}?${clean}`;
}

function locatorFor(page: Page, target: NonNullable<DemoStep["target"]>) {
  return resolveLocator(page, targetSelector(target));
}

async function boxOf(page: Page, step: DemoStep): Promise<Rect | null> {
  if (step.rect) return step.rect;
  const candidates: Array<NonNullable<DemoStep["target"]>> = [];
  if (step.target) candidates.push(step.target);
  for (const h of step.highlight) candidates.push(h.target);
  for (const candidate of candidates) {
    try {
      const box = await locatorFor(page, candidate).first().boundingBox();
      if (box) {
        return {
          x: Math.round(box.x),
          y: Math.round(box.y),
          w: Math.round(box.width),
          h: Math.round(box.height)
        };
      }
    } catch {
      /* sigue con el siguiente candidato */
    }
  }
  return null;
}

async function checkExpect(page: Page, step: DemoStep): Promise<void> {
  const expect = step.expect;
  if (!expect) return;
  const timeout = 15000;
  if (expect.text) await page.getByText(expect.text, { exact: false }).first().waitFor({ timeout });
  if (expect.url) await page.waitForURL((u) => u.toString().includes(expect.url!), { timeout });
  if (expect.testid) await page.getByTestId(expect.testid).first().waitFor({ timeout, state: "visible" });
  if (expect.value) {
    const value = await locatorFor(page, step.target!).first().inputValue({ timeout });
    if (value !== expect.value) {
      throw new Error(`valor esperado "${expect.value}" pero el campo tiene "${value}"`);
    }
  }
  if (expect.visible && step.target) {
    await locatorFor(page, step.target).first().waitFor({ timeout, state: "visible" });
  }
}

async function waitFor(page: Page, value: string | number | undefined): Promise<void> {
  if (value === undefined) return;
  if (typeof value === "number") return page.waitForTimeout(value);
  if (value === "networkidle") return page.waitForLoadState("networkidle");
  await page.getByTestId(value).first().waitFor({ timeout: 15000 });
}

async function login(page: Page, manifest: Manifest, account: Account | null): Promise<void> {
  const auth = manifest.auth;
  if (!auth || !account) return;
  const user = process.env[account.user_env];
  const pass = process.env[account.pass_env];
  if (!user || !pass) {
    throw new Error(`Faltan credenciales demo: ${account.user_env} / ${account.pass_env}`);
  }
  await page.goto(withDemoMode(manifest, absoluteUrl(manifest, auth.route)), { waitUntil: "domcontentloaded" });
  await locatorFor(page, auth.login.user).fill(user, { timeout: 15000 });
  await locatorFor(page, auth.login.pass).fill(pass, { timeout: 15000 });
  await locatorFor(page, auth.login.submit).click({ timeout: 15000 });
  if (auth.success?.text) {
    await page.getByText(auth.success.text, { exact: false }).first().waitFor({ timeout: 20000 });
  }
  if (auth.success?.testid) {
    await page.getByTestId(auth.success.testid).first().waitFor({ timeout: 20000, state: "visible" });
  }
  if (auth.success?.url) {
    await page.waitForURL((u) => u.toString().includes(auth.success!.url!), { timeout: 20000 });
  }
}

/** Ejecuta una tarea del manifest. Con capture=true guarda capturas y rects. */
export async function runTask(
  manifest: Manifest,
  task: DemoTask,
  options: RunOptions = {},
  shared?: { browser?: Browser; page?: Page }
): Promise<TaskRun> {
  const capture = options.capture ?? false;
  const waitAfter = options.waitAfterActionMs ?? 600;
  const account = accountFor(manifest, task);

  const browser = shared?.browser ?? (await launchBrowser({ ...options.browser, headless: options.headless ?? options.browser?.headless ?? true }));
  const ownsBrowser = !shared?.browser;
  const context =
    shared?.page
      ? null
      : await browser.newContext({
          viewport: options.viewport ?? manifest.app.viewport,
          colorScheme: options.colorScheme ?? (manifest.app.theme === "dark" ? "dark" : "light")
        });
  const page = shared?.page ?? (await context!.newPage());
  const steps: StepRun[] = [];

  if (options.shotsDir) fs.mkdirSync(options.shotsDir, { recursive: true });

  try {
    await login(page, manifest, account);
    await page.goto(withDemoMode(manifest, absoluteUrl(manifest, task.start_route)), { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(300);

    for (let index = 0; index < task.steps.length; index += 1) {
      const step = task.steps[index];
      const started = Date.now();
      const result: StepRun = { id: step.id, action: step.action, ok: false, ms: 0 };
      try {
        // El rect se toma antes de actuar: al confirmar una venta o cerrar un modal el objetivo desaparece.
        if (step.action !== "goto") result.rect = await boxOf(page, step);
        let actionError: unknown = null;
        try {
          switch (step.action) {
            case "goto":
              await page.goto(withDemoMode(manifest, absoluteUrl(manifest, step.route!)), { waitUntil: "domcontentloaded" });
              break;
            case "type": {
              const value = resolveStepValue(step) ?? "";
              if (value === "" && step.value_env) throw new Error(`Variable vacía: ${step.value_env}`);
              const locator = locatorFor(page, step.target!);
              if (capture) {
                await locator.fill("", { timeout: 15000 });
                await locator.pressSequentially(value, { delay: 70, timeout: 30000 });
              } else {
                await locator.fill(value, { timeout: 15000 });
              }
              result.value = step.secret ? "[secret]" : value;
              break;
            }
            case "click": {
              const locator = locatorFor(page, step.target!);
              if (capture) {
                const box = await locator.first().boundingBox();
                if (box) {
                  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
                  await page.waitForTimeout(300);
                }
              }
              await locator.click({ timeout: 15000 });
              break;
            }
            case "select":
              await locatorFor(page, step.target!).selectOption(resolveStepValue(step) ?? "", { timeout: 15000 });
              break;
            case "press":
              await locatorFor(page, step.target!).press(resolveStepValue(step) ?? "Enter", { timeout: 15000 });
              break;
            case "hover":
              await locatorFor(page, step.target!).hover({ timeout: 15000 });
              break;
            case "scroll":
              await locatorFor(page, step.target!).scrollIntoViewIfNeeded({ timeout: 15000 });
              break;
            case "focus":
              break;
            case "wait":
              await waitFor(page, step.wait_for);
              break;
            case "expect":
              break;
          }
        } catch (err) {
          actionError = err;
        }

        await waitFor(page, step.wait_for);
        await page.waitForTimeout(capture ? Math.max(waitAfter, 700) : 150);
        try {
          await checkExpect(page, step);
        } catch (expectErr) {
          throw actionError ?? expectErr;
        }
        if (actionError) {
          const msg = actionError instanceof Error ? actionError.message : String(actionError);
          if (!/intercepts pointer events|not visible/i.test(msg)) throw actionError;
        }

        if (!result.rect) result.rect = await boxOf(page, step);
        if (capture && options.shotsDir) {
          const file = `${String(index + 1).padStart(2, "0")}-${step.action}.png`;
          await page.screenshot({ path: path.join(options.shotsDir, file), fullPage: false });
          result.shot = `shots/${file}`;
        }
        result.ok = true;
      } catch (err) {
        result.error = err instanceof Error ? err.message : String(err);
        if (capture && options.shotsDir) {
          try {
            await page.screenshot({ path: path.join(options.shotsDir, `${String(index + 1).padStart(2, "0")}-error.png`) });
          } catch {
            /* la captura de error es best-effort */
          }
        }
      }
      result.ms = Date.now() - started;
      steps.push(result);
    }
  } finally {
    if (context) await context.close();
    if (ownsBrowser) await browser.close();
  }

  return { id: task.id, ok: steps.every((s) => s.ok), steps };
}

/** Ejecuta todas las tareas del manifest. */
export async function runManifest(manifest: Manifest, options: RunOptions = {}): Promise<TaskRun[]> {
  const browser = await launchBrowser({
    ...options.browser,
    headless: options.headless ?? options.browser?.headless ?? true
  });
  try {
    const results: TaskRun[] = [];
    for (const task of manifest.tasks) {
      results.push(await runTask(manifest, task, options, { browser }));
    }
    return results;
  } finally {
    await browser.close();
  }
}
