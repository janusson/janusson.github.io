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
});
