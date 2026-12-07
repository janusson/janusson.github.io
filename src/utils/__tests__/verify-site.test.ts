import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const verifier = resolve("scripts/verify-site.mjs");
const origin = "https://ericjanusson.ca";
const sourceRoute = "/guides/topic/";
const fixtures: string[] = [];

function verify(markup: string, source = sourceRoute) {
  // Run the real CLI against a disposable site, never the working dist/ tree.
  const cwd = mkdtempSync(join(tmpdir(), "verify-site-"));
  fixtures.push(cwd);
  function write(path: string, content: string) {
    const file = join(cwd, "dist", path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
  // The verifier also requires the registered Billet app-store URLs to exist.
  const billetRoutes = ["/billet/", "/billet/privacy/", "/billet/support/"];
  for (const route of [
    "/",
    sourceRoute,
    "/guides/next/",
    "/café notes/",
    "/standalone.html",
    ...billetRoutes,
  ]) {
    const file = route.endsWith("/") ? `${route}index.html` : route;
    write(
      file,
      `<link rel="canonical" href="${origin}${route}">
       <meta name="referrer" content="strict-origin-when-cross-origin">
       <h1 id="${route === source ? "current" : "target"}">Fixture</h1>
       <h2 id="café notes">Encoded fragment</h2>
       ${route === source ? markup : ""}`,
    );
  }
  write("CNAME", "ericjanusson.ca");
  write("robots.txt", `Sitemap: ${origin}/sitemap-index.xml`);
  write(
    "sitemap-0.xml",
    `<urlset><url><loc>${origin}/</loc></url><url><loc>${origin}/café notes/</loc></url></urlset>`,
  );
  write("assets/site.css", "body {}");
  write("assets/my photo.svg", "<svg/>");
  write("assets/site+print.css", "body {}");
  const result = spawnSync(process.execPath, [verifier], { cwd, encoding: "utf8" });
  if (result.error) throw result.error;
  return { status: result.status, output: result.stdout + result.stderr };
}

afterEach(() => {
  for (const fixture of fixtures.splice(0)) rmSync(fixture, { recursive: true, force: true });
});

describe("built-site link verification", () => {
  it("resolves valid URL references against the current nested page", () => {
    const hrefs = [
      "/guides/next/?view=full#target",
      "../next/?view=full#target",
      "./?view=full#current",
      "?view=full#current",
      "?view=full",
      "#current",
      "#caf%C3%A9%20notes",
      "../next/#caf%C3%A9%20notes",
      `${origin}/guides/next/?view=full#target`,
      "https://ERICJANUSSON.ca:443/guides/next/#target",
      "//ericjanusson.ca/guides/next/#target",
      "/assets/site.css?v=1#ignored",
      "../../assets/site.css?v=1",
      `${origin}/assets/site.css?v=1`,
    ];
    const result = verify(hrefs.map((href) => `<a href="${href}">Link</a>`).join(""));
    expect(result.status, result.output).toBe(0);
    expect(result.output).toContain("SITE VERIFICATION PASSED");
  });

  it("uses the directory of a page URL ending in .html", () => {
    const result = verify('<a href="guides/next/?q=1#target">Link</a>', "/standalone.html");
    expect(result.status, result.output).toBe(0);
  });

  it("matches URL-encoded paths to literal asset filenames and route directories", () => {
    const result = verify(`
      <a href="/assets/my photo.svg?v=1">Asset</a>
      <a href="../../assets/my%20photo.svg">Encoded asset</a>
      <a href="/assets/site+print.css">Punctuation asset</a>
      <a href="/café notes/#target">Unicode route</a>
      <a href="${origin}/caf%C3%A9%20notes/#target">Encoded route</a>
      <a href="/caf%c3%a9%20notes/#target">Lowercase encoding</a>`);
    expect(result.status, result.output).toBe(0);
  });

  it.each([
    ["/missing/?q=1", "internal route"],
    ["../missing/?q=1", "internal route"],
    [`${origin}/missing/?q=1`, "internal route"],
    ["//ericjanusson.ca/missing/", "internal route"],
    ["#missing", "fragment anchor"],
    ["?q=1#missing", "fragment anchor"],
    ["../next/?q=1#missing", "fragment anchor"],
    [`${origin}/guides/next/?q=1#missing`, "fragment anchor"],
    ["../next/#missing%20fragment", "fragment anchor"],
    ["/assets/missing.css?v=1", "static asset"],
    ["../../assets/missing.css?v=1", "static asset"],
    [`${origin}/assets/missing.css?v=1`, "static asset"],
    ["/assets%2Fsite.css", "static asset"],
  ])("rejects broken href=%s with a clear diagnostic", (href, kind) => {
    const result = verify(`<a href="${href}">Broken</a>`);
    expect(result.status, result.output).toBe(1);
    expect(result.output).toContain("SITE VERIFICATION FAILED (1 issue(s))");
    expect(result.output).toContain(`${sourceRoute}: broken ${kind} href="${href}"`);
  });

  it("keeps external origins and supported non-web links out of local route checks", () => {
    const hrefs = [
      "https://example.org/missing/#missing",
      "https://ericjanusson.ca.evil.example/missing/#missing",
      "//ericjanusson.ca.evil.example/missing/#missing",
      "https://ericjanusson.ca:444/missing/",
      "http://ericjanusson.ca/missing/",
      "https://ericjanusson.ca@evil.example/missing/",
      "mailto:hello@example.org",
      "data:text/plain,hello",
    ];
    const result = verify(hrefs.map((href) => `<a href="${href}">Link</a>`).join(""));
    expect(result.status, result.output).toBe(0);
  });

  it.each(["stylesheet", "preload"])("rejects lookalike-origin %s links", (rel) => {
    const href = "https://ericjanusson.ca.evil.example/assets/site.css";
    const result = verify(`<link rel="${rel}" href="${href}">`);
    expect(result.status, result.output).toBe(1);
    expect(result.output).toContain(`external stylesheet/preload URL disallowed (${href})`);
  });

  it.each([
    ['<a href="javascript:alert(1)">Unsafe</a>', "unsafe script URL"],
    ['<a href="vbscript:alert(1)">Unsafe</a>', "unsafe script URL"],
    ['<a href="https://example.org" target="_blank">Link</a>', "missing noopener noreferrer"],
    ['<script src="https://example.org/script.js"></script>', "external script src disallowed"],
    [
      '<script src="https://ericjanusson.ca.evil.example/script.js"></script>',
      "external script src disallowed",
    ],
  ])("preserves security failures for %s", (markup, diagnostic) => {
    const result = verify(markup);
    expect(result.status, result.output).toBe(1);
    expect(result.output).toContain(diagnostic);
  });

  it("treats the separately published MassFlow docs as external, but nothing else", () => {
    const allowed = verify(
      `<a href="${origin}/MassFlow/">Docs</a><a href="/MassFlow/api/">API</a>`,
    );
    expect(allowed.status, allowed.output).toBe(0);

    const lookalike = verify(`<a href="${origin}/MassFlowDocs/">Docs</a>`);
    expect(lookalike.status, lookalike.output).toBe(1);
    expect(lookalike.output).toContain(`${sourceRoute}: broken internal route`);
  });
});
