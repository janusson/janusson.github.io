// Responsive QA harness for the built site and a running Chromium CDP server.
// See responsive-check.sh; PORT and CDP_PORT default to 4321 and 9226.
import { readdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const site = `http://127.0.0.1:${process.env.PORT || 4321}`;
const cdp = `http://127.0.0.1:${process.env.CDP_PORT || 9226}`;
// Exercise both sides of the site's 640px and 768px breakpoints.
const widths = [320, 390, 640, 641, 767, 768, 769, 979, 980, 1280, 1440];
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
        const grid = document.querySelector("#work .software");
        const tabs = document.querySelector('[aria-label="Research themes"] ul');
        const pubsGrid = document.querySelector('[aria-label="Research themes"]')?.parentElement;
        return {
          innerWidth,
          scrollWidth: doc.scrollWidth,
          overflowers,
          gridCols: grid ? getComputedStyle(grid).gridTemplateColumns.split(" ").length : null,
          tabsDirection: tabs ? getComputedStyle(tabs).flexDirection : null,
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
          "scientific software grid columns",
          metrics.gridCols === (width < 640 ? 1 : width < 980 ? 2 : 3),
          `${metrics.gridCols} col(s)`,
        );
      }
      if (path === "/publications/") {
        check(
          "theme tabs direction",
          metrics.tabsDirection === (width < 768 ? "row" : "column"),
          String(metrics.tabsDirection),
        );
        if (width < 768)
          check(
            "theme tabs scroll horizontally",
            metrics.tabsOverflow === "auto" || metrics.tabsOverflow === "scroll",
            String(metrics.tabsOverflow),
          );
        check(
          "publications grid columns",
          metrics.pubsGridCols === (width < 768 ? 1 : 2),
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

  // Verify live Pagefind search returns MSMCP article on /posts/. The first
  // query also loads the index, so wait for results instead of a fixed delay.
  await page.goto(`${site}/posts/`, { waitUntil: "networkidle" });
  await page.fill("#search-input", "MSMCP");
  await page
    .waitForFunction(() => document.querySelectorAll("#search-results a").length > 0, null, {
      timeout: 10000,
    })
    .catch(() => {});
  const searchMatched = await page.evaluate(() =>
    [...document.querySelectorAll("#search-results a")].some((a) =>
      a.getAttribute("href")?.includes("2026-11-16-msmcp-architecture-and-provenance"),
    ),
  );
  check("Pagefind live search resolves MSMCP post", searchMatched);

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
  const proseLinkCases = [
    ["/about/", "main p a:not([class])", "underline"],
    ["/about/", "main p a.btn", "none"],
    ["/", "figcaption a", "underline"],
    ["/blog/2025-06-20-limits-of-detection-and-quantitation/", ".post-body li a", "underline"],
    ["/publications/", "[data-theme-nav]", "none"],
    ["/publications/", "h3 a", "none"],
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

  // MDX math parsing must leave the two dollar amounts in this paragraph intact.
  await page.goto(`${site}/about/`, { waitUntil: "load" });
  const tmcCopy = await page.locator("#laboratory-work").innerText();
  check(
    "About renders both TMC dollar amounts and their context as prose",
    /\$100,000 a year in external testing costs/.test(tmcCopy) &&
      /capital proposal of more than \$500,000/.test(tmcCopy) &&
      (await page.locator("#laboratory-work .katex").count()) === 0,
  );

  // The mobile header must reserve its own space: no floating button over the
  // page, and the drawer opens below the header so the toggle stays clickable.
  console.log("\n═══ mobile header & drawer (390px) ═══");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${site}/`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);

  const headerLayout = await page.evaluate(() => {
    const header = document.querySelector("header.mobile-header");
    const toggle = document.querySelector(".sidebar-menu-toggle");
    const main = document.querySelector("main");
    if (!(header instanceof HTMLElement) || !(toggle instanceof HTMLElement) || !main) return null;
    const h = header.getBoundingClientRect();
    return {
      headerHeight: h.height,
      toggleInside: header.contains(toggle),
      mainTop: main.getBoundingClientRect().top,
    };
  });
  check(
    "mobile header sits in flow above the content",
    headerLayout !== null &&
      headerLayout.headerHeight > 0 &&
      headerLayout.mainTop >= headerLayout.headerHeight - 1,
    headerLayout
      ? `header ${Math.round(headerLayout.headerHeight)}px, main starts at ${Math.round(headerLayout.mainTop)}px`
      : "header or main missing",
  );
  check(
    "menu toggle lives inside the header",
    headerLayout?.toggleInside === true,
    headerLayout?.toggleInside ? "" : "toggle is not a header child",
  );

  const headerSticky = await page.evaluate(async () => {
    const header = document.querySelector("header.mobile-header");
    if (!(header instanceof HTMLElement)) return false;
    window.scrollTo(0, 800);
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const top = header.getBoundingClientRect().top;
    window.scrollTo(0, 0);
    return Math.abs(top) <= 1;
  });
  check("mobile header stays pinned while scrolling", headerSticky === true);

  await page.click(".sidebar-menu-toggle");
  await page.waitForTimeout(400);
  const openState = await page.evaluate(() => {
    const drawer = document.getElementById("sidebar");
    const toggle = document.querySelector(".sidebar-menu-toggle");
    const main = document.querySelector(".main-content");
    const header = document.querySelector("header.mobile-header");
    return {
      expanded: toggle?.getAttribute("aria-expanded"),
      drawerTop: drawer?.getBoundingClientRect().top ?? -1,
      headerHeight: header?.getBoundingClientRect().height ?? 0,
      visibility: drawer ? getComputedStyle(drawer).visibility : "missing",
      focusInDrawer: drawer?.contains(document.activeElement) ?? false,
      mainInert: main?.hasAttribute("inert") ?? false,
    };
  });
  check("drawer opens", openState.expanded === "true" && openState.visibility === "visible");
  check(
    "drawer opens below the header",
    openState.drawerTop >= openState.headerHeight - 1,
    `drawer top ${Math.round(openState.drawerTop)}px / header ${Math.round(openState.headerHeight)}px`,
  );
  check("focus moves into the drawer", openState.focusInDrawer === true);
  check("background content is inert while open", openState.mainInert === true);

  // Tab is trapped between the toggle and the drawer links.
  await page.keyboard.press("Tab");
  const trapped = await page.evaluate(() => document.activeElement?.className ?? "");
  check("Tab stays inside the drawer controls", trapped.includes("sidebar-menu-toggle"));

  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  const closedState = await page.evaluate(() => {
    const drawer = document.getElementById("sidebar");
    const toggle = document.querySelector(".sidebar-menu-toggle");
    const main = document.querySelector(".main-content");
    return {
      expanded: toggle?.getAttribute("aria-expanded"),
      visibility: drawer ? getComputedStyle(drawer).visibility : "missing",
      focusRestored: document.activeElement === toggle,
      mainInert: main?.hasAttribute("inert") ?? false,
    };
  });
  check(
    "Escape closes the drawer",
    closedState.expanded === "false" && closedState.visibility === "hidden",
  );
  check("focus returns to the menu toggle", closedState.focusRestored === true);
  check("background content is interactive again", closedState.mainInert === false);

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
