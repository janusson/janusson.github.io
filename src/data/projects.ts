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
  verification: string;
  tech: string[];
  /** Compact inline metadata chips (Stack / Domain / License) */
  meta: { label: string; value: string }[];
  links: ProjectLink[];
  featured: boolean;
  /** Section of the public project catalogue. */
  category?: "mass-spectrometry" | "other";
}

export const projects: Project[] = [
  {
    slug: "msmcp",
    name: "MSMCP",
    visibility: "public",
    status: "Released on PyPI · MIT",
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
      "Parse spectra locally and pass opaque handles between MCP tools over stdio. Deterministic Python functions compute on the source arrays. Clients receive results and provenance without sending whole peak lists through the model.",
    limits:
      "Core readers handle mzML and MGF. imzML requires the imaging extra and native vendor files require conversion. Library scores are uncalibrated similarity rankings.",
    verification:
      "A scripted MCP client exercises the same stdio transport as an AI client. The offline fixtures check precursor mass arithmetic, a duplicate-spectrum cosine match and the provenance reported with results.",
    tech: ["Python", "MCP", "AI Integration", "MS Data Access"],
    meta: [
      { label: "Stack", value: "Python · MCP" },
      { label: "Domain", value: "AI × Mass Spectrometry" },
      { label: "License", value: "MIT" },
    ],
    links: [
      { label: "Website", href: "https://msmcp.dev/", external: true },
      { label: "Source", href: "https://github.com/janusson/MSMCP", external: true },
    ],
    featured: true,
  },
  {
    slug: "massflow",
    name: "MassFlow",
    visibility: "public",
    status: "Exploratory alpha · MIT",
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
      "A YAML configuration sets processing and scoring parameters. Reusable SQLite libraries provide source-linked records, while CSV and a sidecar let readers inspect the rankings and the settings that produced them.",
    limits:
      "Scores rank candidates within the supplied library. Chemical identity needs independent support, and numerical confidence diagnostics are uncalibrated.",
    verification:
      "The synthetic CLI example exercises candidate retrieval and export. The CSV records scores and matched peaks, while the YAML sidecar records the run configuration and input lineage. Numerical tests independently check peak-matching behaviour.",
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
    slug: "masspilot",
    name: "MassPilot",
    visibility: "proprietary",
    status: "Proprietary · In development",
    tagline: "Review the evidence behind LC-HRMS annotations.",
    description:
      "I am developing MassPilot for scientists reviewing LC-HRMS compound annotations. It helps reviewers inspect the evidence for a proposed assignment and document what needs a closer look.",
    problem:
      "Annotation tables summarize proposed assignments. Reviewing them requires examining the chemical and spectral consistency behind each assignment.",
    approach:
      "Treat analytical consistency review as a separate step so scientists can inspect and document the basis for a proposed assignment.",
    verification:
      "The public description records the intended review workflow. Independent verification of the implementation requires access to the private software.",
    limits:
      "Private development project. Analytical consistency alone cannot establish compound identity.",
    tech: ["LC-HRMS", "QA Review"],
    meta: [
      { label: "Domain", value: "LC-HRMS Evidence Review" },
      { label: "License", value: "Proprietary" },
    ],
    links: [],
    featured: false,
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
      "Keep research and execution inputs explicit. The buy-only planner consumes saved target weights, latest prices and holdings. It allocates new cash across underweight positions and rounds down to whole shares.",
    limits:
      "The offline example checks an allocation rule with supplied weights and prices. It cannot establish optimality or future performance. Backtests depend on their data and account assumptions.",
    verification:
      "The offline example runs the CLI with fictional holdings, prices and target weights. A separate exact-fraction calculation checks the inputs, scores, whole-share orders and conservation of cash.",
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
