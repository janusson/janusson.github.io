import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  PUBLICATION_THEMES,
  PUBLICATION_THEME_KEYS,
  publicationKind,
  splitCitation,
} from "../publications";

/**
 * Publication frontmatter is copied from the DOI record, never paraphrased
 * (see the publications collection note in `src/content.config.ts`).
 *
 * `astro check` validates the schema but cannot see the record, so titles that
 * drifted from the source citation pass every other check. The entries below
 * were paraphrased once; pin them to the record so it cannot happen silently
 * again.
 */

const publicationsDir = fileURLToPath(new URL("../../content/publications/", import.meta.url));

function frontmatter(name: string): string {
  const text = readFileSync(join(publicationsDir, name), "utf8");
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!match) throw new Error(`no frontmatter found in ${name}`);
  return match[1];
}

function field(source: string, key: string): string | undefined {
  const match = new RegExp(`^${key}:\\s*(.+)$`, "m").exec(source);
  return match?.[1].trim().replace(/^["']|["']$/g, "");
}

describe("publication record copy", () => {
  it("keeps the ChemRxiv psilocybin title verbatim", () => {
    const entry = frontmatter("2021-psilocybin-rp-hplc.mdx");

    // https://doi.org/10.26434/chemrxiv-2021-70mm1
    expect(field(entry, "url")).toBe("https://doi.org/10.26434/chemrxiv-2021-70mm1");
    expect(field(entry, "title")).toBe(
      "Rapid quantification of Psilocybin with reversed-phase HPLC and single-wavelength detection",
    );
  });

  it("assigns every publication to a rendered theme and keeps keys in sync", () => {
    expect(PUBLICATION_THEME_KEYS).toEqual(PUBLICATION_THEMES.map((t) => t.key));

    const files = readdirSync(publicationsDir).filter((f) => /\.mdx?$/.test(f));
    expect(files.length).toBeGreaterThan(0);

    for (const file of files) {
      const theme = field(frontmatter(file), "theme");
      expect(PUBLICATION_THEME_KEYS, file).toContain(theme);
    }
  });
});

describe("publication display helpers", () => {
  it("labels preprints and the dissertation separately from journal articles", () => {
    expect(publicationKind("Chem. Commun.")).toBe("Journal article");
    expect(publicationKind("ChemRxiv (preprint)")).toBe("Preprint");
    expect(publicationKind("PhD Dissertation")).toBe("Dissertation");
  });

  it("splits citations without losing text", () => {
    const files = readdirSync(publicationsDir).filter((f) => /\.mdx?$/.test(f));
    for (const file of files) {
      const citation = field(frontmatter(file), "citation") ?? "";
      const { journal = "", rest } = splitCitation(citation);
      expect(journal + rest, file).toBe(citation);
    }
    expect(splitCitation("Chemical Communications 53(5), 854–856")).toEqual({
      journal: "Chemical Communications",
      rest: " 53(5), 854–856",
    });
    expect(splitCitation("ChemRxiv (preprint)")).toEqual({ rest: "ChemRxiv (preprint)" });
  });
});
