import type { Locator, Page } from "playwright";

export function resolveLocator(page: Page, selector: string): Locator {
  const s = selector.trim();
  const role = s.match(/^role=(\w+)\[name=(?:"([^"]+)"|'([^']+)')\]$/i);
  if (role) return page.getByRole(role[1] as any, { name: role[2] ?? role[3], exact: true });
  if (s.startsWith("text=")) return page.getByText(s.slice(5), { exact: true });
  if (s.startsWith("label=")) return page.getByLabel(s.slice(6), { exact: true });
  if (s.startsWith("testid=")) return page.getByTestId(s.slice(7));
  if (s.startsWith("css=")) return page.locator(s.slice(4));
  // Fallback: selector Playwright directo. Preferir role=/label=/testid=.
  return page.locator(s);
}

export async function highlightAndRect(page: Page, locator: Locator) {
  try {
    const box = await locator.first().boundingBox();
    if (!box) return null;
    await locator.first().evaluate((el) => {
      (el as HTMLElement).scrollIntoView({ block: "center", inline: "center" });
    }).catch(() => {});
    return { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.width), h: Math.round(box.height) };
  } catch {
    return null;
  }
}
