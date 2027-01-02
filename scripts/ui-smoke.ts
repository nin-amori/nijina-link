/// <reference lib="dom" />
import { chromium } from "playwright-core";

const baseUrl = (process.env.SMOKE_BASE_URL ?? "https://nijina.link").replace(/\/$/, "");

const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
] as const;

const ROUTES = [
  "/",
  "/live",
  "/graph",
  "/schedule",
  "/stats",
  "/changelog",
  "/livers",
  "/units",
  "/events",
  "/pairs/hayato-kagami/kenmochi-toya",
  "/units/idios",
  "/events/nijisanji-koshien-2026",
  "/livers/toru-koshimizu",
  "/streams/cur-LQFGIpehXSo",
] as const;

async function main() {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  const failures: string[] = [];
  let passedChecks = 0;

  try {
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await context.newPage();

      let currentRoute = "";
      const pageErrors: string[] = [];
      const consoleErrors: string[] = [];

      page.on("pageerror", (err) => {
        pageErrors.push(`[${vp.name} ${currentRoute}] pageerror: ${err.message}`);
      });
      page.on("console", (msg) => {
        if (msg.type() === "error") {
          const text = msg.text();
          // Ignore third-party YouTube/avatar CDN network noise in isolated CI sandboxes
          if (/yt3\.googleusercontent\.com|yt3\.ggpht\.com|i\.ytimg\.com/.test(text)) return;
          consoleErrors.push(`[${vp.name} ${currentRoute}] console.error: ${text}`);
        }
      });

      for (const route of ROUTES) {
        currentRoute = route;
        pageErrors.length = 0;
        consoleErrors.length = 0;

        await page.goto(`${baseUrl}${route}`, { waitUntil: "domcontentloaded", timeout: 25000 });
        await page.locator("main h1, main h2").first().waitFor({ state: "visible", timeout: 15000 });
        await page.waitForTimeout(300);

        const result = await page.evaluate(
          ({ routePath, vpName }) => {
            const innerWidth = window.innerWidth;
            const scrollWidth = document.documentElement.scrollWidth;
            const bodyText = document.body.innerText || "";
            const hasBrand = bodyText.includes("にじナ");

            const heroOverflowItems: string[] = [];
            if (routePath === "/" && vpName === "mobile") {
              const h1 = document.querySelector("main h1");
              if (h1) {
                const rect = h1.getBoundingClientRect();
                if (rect.right > innerWidth + 1) {
                  heroOverflowItems.push(`h1 right=${rect.right.toFixed(1)} > ${innerWidth}`);
                }
              }
              const heroSection = document.querySelector("main section");
              if (heroSection) {
                const buttons = heroSection.querySelectorAll("button");
                buttons.forEach((btn, idx) => {
                  const rect = btn.getBoundingClientRect();
                  if (rect.width > 0 && rect.right > innerWidth + 1) {
                    heroOverflowItems.push(
                      `hero button[${idx}] "${btn.textContent?.trim()}" right=${rect.right.toFixed(1)} > ${innerWidth}`
                    );
                  }
                });
              }
            }

            let mediumBadgeCheck: { found: boolean; bgColors: string[] } | null = null;
            if (routePath === "/pairs/hayato-kagami/kenmochi-toya") {
              const els = Array.from(document.querySelectorAll("span, div"));
              const matches = els.filter(
                (el) => el.childElementCount === 0 && (el.textContent ?? "").includes("規模: 中")
              );
              const bgColors = matches.map((el) => getComputedStyle(el).backgroundColor);
              mediumBadgeCheck = { found: matches.length > 0, bgColors };
            }

            return { innerWidth, scrollWidth, hasBrand, heroOverflowItems, mediumBadgeCheck };
          },
          { routePath: route, vpName: vp.name }
        );

        const routeErrors: string[] = [...pageErrors, ...consoleErrors];
        if (!result.hasBrand) {
          routeErrors.push(`Missing brand text 'にじナ'`);
        }
        if (result.scrollWidth > result.innerWidth + 1) {
          routeErrors.push(
            `Horizontal overflow: scrollWidth=${result.scrollWidth} > innerWidth=${result.innerWidth}`
          );
        }
        if (result.heroOverflowItems.length > 0) {
          routeErrors.push(`Hero clipping: ${result.heroOverflowItems.join("; ")}`);
        }
        if (result.mediumBadgeCheck) {
          if (!result.mediumBadgeCheck.found) {
            routeErrors.push(`Expected '規模: 中' badge on pair page`);
          } else {
            for (const bg of result.mediumBadgeCheck.bgColors) {
              if (bg === "rgba(0, 0, 0, 0)" || bg === "rgb(255, 255, 255)") {
                routeErrors.push(`'規模: 中' badge has invisible background color: ${bg}`);
              }
            }
          }
        }

        if (routeErrors.length > 0) {
          console.error(`FAIL [${vp.name} ${vp.width}x${vp.height}] ${route}: ${routeErrors.join(" | ")}`);
          failures.push(`${vp.name} ${route}: ${routeErrors.join(" | ")}`);
        } else {
          passedChecks += 1;
          console.log(
            `PASS [${vp.name} ${vp.width}x${vp.height}] ${route} (scrollWidth=${result.scrollWidth}/${result.innerWidth}${
              result.mediumBadgeCheck ? `, midBadgeBg=${result.mediumBadgeCheck.bgColors[0]}` : ""
            })`
          );
        }
      }

      await context.close();
    }
  } finally {
    await browser.close();
  }

  if (failures.length > 0) {
    console.error(`UI SMOKE FAILED (${failures.length} failing check(s)) against ${baseUrl}`);
    process.exit(1);
  }

  console.log(`ALL UI SMOKE CHECKS PASSED (${passedChecks}/${passedChecks}) against ${baseUrl}`);
}

main().catch((err) => {
  console.error("UI SMOKE ERROR:", err);
  process.exit(1);
});
