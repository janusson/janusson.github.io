import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import FeaturedProjectCard from "../FeaturedProjectCard.astro";
import { projects, type Project } from "../../data/projects";

const syntheticProprietaryProject: Project = {
  slug: "synthetic-proprietary-tool",
  name: "Synthetic Proprietary Tool",
  tagline: "Synthetic fixture for confidentiality assertions.",
  description: "Synthetic fixture description without private project details.",
  visibility: "proprietary",
  status: "Proprietary · In development",
  problem: "Synthetic fixture problem.",
  approach: "Synthetic fixture approach.",
  limits: "Synthetic fixture limit.",
  verification: "Synthetic fixture verification.",
  tech: ["Python"],
  meta: [
    { label: "Domain", value: "Synthetic fixture" },
    { label: "License", value: "Proprietary" },
  ],
  links: [],
  featured: false,
};

describe("FeaturedProjectCard", () => {
  it("renders public projects with anchor id, Open Source badge, and secure external links", async () => {
    const publicProject = projects.find((p) => p.visibility === "public");
    expect(publicProject).toBeDefined();

    const container = await AstroContainer.create();
    const html = await container.renderToString(FeaturedProjectCard, {
      props: { project: publicProject! },
    });
    const doc = new JSDOM(html).window.document;
    const article = doc.querySelector("article");

    expect(article?.getAttribute("id")).toBe(publicProject!.slug);
    expect(doc.querySelector(".visibility-badge")?.textContent?.trim()).toBe("Open Source");
    expect(doc.querySelector(".featured-private-note")).toBeNull();
    expect(doc.querySelectorAll(".featured-facts dt")).toHaveLength(3);
    expect(doc.querySelector(".featured-facts")?.textContent).toContain(publicProject!.status);
    expect(doc.querySelector(".featured-facts")?.textContent).toContain(publicProject!.limits);

    for (const anchor of doc.querySelectorAll("a[target='_blank']")) {
      expect(anchor.getAttribute("rel")).toBe("noopener noreferrer");
    }
  });

  it("renders proprietary projects without outbound links or internal details", async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(FeaturedProjectCard, {
      props: { project: syntheticProprietaryProject },
    });
    const doc = new JSDOM(html).window.document;
    const article = doc.querySelector("article");

    expect(article?.getAttribute("id")).toBe(syntheticProprietaryProject.slug);
    expect(
      doc.querySelector(".visibility-badge")?.classList.contains("visibility-badge--proprietary"),
    ).toBe(true);
    expect(doc.querySelector(".visibility-badge")?.textContent?.trim()).toBe(
      "Private · Proprietary",
    );
    expect(doc.querySelectorAll("a")).toHaveLength(0);
    expect(doc.querySelectorAll("[href], [src]")).toHaveLength(0);
    expect(doc.querySelector(".featured-links")).toBeNull();
    expect(doc.querySelector(".featured-private-note")?.textContent).toContain(
      "Private repository",
    );
  });
});
