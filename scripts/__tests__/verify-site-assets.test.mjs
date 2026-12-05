import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

// Runs the real verifier CLI against a disposable dist/ tree. The verifier
// resolves dist/ from the working directory, so each fixture is its own cwd.
const VERIFIER = resolve("scripts/verify-site.mjs");
const ORIGIN = "https://ericjanusson.ca";
const fixtures = [];

const BASE_PAGES = {
  "/": `<h1 id="top">Home</h1>`,
  "/about/": `<h1 id="top">Experience</h1>`,
  // Registered App Store URLs; the verifier requires all three to exist.
  "/billet/": `<h1>Billet</h1>`,
  "/billet/privacy/": `<h1>Privacy</h1>`,
  "/billet/support/": `<h1>Support</h1>`,
};

function page(route, body) {
  return `<!doctype html><html><head>
    <link rel="canonical" href="${ORIGIN}${route}">
    <meta name="referrer" content="strict-origin-when-cross-origin">
  </head><body>${body}</body></html>`;
}

function buildSite({ pages = {}, files = {} } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), "verify-site-"));
  fixtures.push(cwd);
  const write = (rel, content) => {
    const full = join(cwd, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  };

  const routes = { ...BASE_PAGES, ...pages };
  for (const [route, body] of Object.entries(routes)) {
    const file = route === "/" ? "index.html" : `${route.slice(1)}index.html`;
    write(join("dist", file), page(route, body));
  }
  write("dist/CNAME", "ericjanusson.ca");
  write("dist/robots.txt", `Sitemap: ${ORIGIN}/sitemap-index.xml`);
  write(
    "dist/sitemap-0.xml",
    `<urlset>${Object.keys(routes)
      .map((route) => `<url><loc>${ORIGIN}${route}</loc></url>`)
      .join("")}</urlset>`,
  );
  for (const [rel, content] of Object.entries(files)) write(join("dist", rel), content);
  return cwd;
}

function verify(cwd) {
  const result = spawnSync(process.execPath, [VERIFIER], { cwd, encoding: "utf8" });
  if (result.error) throw result.error;
  return { status: result.status, output: result.stdout + result.stderr };
}

afterEach(() => {
  for (const cwd of fixtures.splice(0)) rmSync(cwd, { recursive: true, force: true });
});

describe("site verifier regression fixtures", () => {
  it("passes a minimal valid site", () => {
    const result = verify(buildSite());

    expect(result.status, result.output).toBe(0);
  });

  it("accepts a valid fragment anchor on another page", () => {
    const result = verify(buildSite({ pages: { "/contact/": `<a href="/about/#top">x</a>` } }));

    expect(result.status, result.output).toBe(0);
  });

  it("fails when generated HTML publishes the retired personal LinkedIn profile", () => {
    const body = `<script type="application/ld+json">{"sameAs":["https://www.linkedin.com/in/eric-janusson"]}</script>`;
    const result = verify(buildSite({ pages: { "/contact/": body } }));

    expect(result.status).toBe(1);
    expect(result.output).toContain("retired personal profile URL published");
  });

  it("fails when a non-HTML metadata file publishes the retired URL", () => {
    const sitemapWithProfile = `<urlset><url><loc>${ORIGIN}/</loc></url><!-- https://www.linkedin.com/in/eric-janusson --></urlset>`;
    const result = verify(buildSite({ files: { "sitemap-0.xml": sitemapWithProfile } }));

    expect(result.status).toBe(1);
    expect(result.output).toContain("sitemap-0.xml: retired personal profile URL published");
  });

  it("accepts a linked résumé PDF that exists in dist/", () => {
    const cwd = buildSite({
      pages: {
        "/contact/": `<a href="/assets/files/eric-janusson-resume.pdf" download="eric-janusson-resume.pdf">Download résumé (PDF)</a>`,
      },
      files: { "assets/files/eric-janusson-resume.pdf": "%PDF-1.4\n" },
    });
    const result = verify(cwd);

    expect(result.status, result.output).toBe(0);
  });

  it("fails when a linked résumé PDF is missing from dist/", () => {
    const cwd = buildSite({
      pages: {
        "/contact/": `<a href="/assets/files/eric-janusson-resume.pdf">Download résumé (PDF)</a>`,
      },
    });
    const result = verify(cwd);

    expect(result.status).toBe(1);
    expect(result.output).toContain(
      'broken static asset href="/assets/files/eric-janusson-resume.pdf"',
    );
  });

  it("stays valid when the résumé falls back to a pre-addressed email request", () => {
    const result = verify(
      buildSite({
        pages: {
          "/": `<a href="mailto:eric@ericjanusson.ca?subject=R%C3%A9sum%C3%A9%20request">Request a résumé</a>`,
        },
      }),
    );

    expect(result.status, result.output).toBe(0);
  });

  it("fails when a card nests an anchor inside another anchor", () => {
    const result = verify(
      buildSite({
        pages: {
          "/contact/": `<a class="card" href="/"><span><a href="mailto:eric@ericjanusson.ca">eric@ericjanusson.ca</a></span></a>`,
        },
      }),
    );

    expect(result.status).toBe(1);
    expect(result.output).toContain("nested <a> elements break card layout");
  });

  it("still fails on a broken internal route", () => {
    const result = verify(buildSite({ pages: { "/contact/": `<a href="/missing/">x</a>` } }));

    expect(result.status).toBe(1);
    expect(result.output).toContain('broken internal route href="/missing/"');
  });

  it("still fails on a broken fragment anchor", () => {
    const result = verify(buildSite({ pages: { "/contact/": `<a href="/about/#nope">x</a>` } }));

    expect(result.status).toBe(1);
    expect(result.output).toContain('broken fragment anchor href="/about/#nope"');
  });
});
