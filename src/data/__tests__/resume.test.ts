import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  hasResume,
  RESUME_DOWNLOAD_NAME,
  RESUME_HREF,
  RESUME_REQUEST_HREF,
  resumeLink,
} from "../resume";

describe("résumé link", () => {
  it("points at the approved public PDF path", () => {
    expect(RESUME_HREF).toBe("/assets/files/eric-janusson-resume.pdf");
    expect(existsSync(resolve("public", RESUME_HREF.slice(1)))).toBe(hasResume);
  });

  it("offers a descriptive download when the approved PDF exists", () => {
    expect(resumeLink(true)).toEqual({
      href: RESUME_HREF,
      label: "Download résumé (PDF)",
      download: RESUME_DOWNLOAD_NAME,
    });
  });

  it("falls back to a pre-addressed email request, never a file link, when absent", () => {
    const link = resumeLink(false);

    expect(link.href).toBe(RESUME_REQUEST_HREF);
    expect(link.href).toMatch(/^mailto:eric@ericjanusson\.ca\?subject=/);
    expect(link.download).toBeUndefined();
  });
});
