import { describe, expect, it } from "vitest";
import { runScript } from "./run-script.mjs";

/**
 * `audit-facts.mjs` guards the site's factual claims: career windows and job
 * titles, publication years, and instrument claims. It is the only thing
 * standing between a plausible edit and a public contradiction, so its
 * detection rules need to be pinned. Each fixture is a tiny site plus one
 * deliberate inconsistency.
 */
const EN_DASH = "\u2013";

const ABOUT_PAGE = `---
title: About
---

## Laboratory work

- **Lead Chemist | Delic Labs (2021 ${EN_DASH} 2022)**

  Method development and validation.

- **PhD Researcher | University of Victoria (2012 ${EN_DASH} 2017)**

  Reaction monitoring by mass spectrometry.
`;

const EMPTY_REGISTER = { instruments: [], forbidden: [] };

function audit(files = {}, register = EMPTY_REGISTER) {
  const result = runScript(
    "audit-facts.mjs",
    {
      "claim-register.json": typeof register === "string" ? register : JSON.stringify(register),
      "src/pages/about.mdx": ABOUT_PAGE,
      ...files,
    },
    ["--json"],
  );

  return { result, report: JSON.parse(result.stdout) };
}

describe("audit-facts", () => {
  it("reports no discrepancies for a site that agrees with the About record", () => {
    const { result, report } = audit();

    expect(report.discrepancies).toEqual([]);
    expect(report.variances).toEqual([]);
    expect(report.employmentRecords).toBe(2);
    expect(result.status).toBe(0);
  });

  it("flags an employment window that contradicts the About record", () => {
    const { result, report } = audit({
      "src/pages/summary.mdx": `- **Lead Chemist | Delic Labs (2021 ${EN_DASH} 2023):**\n`,
    });

    expect(result.status).toBe(1);
    expect(report.discrepancies).toHaveLength(1);
    expect(report.discrepancies[0].title).toBe("employment window \u2014 Delic Labs");
  });

  it("treats a more specific title as a variance, not a discrepancy", () => {
    const { result, report } = audit({
      "src/pages/summary.mdx": `- **Senior Lead Chemist | Delic Labs (2021 ${EN_DASH} 2022):**\n`,
    });

    expect(report.discrepancies).toEqual([]);
    expect(report.variances).toHaveLength(1);
    expect(report.variances[0].title).toBe("job title \u2014 Delic Labs");
    expect(result.status).toBe(0);
  });

  it("flags a publication whose URL implies a different year", () => {
    const { report } = audit({
      "src/content/publications/2019-example.mdx": [
        "---",
        'title: "An example paper"',
        "theme: applied",
        'journal: "J. Test"',
        "year: 2020",
        'url: "https://pubs.rsc.org/en/content/articlelanding/2019/cc/c9cc02361e"',
        'description: "Summary."',
        "---",
      ].join("\n"),
    });

    expect(report.discrepancies).toEqual([]);
    expect(report.variances).toHaveLength(1);
    expect(report.variances[0].title).toContain("publication URL year vs frontmatter year");
  });

  it("flags a platform that is not in the career record", () => {
    const { result, report } = audit(
      { "src/pages/projects.mdx": "I have not run MALDI experiments.\n" },
      { instruments: [], forbidden: ["MALDI"] },
    );

    expect(result.status).toBe(1);
    expect(report.discrepancies).toHaveLength(1);
    expect(report.discrepancies[0].title).toBe("instrument with no evidence \u2014 MALDI");
  });

  it("enforces the qualifier registered for a platform", () => {
    const register = {
      instruments: [{ name: "Orbitrap", scope: "hands-on", requiresQualifier: ["worked with"] }],
      forbidden: [],
    };

    const unqualified = audit(
      { "src/pages/tools.mdx": "Hands-on Orbitrap experience.\n" },
      register,
    );
    const qualified = audit(
      { "src/pages/tools.mdx": "I have worked with the Orbitrap.\n" },
      register,
    );

    expect(unqualified.result.status).toBe(1);
    expect(unqualified.report.discrepancies[0].title).toBe(
      "unqualified instrument claim \u2014 Orbitrap",
    );
    expect(qualified.report.discrepancies).toEqual([]);
    expect(qualified.report.instrumentChecks).toBe(1);
  });

  it("fails when the canonical career record is missing instead of skipping the cross-checks", () => {
    const { result, report } = audit({
      "src/pages/about.mdx": "# Experience\n\nNo career entries are recorded here.\n",
    });

    expect(result.status).toBe(1);
    expect(report.discrepancies[0].title).toBe("no canonical employment source found");
  });

  it("reports an unreadable register instead of silently skipping the check", () => {
    const { result, report } = audit({}, "{ not json");

    expect(result.status).toBe(1);
    expect(report.discrepancies[0].title).toBe("instrument register unreadable");
  });
});
