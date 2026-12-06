// Post-build static verification for built HTML, links, canonicals, security attributes, and image metadata.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { JSDOM } from "jsdom";

const DIST_DIR = "dist";
const PUBLIC_IMAGES_DIR = "public/assets/images";
const SITE_ORIGIN = "https://ericjanusson.ca";
const EXPECTED_HOST = "ericjanusson.ca";
// Same-origin paths published by other repositories' GitHub Pages sites under
// this custom domain; they are not part of this build's dist/.
const SEPARATE_PAGES_SITES = ["/MassFlow/"];
// Personal profile URLs the site no longer publishes. Scanned across generated
// text assets so JSON-LD and sitemaps are covered, not only <a href> links.
const RETIRED_PUBLIC_URLS = [/linkedin\.com\/in\/eric-?janusson/i];
const TEXT_ASSET_PATTERN = /\.(html?|xml|txt|json|js)$/i;
/** DOM nodeType values that contribute text: text nodes and elements. */
const TEXT_OR_ELEMENT = new Set([3, 1]);

function walk(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else files.push(full);
  }
  return files;
}

/**
 * Nested anchors are invalid HTML. Browsers reparent the inner link, which can
 * pull a card's label out of its own layout box, so reject the source markup
 * before JSDOM's error recovery hides the problem.
 */
function hasNestedAnchor(html) {
  let depth = 0;
  for (const match of html.matchAll(/<a\b[^>]*>|<\/a\s*>/gi)) {
    if (match[0][1] === "/") {
      depth = Math.max(0, depth - 1);
    } else {
      if (depth > 0) return true;
      depth += 1;
    }
  }
  return false;
}

function normalizeRoute(relPath) {
  const withSlash = "/" + relPath.replace(/\\/g, "/");
  if (withSlash === "/index.html") return "/";
  if (withSlash.endsWith("/index.html")) return withSlash.slice(0, -10);
  return withSlash;
}

function encodePathname(pathname) {
  // Index literal filenames in URL form rather than decoding URL separators
  // into filesystem separators (e.g. %2F must not turn into a directory).
  return pathname.split("/").map(encodeURIComponent).join("/");
}

function normalizeURLPathname(pathname) {
  return pathname
    .split("/")
    .map((segment) => {
      try {
        segment = decodeURIComponent(segment);
      } catch {
        // Treat malformed escapes as literal filename characters.
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function checkImageMetadata(filePath, failures) {
  const buf = readFileSync(filePath);
  const lower = filePath.toLowerCase();

  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) {
    if (buf[0] !== 0xff || buf[1] !== 0xd8) {
      failures.push(`${filePath}: invalid JPEG SOI header`);
      return;
    }
    let offset = 2;
    while (offset + 4 <= buf.length) {
      if (buf[offset] !== 0xff) break;
      const marker = buf[offset + 1];
      if (marker === 0xda || marker === 0xd9) break; // SOS or EOI
      const segLen = buf.readUInt16BE(offset + 2);
      const payload = buf.subarray(offset + 4, offset + 2 + segLen);
      if (marker === 0xe1) {
        const header = payload.subarray(0, 32).toString("latin1");
        if (header.startsWith("Exif\0\0") || header.includes("ns.adobe.com/xap")) {
          failures.push(`${filePath}: contains APP1 EXIF/XMP metadata`);
        }
      } else if (marker === 0xed) {
        failures.push(`${filePath}: contains APP13 IPTC metadata`);
      } else if (marker === 0xfe) {
        failures.push(`${filePath}: contains JPEG COM comment`);
      }
      offset += 2 + segLen;
    }
  } else if (lower.endsWith(".png")) {
    const sig = "89504e470d0a1a0a";
    if (buf.subarray(0, 8).toString("hex") !== sig) {
      failures.push(`${filePath}: invalid PNG signature`);
      return;
    }
    let offset = 8;
    while (offset + 12 <= buf.length) {
      const length = buf.readUInt32BE(offset);
      const type = buf.subarray(offset + 4, offset + 8).toString("ascii");
      if (type === "eXIf" || type === "tEXt" || type === "zTXt" || type === "iTXt") {
        failures.push(`${filePath}: contains PNG ${type} metadata chunk`);
      }
      offset += 12 + length;
    }
  }
}

function verifyDist() {
  if (!existsSync(DIST_DIR)) {
    console.error(`ERROR: ${DIST_DIR}/ does not exist. Run \`npm run build\` first.`);
    process.exit(1);
  }

  const failures = [];

  // 1. CNAME & robots.txt
  const cnamePath = join(DIST_DIR, "CNAME");
  if (!existsSync(cnamePath) || readFileSync(cnamePath, "utf8").trim() !== EXPECTED_HOST) {
    failures.push(`dist/CNAME must equal "${EXPECTED_HOST}"`);
  }

  const robotsPath = join(DIST_DIR, "robots.txt");
  const robots = existsSync(robotsPath) ? readFileSync(robotsPath, "utf8") : "";
  if (!robots.includes(`Sitemap: ${SITE_ORIGIN}/sitemap-index.xml`)) {
    failures.push(`dist/robots.txt missing Sitemap: ${SITE_ORIGIN}/sitemap-index.xml`);
  }

  // 2. Build route index from generated HTML
  const allFiles = walk(DIST_DIR);
  const assetPaths = new Set(
    allFiles.map((file) => encodePathname("/" + relative(DIST_DIR, file).replace(/\\/g, "/"))),
  );
  const htmlFiles = allFiles.filter((file) => file.endsWith(".html"));
  if (htmlFiles.length === 0) failures.push("No HTML files built under dist/");

  for (const file of allFiles.filter((f) => TEXT_ASSET_PATTERN.test(f))) {
    const text = readFileSync(file, "utf8");
    for (const pattern of RETIRED_PUBLIC_URLS) {
      if (pattern.test(text)) {
        failures.push(`${relative(DIST_DIR, file)}: retired personal profile URL published`);
      }
    }
  }

  const routes = new Map();
  for (const file of htmlFiles) {
    const route = encodePathname(normalizeRoute(relative(DIST_DIR, file)));
    const html = readFileSync(file, "utf8");
    const doc = new JSDOM(html).window.document;
    const ids = new Set(
      [...doc.querySelectorAll("[id]")].map((el) => el.getAttribute("id")).filter(Boolean),
    );
    routes.set(route, { file, html, doc, ids });
  }

  // 3. Sitemap entries must all resolve to built routes on apex origin
  const sitemapPath = join(DIST_DIR, "sitemap-0.xml");
  if (!existsSync(sitemapPath)) {
    failures.push("dist/sitemap-0.xml missing");
  } else {
    const sitemap = readFileSync(sitemapPath, "utf8");
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    if (locs.length === 0) failures.push("dist/sitemap-0.xml has no <loc> entries");
    for (const loc of locs) {
      if (!loc.startsWith(`${SITE_ORIGIN}/`)) {
        failures.push(`Sitemap entry uses non-apex origin: ${loc}`);
        continue;
      }
      const route = normalizeURLPathname(new URL(loc).pathname);
      if (!routes.has(route)) {
        failures.push(`Sitemap route not found in dist/: ${route}`);
      }
    }
  }

  // App Store review links to these URLs, so they must stay resolvable and
  // canonicalise to themselves. They are static files, so the sitemap never
  // lists them.
  for (const route of ["/billet/", "/billet/privacy/", "/billet/support/"]) {
    const page = routes.get(route);
    if (!page) {
      failures.push(`Registered Billet URL is missing from dist/: ${route}`);
      continue;
    }
    const canonical = page.doc.querySelector('link[rel="canonical"]')?.getAttribute("href");
    if (canonical !== `${SITE_ORIGIN}${route}`) {
      failures.push(`Registered Billet URL ${route}: canonical is ${canonical ?? "missing"}`);
    }
  }

  // 4. Per-page HTML hygiene, links, canonicals, security attributes
  for (const [route, { html, doc }] of routes) {
    if (hasNestedAnchor(html)) {
      failures.push(`${route}: nested <a> elements break card layout`);
    }

    const pageURL = new URL(route, SITE_ORIGIN);
    const canonicalHref = doc.querySelector('link[rel="canonical"]')?.getAttribute("href");
    if (!canonicalHref || !canonicalHref.startsWith(`${SITE_ORIGIN}/`)) {
      failures.push(`${route}: invalid or missing canonical URL (${canonicalHref ?? "none"})`);
    }

    const referrerPolicy = doc.querySelector('meta[name="referrer"]')?.getAttribute("content");
    if (referrerPolicy !== "strict-origin-when-cross-origin") {
      failures.push(`${route}: missing strict-origin-when-cross-origin referrer policy`);
    }

    // Check internal href/src references and anchors (skipping inline <script> literals)
    for (const el of doc.querySelectorAll("[href], [src]")) {
      const tagName = el.tagName.toLowerCase();
      const attr = el.hasAttribute("href") ? "href" : "src";
      const href = el.getAttribute(attr) ?? "";
      if (!href) continue;

      if (/^(javascript|vbscript):/i.test(href.trim())) {
        failures.push(`${route}: unsafe script URL in ${attr}="${href}"`);
        continue;
      }

      if (tagName === "a" && (el.getAttribute("target") ?? "").toLowerCase() === "_blank") {
        const relTokens = new Set((el.getAttribute("rel") ?? "").toLowerCase().split(/\s+/));
        if (!relTokens.has("noopener") || !relTokens.has("noreferrer")) {
          failures.push(
            `${route}: external target="_blank" link missing noopener noreferrer (${href})`,
          );
        }
      }

      let url;
      try {
        url = new URL(href, pageURL);
      } catch {
        failures.push(`${route}: invalid URL ${attr}="${href}"`);
        continue;
      }

      const isWebURL = url.protocol === "http:" || url.protocol === "https:";
      const sameOrigin =
        url.origin === pageURL.origin &&
        !SEPARATE_PAGES_SITES.some((prefix) => url.pathname.startsWith(prefix));
      if ((isWebURL && !sameOrigin) || url.protocol === "mailto:" || url.protocol === "data:") {
        const relTokens = new Set((el.getAttribute("rel") ?? "").toLowerCase().split(/\s+/));
        if (
          tagName === "link" &&
          (relTokens.has("stylesheet") || relTokens.has("preload")) &&
          !sameOrigin
        ) {
          failures.push(`${route}: external stylesheet/preload URL disallowed (${href})`);
        }
        continue;
      }

      // Preserve the existing rejection of unsupported non-web schemes.
      if (!isWebURL) {
        failures.push(`${route}: broken internal route ${attr}="${href}"`);
        continue;
      }

      // Queries do not affect the built file or route. Resolve relative paths
      // before applying the site's directory-style route normalization.
      let targetRoute = normalizeURLPathname(url.pathname);
      if (
        targetRoute !== "/" &&
        !targetRoute.endsWith(".html") &&
        !targetRoute.endsWith("/") &&
        !/\.[a-z0-9]+$/i.test(targetRoute)
      ) {
        targetRoute += "/";
      }

      if (/\.(css|js|svg|png|jpg|jpeg|webp|woff2|xml|txt|ico|pdf)$/i.test(targetRoute)) {
        if (!assetPaths.has(targetRoute)) {
          failures.push(`${route}: broken static asset ${attr}="${href}"`);
        }
        continue;
      }

      const target = routes.get(targetRoute);
      if (!target) {
        failures.push(`${route}: broken internal route ${attr}="${href}"`);
      } else if (url.hash) {
        let hash;
        try {
          hash = decodeURIComponent(url.hash.slice(1));
        } catch {
          failures.push(`${route}: invalid fragment encoding ${attr}="${href}"`);
          continue;
        }
        if (!target.ids.has(hash)) {
          failures.push(`${route}: broken fragment anchor ${attr}="${href}"`);
        }
      }
    }

    // Pagefind derives a `data-pagefind-meta` value by concatenating the
    // element's text, so several text-bearing children merge into one value with
    // no separator ("LOD" + "LOQ" → "LODLOQ") and the site's comma-splitting
    // renderer shows a single merged chip. One child — including one wrapper
    // element — is fine; more than one is a silently corrupted value.
    for (const el of doc.querySelectorAll("[data-pagefind-meta]")) {
      const textChildren = [...el.childNodes].filter(
        (node) => TEXT_OR_ELEMENT.has(node.nodeType) && node.textContent?.trim(),
      );
      if (textChildren.length > 1) {
        failures.push(
          `${route}: data-pagefind-meta="${el.getAttribute(
            "data-pagefind-meta",
          )}" splits into ${textChildren.length} children; Pagefind joins them without a separator`,
        );
      }
    }

    // Disallow external CDN script sources
    for (const script of doc.querySelectorAll("script[src]")) {
      const src = script.getAttribute("src") ?? "";
      if (/^(https?:)?\/\//i.test(src)) {
        try {
          if (new URL(src, pageURL).origin !== pageURL.origin) {
            failures.push(`${route}: external script src disallowed (${src})`);
          }
        } catch {
          failures.push(`${route}: invalid script src (${src})`);
        }
      }
    }

    // Guard against leaked local paths
    if (/\/Users\/[a-z0-9_-]+/i.test(html)) {
      failures.push(`${route}: local filesystem path leaked into built HTML`);
    }
  }

  // 5. Public images EXIF/XMP/IPTC hygiene
  if (existsSync(PUBLIC_IMAGES_DIR)) {
    for (const imageFile of walk(PUBLIC_IMAGES_DIR)) {
      if (/\.(jpe?g|png)$/i.test(imageFile)) {
        checkImageMetadata(imageFile, failures);
      }
    }
  }

  if (failures.length > 0) {
    console.error(`SITE VERIFICATION FAILED (${failures.length} issue(s)):`);
    for (const issue of failures) console.error(`  - ${issue}`);
    process.exit(1);
  }

  console.log(
    `SITE VERIFICATION PASSED: ${routes.size} HTML routes, links, canonicals, CSP/link hygiene, and public image metadata verified.`,
  );
}

verifyDist();
