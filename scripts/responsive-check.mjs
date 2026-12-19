// Responsive QA harness for the built site and a running Chromium CDP server.
// See responsive-check.sh; PORT and CDP_PORT default to 4321 and 9226.
import { readdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const site = `http://127.0.0.1:${process.env.PORT || 4321}`;
const cdp = `http://127.0.0.1:${process.env.CDP_PORT || 9226}`;
// Required review widths plus both sides of the 688px and 896px layout breakpoints.
const widths = [320, 375, 688, 689, 768, 896, 897, 1024, 1440];
const pages = ["/", "/about/", "/contact/", "/posts/", "/projects/", "/publications/"];

// Include every generated blog route, including nested slugs, when posts exist.
async function blogRoutes(dir, prefix = "/blog/") {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
  const routes = [];
  for (const entry of entries) {
    if (entry.isDirectory())
      routes.push(...(await blogRoutes(`${dir}/${entry.name}`, `${prefix}${entry.name}/`)));
    else if (entry.name === "index.html") routes.push(prefix);
    else if (entry.name.endsWith(".html")) routes.push(`${prefix}${entry.name.slice(0, -5)}`);
  }
  return routes.sort();
}
pages.push(...(await blogRoutes("dist/blog")));

let failures = 0;
function check(label, ok, detail = "") {
  if (!ok) failures++;
  console.log(`  ${ok ? "✓" : "✗ FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
}

const browser = await chromium.connectOverCDP(cdp);
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  const runtimeErrors = [];
  page.on("pageerror", (error) => runtimeErrors.push(`pageerror: ${error.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") runtimeErrors.push(`console.error: ${msg.text()}`);
  });
  for (const width of widths) {
    await page.setViewportSize({ width, height: 844 });
    console.log(`\n═══ viewport ${width}px ═══`);
    for (const path of pages) {
      console.log(`\n  ${path}`);
      const response = await page.goto(site + path, { waitUntil: "load" });
      if (!response?.ok()) {
        check("page loads", false, `HTTP ${response?.status() ?? "no response"}`);
        continue;
      }
      check("page loads", true, `HTTP ${response.status()}`);
      await page.evaluate(() => document.fonts.ready);
      const metrics = await page.evaluate(() => {
        const doc = document.documentElement;
        const overflowers = [...document.querySelectorAll("body *")]
          .map((el) => ({ el, rect: el.getBoundingClientRect() }))
          .filter(({ rect }) => rect.right > innerWidth + 1)
          .slice(0, 8)
          .map(
            ({ el, rect }) =>
              `${el.tagName}.${String(el.className).split(" ").slice(0, 3).join(".")} →${Math.round(rect.right)}`,
          );
        const grid = document.querySelector(".research-list");
        const tabs = document.querySelector(".themes ul");
        const pubsGrid = document.querySelector(".bibliography");
        return {
          innerWidth,
          scrollWidth: doc.scrollWidth,
          overflowers,
          gridCols: grid ? getComputedStyle(grid).gridTemplateColumns.split(" ").length : null,
          tabsOverflow: tabs ? getComputedStyle(tabs).overflowX : null,
          pubsGridCols:
            pubsGrid && getComputedStyle(pubsGrid).display === "grid"
              ? getComputedStyle(pubsGrid).gridTemplateColumns.split(" ").length
              : 1,
        };
      });
      check(
        "no horizontal overflow",
        metrics.scrollWidth <= metrics.innerWidth + 1,
        `scrollWidth ${metrics.scrollWidth} / ${metrics.innerWidth}`,
      );
      if (metrics.scrollWidth > metrics.innerWidth + 1)
        metrics.overflowers.forEach((item) => console.log(`    overflows: ${item}`));
      if (path === "/") {
        check(
          "research grid columns",
          metrics.gridCols === (width <= 688 ? 1 : 2),
          `${metrics.gridCols} col(s)`,
        );
      }
      if (path === "/publications/") {
        check(
          "theme navigation scrolls horizontally only on narrow screens",
          metrics.tabsOverflow === (width <= 896 ? "auto" : "visible"),
          String(metrics.tabsOverflow),
        );
        check(
          "publications grid columns",
          metrics.pubsGridCols === (width <= 896 ? 1 : 2),
          `${metrics.pubsGridCols} col(s)`,
        );
      }
      if (path === "/blog/2026-11-16-msmcp-architecture-and-provenance/") {
        await page.waitForSelector(".mermaid-container svg", { timeout: 5000 }).catch(() => null);
        const mermaidOk = await page.evaluate(() => {
          const svg = document.querySelector(".mermaid-container svg");
          if (!svg) return false;
          const rect = svg.getBoundingClientRect();
          return (
            rect.width > 0 &&
            rect.height > 0 &&
            !document.body.textContent?.includes("Syntax error in text")
          );
        });
        check("mermaid diagram renders cleanly", mermaidOk);
      }
    }
  }

  console.log("\n═══ interactive & runtime checks (1280px) ═══");
  await page.setViewportSize({ width: 1280, height: 844 });

  const noScript = await browser.newContext({ javaScriptEnabled: false });
  const writing = await noScript.newPage();
  await writing.goto(`${site}/posts/`);
  check(
    "writing remains browsable without JavaScript",
    (await writing.locator(".post-card h2 a").count()) > 0,
  );
  await noScript.close();

  await page.setViewportSize({ width: 375, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(site);
  await page.keyboard.press("Tab");
  check(
    "skip link is first in the focus order",
    await page.locator(".skip-link").evaluate((el) => el === document.activeElement),
  );
  await page.keyboard.press("Enter");
  check(
    "skip link focuses the main landmark",
    await page.locator("main").evaluate((el) => el === document.activeElement),
  );

  const menu = page.getByRole("button", { name: "Menu" });
  await menu.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  check(
    "menu opens modally and locks scroll",
    await dialog.evaluate(
      (el) => el.matches(":modal") && getComputedStyle(document.body).overflow === "hidden",
    ),
  );
  check(
    "menu starts on Close",
    await dialog
      .getByRole("button", { name: "Close" })
      .evaluate((el) => el === document.activeElement),
  );
  await page.keyboard.press("Shift+Tab");
  check(
    "reverse tab wraps to the last menu link",
    await dialog
      .getByRole("link", { name: "Contact" })
      .evaluate((el) => el === document.activeElement),
  );
  await page.keyboard.press("Tab");
  check(
    "forward tab wraps to Close",
    await dialog
      .getByRole("button", { name: "Close" })
      .evaluate((el) => el === document.activeElement),
  );
  await page.keyboard.press("Escape");
  await page.waitForFunction(
    () => document.querySelector("#menu-open")?.getAttribute("aria-expanded") === "false",
  );
  check(
    "Escape closes the menu and restores focus",
    !(await dialog.isVisible()) && (await menu.evaluate((el) => el === document.activeElement)),
  );
  await page.keyboard.press("Enter");
  await dialog.getByRole("link", { name: "Publications" }).click();
  await page.waitForURL("**/publications/");
  check(
    "navigation identifies the current page",
    (await page.locator('#mobile-menu a[aria-current="page"]').textContent()) === "Publications",
  );

  await page.setViewportSize({ width: 1280, height: 844 });
  // Device viewport at 640 CSS px reproduces 200% browser zoom reflow from 1280 px.
  await page.setViewportSize({ width: 640, height: 422 });
  check(
    "research reflows at the 200% zoom equivalent",
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await page.setViewportSize({ width: 1280, height: 844 });

  // Verify LodSandbox sliders & n=4 signal averaging reactivity
  await page.goto(`${site}/blog/2025-06-20-limits-of-detection-and-quantitation/`, {
    waitUntil: "networkidle",
  });
  const lodUpdated = await page.evaluate(() => {
    const slider = document.getElementById("noise-slider");
    const avg = document.getElementById("avg-checkbox");
    if (!(slider instanceof HTMLInputElement) || !(avg instanceof HTMLInputElement)) return false;
    slider.value = "40";
    slider.dispatchEvent(new Event("input", { bubbles: true }));
    avg.checked = true;
    avg.dispatchEvent(new Event("change", { bubbles: true }));
    return (
      document.getElementById("noise-val")?.textContent === "40" &&
      document.getElementById("effective-noise-val")?.textContent === "20.0" &&
      document.getElementById("lod-result")?.textContent === "11.00"
    );
  });
  check("LodSandbox sliders and n=4 averaging compute expected LOD", lodUpdated);

  // Prose links must not rely on colour alone (WCAG 1.4.1): the link colour is
  // 1.51:1 against body text and 1.10:1 against a caption. Every unstyled link
  // inside a paragraph, list item, or caption is underlined; component links
  // (cards, chips, the theme nav) and heading links keep their own treatment.
  // In the masthead design, bordered buttons stay undecorated, while the
  // research theme links and paper titles are underlined as well.
  const proseLinkCases = [
    ["/about/", "main p a:not([class])", "underline"],
    ["/contact/", "main p a:not([class])", "underline"],
    ["/404.html", "main a.btn", "none"],
    ["/", "figcaption a", "underline"],
    ["/blog/2025-06-20-limits-of-detection-and-quantitation/", ".post-body li a", "underline"],
    ["/publications/", ".themes a", "underline"],
    ["/publications/", "h4 a", "underline"],
  ];
  for (const [route, selector, expected] of proseLinkCases) {
    await page.goto(`${site}${route}`, { waitUntil: "load" });
    const decoration = await page
      .$eval(selector, (el) => getComputedStyle(el).textDecorationLine)
      .catch(() => "missing");
    check(
      `prose link decoration ${route} ${selector}`,
      decoration === expected,
      `${decoration} (expected ${expected})`,
    );
  }

  // Keep the scientific outcomes without disclosing industrial employer or financial figures.
  await page.goto(`${site}/about/`, { waitUntil: "load" });
  const laboratoryCopy = await page.locator("main").innerText();
  check(
    "About preserves analytical capability without confidential details",
    /trace-element methods for high-purity materials/.test(laboratoryCopy) &&
      /capital proposal for ion chromatography and ICP-MS/.test(laboratoryCopy) &&
      !/\$\d[\d,]*|\bManufacturing\b/i.test(laboratoryCopy),
  );

  // The masthead reserves its own space above the content, and the menu
  // button lives inside it. The masthead is not sticky by design; the modal
  // menu's focus, Tab, and Escape behaviour is checked above.
  console.log("\n═══ mobile masthead (390px) ═══");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${site}/`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);

  const headerLayout = await page.evaluate(() => {
    const header = document.querySelector("header.masthead");
    const toggle = document.querySelector("#menu-open");
    const main = document.querySelector("main");
    if (!(header instanceof HTMLElement) || !(toggle instanceof HTMLElement) || !main) return null;
    const h = header.getBoundingClientRect();
    return {
      headerHeight: h.height,
      toggleInside: header.contains(toggle),
      toggleVisible: toggle.offsetParent !== null,
      mainTop: main.getBoundingClientRect().top,
    };
  });
  check(
    "mobile masthead sits in flow above the content",
    headerLayout !== null &&
      headerLayout.headerHeight > 0 &&
      headerLayout.mainTop >= headerLayout.headerHeight - 1,
    headerLayout
      ? `header ${Math.round(headerLayout.headerHeight)}px, main starts at ${Math.round(headerLayout.mainTop)}px`
      : "header or main missing",
  );
  check(
    "menu button lives inside the masthead and is shown",
    headerLayout?.toggleInside === true && headerLayout?.toggleVisible === true,
  );

  check(
    "zero browser runtime/console errors",
    runtimeErrors.length === 0,
    runtimeErrors.join("; "),
  );

  await context.close();
} finally {
  await browser.close();
}
console.log(
  `\n${"=".repeat(44)}\nRESULT: ${failures === 0 ? "ALL PASS ✓" : `${failures} FAILURE(S) ✗`}`,
);
process.exitCode = failures ? 1 : 0;
