import { existsSync } from "node:fs";
import { join } from "node:path";

/**
 * Optional public résumé.
 *
 * The download link appears only when the approved PDF exists in public/ at
 * build time, so the site never renders a button that resolves to a 404.
 * To enable it: place the approved file at public/assets/files/eric-janusson-resume.pdf
 * and rebuild. scripts/verify-site.mjs then checks that the link resolves in dist/.
 */
export const RESUME_HREF = "/assets/files/eric-janusson-resume.pdf";
export const RESUME_DOWNLOAD_NAME = "eric-janusson-resume.pdf";
export const RESUME_REQUEST_HREF = "mailto:eric@ericjanusson.ca?subject=R%C3%A9sum%C3%A9%20request";

// Resolved from the project root, not import.meta.url: Astro bundles this module
// into dist/, so a relative URL would point at the bundle location and never match.
const RESUME_FILE = join(process.cwd(), "public", "assets", "files", "eric-janusson-resume.pdf");

export const hasResume = existsSync(RESUME_FILE);

export interface ResumeLink {
  href: string;
  label: string;
  /** Filename for the download attribute; undefined when the link is not a file. */
  download?: string;
}

/** The download link when an approved PDF exists; otherwise a pre-addressed email request. */
export function resumeLink(available: boolean = hasResume): ResumeLink {
  return available
    ? { href: RESUME_HREF, label: "Download résumé (PDF)", download: RESUME_DOWNLOAD_NAME }
    : { href: RESUME_REQUEST_HREF, label: "Request a résumé" };
}
