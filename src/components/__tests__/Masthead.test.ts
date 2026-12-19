import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import Masthead from "../Masthead.astro";

const NAV_LINKS = [
  { label: "Experience", href: "/about/" },
  { label: "Publications", href: "/publications/" },
  { label: "Software", href: "/projects/" },
  { label: "Writing", href: "/posts/" },
  { label: "Contact", href: "/contact/" },
] as const;

async function renderMasthead(pathname = "/") {
  const container = await AstroContainer.create();
  const html = await container.renderToString(Masthead, {
    request: new Request(`https://ericjanusson.ca${pathname}`),
  });
  return new JSDOM(html).window.document;
}

function linkEntries(root: ParentNode): Array<{ label: string; href: string }> {
  return [...root.querySelectorAll("a[href]")].map((link) => ({
    label: link.textContent?.trim() ?? "",
    href: link.getAttribute("href") ?? "",
  }));
}

describe("Masthead", () => {
  it("renders the identity link and primary navigation in both desktop and mobile layouts", async () => {
    const doc = await renderMasthead();

    const identity = doc.querySelector(".identity a");
    expect(identity?.textContent?.trim()).toBe("Eric Janusson, PhD");
    expect(identity?.getAttribute("href")).toBe("/");

    const desktopNav = doc.querySelector(".desktop-nav");
    const mobileNav = doc.querySelector("#mobile-menu nav");
    expect(desktopNav?.getAttribute("aria-label")).toBe("Primary");
    expect(mobileNav?.getAttribute("aria-label")).toBe("Primary");
    expect(linkEntries(desktopNav!)).toEqual(NAV_LINKS);
    expect(linkEntries(mobileNav!)).toEqual(NAV_LINKS);
  });

  it.each(NAV_LINKS.map(({ label, href }) => [label, href] as const))(
    "marks only “%s” as the current page at %s",
    async (label, href) => {
      const doc = await renderMasthead(href);
      for (const nav of doc.querySelectorAll(".desktop-nav, #mobile-menu nav")) {
        const current = [...nav.querySelectorAll("a[aria-current='page']")].map((link) =>
          link.textContent?.trim(),
        );
        expect(current).toEqual([label]);
      }
      expect(doc.querySelector(".identity a")?.getAttribute("aria-current")).toBeNull();
    },
  );

  it("marks the identity link only on the home page and highlights no section on nested article routes", async () => {
    const home = await renderMasthead("/");
    expect(home.querySelector(".identity a")?.getAttribute("aria-current")).toBe("page");
    expect(home.querySelectorAll(".desktop-nav a[aria-current='page']")).toHaveLength(0);

    const article = await renderMasthead("/blog/2026-11-16-msmcp-architecture-and-provenance/");
    expect(article.querySelectorAll("a[aria-current='page']")).toHaveLength(0);
  });

  it("wires the mobile menu dialog, close button, and menu toggle attributes", async () => {
    const doc = await renderMasthead();
    const toggle = doc.querySelector("#menu-open");
    const dialog = doc.querySelector("#mobile-menu");
    const heading = doc.querySelector("#menu-title");
    const close = dialog?.querySelector("form[method='dialog'] button");

    expect(toggle?.getAttribute("type")).toBe("button");
    expect(toggle?.getAttribute("aria-haspopup")).toBe("dialog");
    expect(toggle?.getAttribute("aria-controls")).toBe("mobile-menu");
    expect(toggle?.getAttribute("aria-expanded")).toBe("false");
    expect(dialog?.tagName).toBe("DIALOG");
    expect(dialog?.getAttribute("aria-labelledby")).toBe("menu-title");
    expect(heading?.textContent?.trim()).toBe("Menu");
    expect(close?.textContent?.trim()).toBe("Close");
    expect(close?.hasAttribute("autofocus")).toBe(true);
  });
});
