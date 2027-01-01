import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("permanent Billet addresses", () => {
  it.each(["", "privacy/", "support/"])("/billet/%s points to Carbon Twelve", (path) => {
    const html = readFileSync(`public/billet/${path}index.html`, "utf8");
    expect(html).toContain(`href="https://carbontwelve.ca/billet/${path}"`);
    expect(html).toMatch(/<meta\s+name="description"/);
    expect(html).not.toMatch(/http-equiv="refresh"/i);
    // App Review expects the policy and support addresses to offer direct contact.
    if (path) expect(html).toContain('href="mailto:support@carbontwelve.ca"');
  });

  // Apple guideline 5.1.1(i): the policy itself must cover these, not just link to them.
  it("states the full privacy policy on the page", () => {
    const html = readFileSync("public/billet/privacy/index.html", "utf8");
    for (const heading of ["Notes and preferences", "Retention and deletion", "Changes"]) {
      expect(html).toContain(`<h2>${heading}</h2>`);
    }
    expect(html).toMatch(/Last updated\s+\w+ \d+, \d{4}/);
    expect(html).toContain("December 30, 2026");
    expect(html).toContain("unreleased Mac App Store build");
    expect(html).toContain(
      "does not provide app access or indicate that Apple has approved or released",
    );
  });
});
