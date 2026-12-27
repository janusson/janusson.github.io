export const PUBLICATION_THEMES = [
  {
    key: "fundamentals",
    title: "Mass Spectrometry Fundamentals",
    blurb: "Electrospray response, solvent effects, and ion-source geometry.",
  },
  {
    key: "reaction-monitoring",
    title: "Real-Time Reaction Monitoring",
    blurb: "Mass spectrometry studies of palladium catalyst activation and catalytic amination.",
  },
  {
    key: "inorganic-pom",
    title: "Inorganic / Polyoxometalate Chemistry",
    blurb: "Polyoxometalate synthesis, inorganic structures, and organometallic speciation.",
  },
  {
    key: "applied",
    title: "Applied Analytical Chemistry",
    blurb: "Methods for selective detection, quantitation, and sample preparation.",
  },
] as const;

export type PublicationTheme = (typeof PUBLICATION_THEMES)[number]["key"];

export const PUBLICATION_THEME_KEYS: [PublicationTheme, ...PublicationTheme[]] = [
  "fundamentals",
  "reaction-monitoring",
  "inorganic-pom",
  "applied",
];

export type PublicationKind = "Journal article" | "Preprint" | "Dissertation";

/** Label the publication type from the recorded venue, so preprints never read as journal articles. */
export function publicationKind(journal: string): PublicationKind {
  if (/preprint/i.test(journal)) return "Preprint";
  if (/dissertation/i.test(journal)) return "Dissertation";
  return "Journal article";
}

/** Split "Journal Name 53(5), 854–856" so only the journal name is italicized. */
export function splitCitation(citation: string): { journal?: string; rest: string } {
  const match = /^(\D+?)( \d.*)$/.exec(citation);
  return match ? { journal: match[1], rest: match[2] } : { rest: citation };
}
