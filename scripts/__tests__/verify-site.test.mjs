import { describe, expect, it } from "vitest";
import { runScript } from "./run-script.mjs";

/**
 * `scripts/verify-site.mjs` is the CI gate that decides whether a build is
 * publishable: canonicals, link security, internal links, anchors, registered
 * Billet URLs, retired profiles, résumé downloads, and image metadata. Each
 * fixture is a minimal valid build plus one mutation that must fail the gate.
 */
const ORIGIN = "https://ericjanusson.ca";

function page({ canonical, body = "", head = "" }) {
  return [
    '<!doctype html><html lang="en"><head><meta charset="utf-8">',
    `<link rel="canonical" href="${canonical}">`,
    '<meta name="referrer" content="strict-origin-when-cross-origin">',
    head,
    `</head><body><main>${body}</main></body></html>`,
  ].join("");
}

/** A valid two-route build; overrides replace whole files. */
function build(home = {}, about = {}, overrides = {}) {
  return {
    "dist/CNAME": "ericjanusson.ca\n",
    "dist/robots.txt": `User-agent: *\nSitemap: ${ORIGIN}/sitemap-index.xml\n`,
    "dist/sitemap-0.xml":
      `<urlset><url><loc>${ORIGIN}/</loc></url>` +
      `<url><loc>${ORIGIN}/about/</loc></url></urlset>`,
    "dist/index.html": page({
      canonical: `${ORIGIN}/`,
      body: '<a href="/about/">About</a>',
      ...home,
    }),
    "dist/about/index.html": page({
      canonical: `${ORIGIN}/about/`,
      body: '<a href="/">Home</a>',
      ...about,
    }),
    // Registered App Store URLs; the verifier requires all three to exist.
    "dist/billet/index.html": page({
      canonical: `${ORIGIN}/billet/`,
      body: "<h1>Billet</h1>",
    }),
    "dist/billet/privacy/index.html": page({
      canonical: `${ORIGIN}/billet/privacy/`,
      body: "<h1>Privacy</h1>",
    }),
    "dist/billet/support/index.html": page({
      canonical: `${ORIGIN}/billet/support/`,
      body: "<h1>Support</h1>",
    }),
    ...overrides,
  };
}

/** PNG signature only — enough for the image checks to accept the file. */
function pngSignature() {
  return Buffer.from("89504e470d0a1a0a", "hex");
}

/** PNG carrying a tEXt chunk — the metadata the gate must reject. */
function pngWithTextChunk() {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(4);
  return Buffer.concat([
    pngSignature(),
    length,
    Buffer.from("tEXt"),
    Buffer.from("k\0v\0"),
    Buffer.alloc(4), // CRC is not validated, only the chunk type
  ]);
}

/** The `  - …` lines of a failed run. */
function failures(result) {
  return result.stderr
    .split("\n")
    .filter((line) => line.startsWith("  - "))
    .map((line) => line.slice(4));
}

describe("verify-site", () => {
  it("passes a build with valid canonicals, links, and image metadata", () => {
    const result = runScript(
      "scripts/verify-site.mjs",
      build(
        { body: '<a href="/about/">About</a><img src="/assets/images/photo.png" alt="">' },
        {},
        { "dist/assets/images/photo.png": pngSignature() },
      ),
    );

    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("SITE VERIFICATION PASSED: 5 HTML routes");
  });

  it("rejects a link to a route that was not built", () => {
    const result = runScript(
      "scripts/verify-site.mjs",
      build({ body: '<a href="/missing/">x</a>' }),
    );

    expect(result.status).toBe(1);
    expect(failures(result)).toEqual(['/: broken internal route href="/missing/"']);
  });

  it("rejects a javascript: URL", () => {
    const result = runScript(
      "scripts/verify-site.mjs",
      build({ body: '<a href="javascript:alert(1)">x</a>' }),
    );

    expect(result.status).toBe(1);
    expect(failures(result)).toEqual(['/: unsafe script URL in href="javascript:alert(1)"']);
  });

  it("rejects a target=_blank link without noopener noreferrer", () => {
    const result = runScript(
      "scripts/verify-site.mjs",
      build({
        body: '<a href="https://example.com/" target="_blank" rel="noopener">x</a>',
      }),
    );

    expect(result.status).toBe(1);
    expect(failures(result)[0]).toContain(
      'external target="_blank" link missing noopener noreferrer',
    );
  });

  it("rejects a route without a canonical URL", () => {
    const result = runScript(
      "scripts/verify-site.mjs",
      build(
        {},
        {},
        {
          "dist/about/index.html":
            '<!doctype html><html lang="en"><head>' +
            '<meta name="referrer" content="strict-origin-when-cross-origin">' +
            "</head><body></body></html>",
        },
      ),
    );

    expect(result.status).toBe(1);
    expect(failures(result)).toEqual(["/about/: invalid or missing canonical URL (none)"]);
  });

  it("rejects a registered Billet URL that is no longer built", () => {
    const files = build();
    delete files["dist/billet/support/index.html"];
    const result = runScript("scripts/verify-site.mjs", files);

    expect(result.status).toBe(1);
    expect(failures(result)).toContain(
      "Registered Billet URL is missing from dist/: /billet/support/",
    );
  });

  it("rejects a broken fragment anchor", () => {
    const result = runScript(
      "scripts/verify-site.mjs",
      build({ body: '<a href="/about/#team">x</a>' }),
    );

    expect(result.status).toBe(1);
    expect(failures(result)).toEqual(['/: broken fragment anchor href="/about/#team"']);
  });

  it("rejects an image source that is not in dist/", () => {
    const result = runScript(
      "scripts/verify-site.mjs",
      build({ body: '<img src="/assets/images/gone.png" alt="">' }),
    );

    expect(result.status).toBe(1);
    expect(failures(result)).toEqual(['/: broken static asset src="/assets/images/gone.png"']);
  });

  it("rejects an external script source", () => {
    const result = runScript(
      "scripts/verify-site.mjs",
      build({ head: '<script src="https://cdn.example.com/x.js"></script>' }),
    );

    expect(result.status).toBe(1);
    expect(failures(result)[0]).toContain("external script src disallowed");
  });

  it("accepts a valid fragment anchor on another page", () => {
    const result = runScript(
      "scripts/verify-site.mjs",
      build({ body: '<a href="/about/#top">Team</a>' }, { body: '<h2 id="top">About</h2>' }),
    );

    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
  });

  it("rejects a registered Billet URL whose canonical is wrong", () => {
    const result = runScript(
      "scripts/verify-site.mjs",
      build(
        {},
        {},
        {
          "dist/billet/support/index.html": page({
            canonical: `${ORIGIN}/support/`,
            body: "<h1>Support</h1>",
          }),
        },
      ),
    );

    expect(result.status).toBe(1);
    expect(failures(result)).toContain(
      `Registered Billet URL /billet/support/: canonical is ${ORIGIN}/support/`,
    );
  });

  it("fails when generated HTML publishes the retired personal LinkedIn profile", () => {
    const result = runScript(
      "scripts/verify-site.mjs",
      build({
        body: '<script type="application/ld+json">{"sameAs":["https://www.linkedin.com/in/eric-janusson"]}</script>',
      }),
    );

    expect(result.status).toBe(1);
    expect(failures(result)).toContain("index.html: retired contact or profile detail published");
  });

  it("fails when a non-HTML metadata file publishes the retired URL", () => {
    const result = runScript(
      "scripts/verify-site.mjs",
      build(
        {},
        {},
        {
          "dist/sitemap-0.xml": `<urlset><url><loc>${ORIGIN}/</loc></url><url><loc>${ORIGIN}/about/</loc></url><!-- https://www.linkedin.com/in/eric-janusson --></urlset>`,
        },
      ),
    );

    expect(result.status).toBe(1);
    expect(failures(result)).toContain(
      "sitemap-0.xml: retired contact or profile detail published",
    );
  });

  it("accepts a linked résumé PDF that exists in dist/", () => {
    const result = runScript(
      "scripts/verify-site.mjs",
      build(
        {
          body: '<a href="/assets/files/eric-janusson-resume.pdf" download="eric-janusson-resume.pdf">Download résumé (PDF)</a>',
        },
        {},
        { "dist/assets/files/eric-janusson-resume.pdf": "%PDF-1.4\n" },
      ),
    );

    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
  });

  it("fails when a linked résumé PDF is missing from dist/", () => {
    const result = runScript(
      "scripts/verify-site.mjs",
      build({
        body: '<a href="/assets/files/eric-janusson-resume.pdf">Download résumé (PDF)</a>',
      }),
    );

    expect(result.status).toBe(1);
    expect(failures(result)).toContain(
      '/: broken static asset href="/assets/files/eric-janusson-resume.pdf"',
    );
  });

  it("stays valid when the résumé falls back to a pre-addressed email request", () => {
    const result = runScript(
      "scripts/verify-site.mjs",
      build({
        body: '<a href="mailto:eric@carbontwelve.ca?subject=R%C3%A9sum%C3%A9%20request">Request a résumé</a>',
      }),
    );

    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
  });

  it("fails when a card nests an anchor inside another anchor", () => {
    const result = runScript(
      "scripts/verify-site.mjs",
      build({
        body: '<a class="card" href="/"><span><a href="mailto:eric@carbontwelve.ca">eric@carbontwelve.ca</a></span></a>',
      }),
    );

    expect(result.status).toBe(1);
    expect(failures(result)).toContain("/: nested <a> elements break card layout");
  });

  it("rejects the retired professional email address", () => {
    const result = runScript(
      "scripts/verify-site.mjs",
      build({ body: '<a href="mailto:eric@ericjanusson.ca">Email</a>' }),
    );

    expect(result.status).toBe(1);
    expect(failures(result)).toContain("index.html: retired contact or profile detail published");
  });

  it("rejects image metadata in public/assets/images", () => {
    const result = runScript(
      "scripts/verify-site.mjs",
      build({}, {}, { "public/assets/images/photo.png": pngWithTextChunk() }),
    );

    expect(result.status).toBe(1);
    expect(failures(result)).toEqual([
      "public/assets/images/photo.png: contains PNG tEXt metadata chunk",
    ]);
  });

  it("rejects a sitemap entry that leaves the apex origin", () => {
    const result = runScript(
      "scripts/verify-site.mjs",
      build(
        {},
        {},
        {
          "dist/sitemap-0.xml": `<urlset><url><loc>https://example.com/</loc></url></urlset>`,
        },
      ),
    );

    expect(result.status).toBe(1);
    expect(failures(result)).toEqual(["Sitemap entry uses non-apex origin: https://example.com/"]);
  });
});
