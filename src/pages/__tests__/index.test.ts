import { readFileSync } from "node:fs";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { JSDOM } from "jsdom";
import { describe, expect, it, vi } from "vitest";
import Home from "../index.astro";

// The content store is only populated by `astro build`, so read the real frontmatter instead.
vi.mock("astro:content", () => {
  const files = import.meta.glob<{ frontmatter: Record<string, unknown> }>(
    "../../content/publications/*.mdx",
    { eager: true },
  );
  return {
    getCollection: async () =>
      Object.values(files).map(({ frontmatter }) => ({ data: frontmatter })),
  };
});

async function renderHome() {
  const container = await AstroContainer.create();
  const html = await container.renderToString(Home, {
    request: new Request("https://ericjanusson.ca/"),
  });
  return { html, doc: new JSDOM(html).window.document };
}

describe("homepage editorial structure", () => {
  it("leads with the requested identity and title without the retired recruitment copy", async () => {
    const { html, doc } = await renderHome();
    const text = doc.body.textContent ?? "";

    expect(doc.querySelector(".hero .metadata")?.textContent?.trim()).toBe(
      "British Columbia, Canada",
    );
    expect(doc.querySelector(".hero h1")?.textContent?.trim()).toBe("Dr. Eric Janusson");
    expect(doc.querySelector(".hero-role")?.textContent?.trim()).toBe(
      "Analytical Chemist | Mass Spectrometrist | Scientific Software Developer",
    );
    expect(doc.querySelector(".hero-intro")?.textContent).toContain("mass spectrometry");
    expect(doc.querySelector(".hero img")?.getAttribute("src")).toBe(
      "/assets/images/eric-janusson.jpg",
    );
    expect(text).not.toContain("I develop and validate analytical methods");
    expect(text).not.toContain("Areas of practice");
    expect(text).not.toContain("Discuss an opportunity");
    expect(text).not.toContain("Discuss a role or collaboration");
    expect(doc.querySelector(".hero .btn")).toBeNull();
    expect(html).not.toContain('class="hero-actions"');
  });

  it("links selected research to the publications and original papers", async () => {
    const { doc } = await renderHome();
    const research = doc.querySelector("#research");

    expect(research?.querySelector('a[href="/publications/"]')).not.toBeNull();
    expect(research?.textContent).toContain(
      "Real-time analysis of Pd2(dba)3 activation by phosphine ligands",
    );
    expect(research?.textContent).toContain(
      "Synthesis of polyoxometalate clusters using carbohydrates as reducing agents",
    );
    expect(research?.querySelector('a[href="https://doi.org/10.1039/c6cc08824d"]')).not.toBeNull();
    expect(research?.querySelector('a[href="https://doi.org/10.1039/c9cc02361e"]')).not.toBeNull();
    expect(research?.textContent).toContain("University of Victoria");
    expect(research?.textContent).toContain("University of Glasgow");
  });

  it("lists public software directly and preserves the MassFlow tutorial figure", async () => {
    const { doc } = await renderHome();
    const software = doc.querySelector("#work");

    expect(software?.textContent).toContain("MSMCP");
    expect(software?.textContent).toContain("MassFlow");
    expect(software?.textContent).toContain("ChromaMCP");
    expect(software?.textContent).toContain(
      "Open-source Python MCP server connecting AI assistants to reproducible mass spectrometry workflows.",
    );
    expect(software?.textContent).toContain(
      "Local MS/MS spectral library searching and candidate annotation.",
    );
    expect(software?.querySelector(".project-row dl")).toBeNull();
    expect(software?.querySelector('a[href="https://github.com/janusson/MSMCP"]')).not.toBeNull();
    expect(software?.querySelector('a[href="https://pypi.org/project/msmcp/"]')).not.toBeNull();
    expect(
      software?.querySelector('a[href="https://msmcp.dev/workflows/#worked-example"]'),
    ).not.toBeNull();
    expect(
      software?.querySelector('a[href="https://github.com/janusson/ChromaMCP"]'),
    ).not.toBeNull();
    expect(software?.textContent).toContain("MassFlow tutorial spectra");
    expect(software?.querySelector("figure img")).not.toBeNull();
  });

  it("preserves inbound anchors and links the concise chronology to role anchors", async () => {
    const { doc } = await renderHome();

    for (const id of [
      "capabilities",
      "measurement",
      "outcomes-heading",
      "evidence-title",
      "research",
      "work",
      "ai",
      "experience",
      "contact",
    ]) {
      expect(doc.getElementById(id), `#${id}`).not.toBeNull();
    }
    expect(doc.querySelector('a[href="/about/#regulated-laboratory"]')).not.toBeNull();
    expect(doc.querySelector('a[href="/about/#delic-labs"]')).not.toBeNull();
    expect(doc.querySelector('a[href="/about/#university-of-glasgow"]')).not.toBeNull();
    expect(doc.querySelector('a[href="/about/#university-of-victoria"]')).not.toBeNull();
  });

  it("contains the text that the weekly production probe looks for", async () => {
    const workflow = readFileSync(".github/workflows/weekly-maintenance.yml", "utf8");
    const expected = [...workflow.matchAll(/--fixed-strings "([^"]+)" "\$body"/g)].map((m) => m[1]);
    expect(expected).toHaveLength(2);

    const { html } = await renderHome();
    for (const text of expected) expect(html.toLowerCase()).toContain(text.toLowerCase());
  });
});
