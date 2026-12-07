import type { IconName } from "./icons";

/**
 * Shared content for the portfolio: featured projects, case studies,
 * "What I Work On" domains, and primary contact links.
 *
 * Single source of truth for portfolio content — project entries,
 * "What I Work On" domains, and contact links — so copy and links stay
 * consistent site-wide.
 */

export interface ProjectLink {
  label: string;
  href: string;
  external?: boolean;
}

export type ProjectVisibility = "public" | "proprietary";

export interface Project {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  /** Distinguish open-source repositories from private/proprietary systems. */
  visibility: ProjectVisibility;
  /** Honest lifecycle state, e.g. maintained open source or private and in development. */
  status: string;
  /** Who the tool serves and what goes in and out. Omitted for private tools. */
  workflow?: {
    audience: string;
    input: string;
    output: string;
    connection: string;
  };
  /** Mini case study — "Systems Deployed" */
  problem: string;
  approach: string;
  /** Known scope limits, stated so a card never implies more than the tool does. */
  limits: string;
  tech: string[];
  /** Compact inline metadata chips (Stack / Domain / License) */
  meta: { label: string; value: string }[];
  links: ProjectLink[];
  featured: boolean;
  /** Section of the public project catalogue. */
  category?: "mass-spectrometry" | "other";
  /**
   * The single most convincing result, rendered in the card's display slot.
   * Never a language, framework, or licence — those belong in `meta`.
   */
  metric: { value: string; label: string };
}

export const projects: Project[] = [
  {
    slug: "massflow",
    name: "MassFlow",
    visibility: "public",
    status: "Open source · MIT",
    workflow: {
      audience: "Analytical scientists running local MS/MS library searches.",
      input: "MS/MS in mzML, mzXML, or MGF and reference spectra in MSP or SQLite.",
      output: "Ranked candidate annotations in CSV, with a provenance file for each input.",
      connection:
        "Extends the reproducible spectral-processing approach used in untargeted MS/MS profiling.",
    },
    tagline: "Local MS/MS library search and candidate annotation.",
    description:
      "MassFlow searches MS/MS spectra in mzML, mzXML, or MGF files against local MSP or SQLite libraries. It ranks candidate annotations by spectral similarity, exports CSV results, and writes a provenance file for each input.",
    problem:
      "A spectral match is hard to audit when the library, scoring parameters, and processing record are not kept with the result.",
    approach:
      "Use configuration files, similarity scoring, and reusable SQLite libraries to make local searches and their provenance easier to inspect.",
    limits:
      "Library matches are candidates that need further evidence, and results depend on the reference library used.",
    metric: { value: "Provenance", label: "per-file sidecar for every run" },
    tech: ["Python", "matchms", "pyteomics", "MS/MS"],
    meta: [
      { label: "Stack", value: "Python · matchms · pyteomics" },
      { label: "Domain", value: "MS/MS Annotation" },
      { label: "License", value: "MIT" },
    ],
    links: [
      { label: "Documentation", href: "https://ericjanusson.ca/MassFlow/", external: true },
      { label: "GitHub", href: "https://github.com/janusson/MassFlow", external: true },
    ],
    featured: true,
  },
  {
    slug: "msmcp",
    name: "MSMCP",
    visibility: "public",
    status: "Open source · MIT",
    workflow: {
      audience: "Scientists and developers working with MCP-compatible clients.",
      input:
        "Supported mass spectrometry files and tool inputs such as spectra, exact masses, and formulas.",
      output:
        "Calculation results, spectral comparisons, and ranked library matches with provenance.",
      connection:
        "Makes mass spectrometry calculations and their provenance available to compatible clients.",
    },
    tagline: "Mass spectrometry data tools for MCP-compatible clients.",
    description:
      "MSMCP gives Model Context Protocol clients tools for exact-mass, adduct, isotope, and quality checks, spectrum comparison, and similarity-ranked library search. It runs locally and passes server-side data references, so peak arrays stay out of model context.",
    problem:
      "AI clients cannot hold large peak arrays in context, and ad-hoc access to mass spectrometry computations is hard to audit.",
    approach:
      "Expose local computations through MCP tools over stdio using server-side data references and per-result provenance.",
    limits:
      "The core install reads mzML and MGF. Imaging support for imzML is optional, and native vendor files require conversion.",
    metric: { value: "Local", label: "computation with per-result provenance" },
    tech: ["Python", "MCP", "AI Integration", "MS Data Access"],
    meta: [
      { label: "Stack", value: "Python · MCP" },
      { label: "Domain", value: "AI × Mass Spectrometry" },
      { label: "License", value: "MIT" },
    ],
    links: [
      { label: "Documentation", href: "https://msmcp.dev/", external: true },
      { label: "GitHub", href: "https://github.com/janusson/MSMCP", external: true },
    ],
    featured: true,
  },
  {
    slug: "masspilot",
    name: "MassPilot",
    visibility: "proprietary",
    status: "Private · In development",
    tagline: "A local-first mass spectrometry workstation for macOS.",
    description:
      "I’m developing a local-first analytical chemistry workstation for macOS to make mass spectrometry data easier to access, interpret, and use.",
    problem:
      "Mass spectrometry data can be difficult to get into a form that is easy to inspect and interpret.",
    approach:
      "Bring access to mass spectrometry data and its interpretation together in a local macOS workstation.",
    limits: "Private and in development.",
    metric: { value: "macOS", label: "local-first analytical chemistry workstation" },
    tech: ["macOS", "Mass spectrometry"],
    meta: [
      { label: "Domain", value: "Analytical Chemistry" },
      { label: "License", value: "Proprietary" },
    ],
    links: [],
    featured: true,
  },
  {
    slug: "pysharpe",
    category: "other",
    name: "PySharpe",
    visibility: "public",
    status: "Open source · MIT",
    workflow: {
      audience:
        "Individual investors comparing portfolio strategies under Canadian account assumptions.",
      input: "Historical market data and portfolio, contribution, and account assumptions.",
      output: "Backtests, dashboards, and CSV exports.",
      connection:
        "An exploratory project applying reproducible Python workflows to quantitative finance.",
    },
    tagline: "Compare portfolio strategies under Canadian account and tax assumptions.",
    description:
      "PySharpe is a Python command-line tool and Streamlit app for portfolio optimization, backtesting, and dollar-cost averaging. You can model Canadian account types, withholding taxes, and currency conversion costs, then inspect the results or export them to CSV.",
    problem:
      "Comparing portfolio strategies across notebooks makes assumptions and results hard to reproduce.",
    approach:
      "Bring optimization, historical backtesting, and DCA simulation into a reproducible Python workflow.",
    limits:
      "Backtests depend on historical data and the stated Canadian tax and account assumptions.",
    metric: { value: "Backtests", label: "strategy comparison" },
    tech: ["Python", "Optimization", "Backtesting", "Streamlit"],
    meta: [
      { label: "Stack", value: "Python · Streamlit" },
      { label: "Domain", value: "Quantitative Finance" },
      { label: "License", value: "MIT" },
    ],
    links: [{ label: "GitHub", href: "https://github.com/janusson/PySharpe", external: true }],
    featured: false,
  },
];

export const featuredProjects = projects.filter((project) => project.featured);

export interface Domain {
  icon: IconName;
  title: string;
  blurb: string;
}

/** "What I Work On" — compact domains. */
export const domains: Domain[] = [
  {
    icon: "flask",
    title: "Mass Spectrometry & Separations",
    blurb:
      "My hands-on experience includes LC-MS/MS, GC-MS, ICP-MS, and travelling-wave ion mobility (TWIMS). I have also worked with quadrupole, QqQ, QTOF, ion trap, and magnetic sector instruments, and an Orbitrap for protein-standard and peptide work.",
  },
  {
    icon: "diagram-project",
    title: "Spectral Search & Annotation",
    blurb: "Spectral similarity, local libraries, and candidate annotation for MS/MS data.",
  },
  {
    icon: "gears",
    title: "Data Pipelines & Automation",
    blurb:
      "Config-first, version-controlled pipelines for high-throughput annotation and automated databasing.",
  },
  {
    icon: "robot",
    title: "AI × MS Data",
    blurb:
      "MCP tools that connect compatible AI clients to mass spectrometry data and computations.",
  },
  {
    icon: "clipboard-check",
    title: "Reproducible & Regulated Science",
    blurb:
      "ISO/IEC 17025-aligned methods and tooling built to hold up in regulated laboratory environments.",
  },
  {
    icon: "chart-line",
    title: "Interactive Visualization",
    blurb: "Human-readable views of analytical data, from result plots to dashboards.",
  },
];

export interface ContactLink {
  label: string;
  value: string;
  href: string;
  icon: IconName;
}

/** Primary contact channels — kept deliberately short. */
export const contactLinks: ContactLink[] = [
  {
    label: "Email",
    value: "eric@ericjanusson.ca",
    href: "mailto:eric@ericjanusson.ca",
    icon: "envelope",
  },
  {
    label: "GitHub",
    value: "github.com/janusson",
    href: "https://github.com/janusson",
    icon: "github",
  },

  {
    label: "ORCID",
    value: "0000-0002-3207-7067",
    href: "https://orcid.org/0000-0002-3207-7067",
    icon: "orcid",
  },
];
