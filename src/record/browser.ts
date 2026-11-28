import fs from "node:fs";
import { chromium, type Browser } from "playwright";

export type BrowserOptions = {
  channel?: string;
  executable_path?: string;
  headless?: boolean;
};

/**
 * Lanza Chromium. Orden: executable_path explícito, channel, Playwright,
 * y por último el Chrome del sistema (los navegadores de Playwright pueden
 * no estar descargados en entornos con CDN bloqueado).
 */
export async function launchBrowser(options: BrowserOptions = {}): Promise<Browser> {
  const headless = options.headless ?? true;
  const executablePath = options.executable_path ?? process.env.PLAYWRIGHT_CHROME_PATH;
  const channel = options.channel ?? process.env.PLAYWRIGHT_BROWSER_CHANNEL;

  if (executablePath) return chromium.launch({ headless, executablePath });
  if (channel) return chromium.launch({ headless, channel });

  try {
    return await chromium.launch({ headless });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const missing = /Executable doesn't exist|browserType\.launch/i.test(msg);
    if (!missing) throw err;
    const candidates = [
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
      "/usr/bin/google-chrome",
      "/usr/bin/chromium",
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    ];
    const fallback = candidates.find((p) => fs.existsSync(p));
    if (fallback) {
      console.warn(`Playwright browser no instalado; usando Chrome del sistema: ${fallback}`);
      return chromium.launch({ headless, executablePath: fallback });
    }
    throw err;
  }
}
