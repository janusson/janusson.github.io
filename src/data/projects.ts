import type { IconName } from "./icons";

/**
 * Shared content for the site: project records, domains, and primary contact
 * links. Project copy and links stay consistent across the homepage and
 * Software page.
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
}

export const projects: Project[] = [
  {
    slug: "msmcp",
    name: "MSMCP",
    visibility: "public",
    status: "Flagship project · Released on PyPI · MIT",
    workflow: {
      audience: "Scientists and developers working with MCP-compatible AI assistants.",
      input:
        "Supported mass spectrometry files and tool inputs such as spectra, exact masses, and formulas.",
      output:
        "Calculation results, spectral comparisons, and ranked library matches with provenance.",
      connection:
        "Makes mass spectrometry calculations and their provenance available to compatible clients.",
    },
    tagline:
      "Open-source Python MCP server connecting AI assistants to reproducible mass spectrometry workflows.",
    description:
      "I created MSMCP, an open-source Python server that connects MCP-compatible AI assistants to reproducible mass spectrometry calculations, spectral library searches, and quality control workflows. It runs locally and passes server-side data references between tools, so peak arrays stay out of model context. A worked example uses synthetic data to demonstrate a library search end to end.",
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
      {
        label: "Worked example",
        href: "https://msmcp.dev/workflows/#worked-example",
        external: true,
      },
      { label: "Source code", href: "https://github.com/janusson/MSMCP", external: true },
      { label: "Documentation", href: "https://msmcp.dev/", external: true },
      { label: "PyPI package", href: "https://pypi.org/project/msmcp/", external: true },
      {
        label: "Offline workflows",
        href: "https://github.com/janusson/MSMCP/tree/4695f3de63d358ccd3645b9df644ca4f4e0a792d/examples",
        external: true,
      },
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
    tagline: "Local MS/MS spectral library searching and candidate annotation.",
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
      { label: "Source code", href: "https://github.com/janusson/MassFlow", external: true },
      { label: "Documentation", href: "https://ericjanusson.ca/MassFlow/", external: true },
      {
        label: "Quickstart",
        href: "https://github.com/janusson/MassFlow/blob/main/docs/getting-started/quickstart.md",
        external: true,
      },
      {
        label: "Tutorial data",
        href: "https://github.com/janusson/MassFlow/tree/a47feb7/tutorial",
        external: true,
      },
    ],
    featured: true,
  },
  {
    slug: "chromamcp",
    name: "ChromaMCP",
    visibility: "public",
    status: "Unreleased implementation · MIT",
    workflow: {
      audience:
        "Laboratories and developers using MCP-compatible clients for chromatographic review.",
      input:
        "mzML TIC, XIC or BPC channels, laboratory-supplied criteria, and explicit injection or QC sequences.",
      output:
        "Chromatographic metrics, suitability assessments, sequence verdicts and longitudinal QC results with provenance.",
      connection:
        "Connects chromatographic data and evaluation criteria to MCP-compatible clients.",
    },
    tagline: "Local MCP server for mzML chromatograms and chromatographic QC.",
    description:
      "ChromaMCP is an unreleased local MCP server for chromatographic data. It reads inline TIC, XIC and BPC channels from mzML, calculates peak geometry and suitability metrics from laboratory-supplied criteria, evaluates specified injection sequences, and computes bounded longitudinal QC records with provenance.",
    problem:
      "Chromatographic review depends on defined peak metrics, acceptance criteria, injection windows and historical limits that stay tied to the source data.",
    approach:
      "The server reads mzML channels, calculates documented peak and suitability metrics against supplied criteria, and evaluates specified injection sequences and longitudinal QC records over stdio. Criteria are supplied as strict YAML with no default acceptance limits; indexedmzML, vendor formats and unimplemented features are refused.",
    limits:
      "No package or tag has been published. IndexedmzML and vendor formats are refused. It is not instrument control or automated corrective-action software, and fitness for regulated decisions or established method performance is not claimed.",
    verification:
      "Repository tests use deterministic synthetic chromatograms with analytic expectations, independent numerical checks and an over-the-wire MCP workflow suite. Experimental qualification records are kept outside the repository.",
    tech: ["Python", "MCP", "mzML", "Chromatography"],
    meta: [
      { label: "Stack", value: "Python · MCP" },
      { label: "Domain", value: "Chromatography" },
      { label: "License", value: "MIT" },
    ],
    links: [
      {
        label: "Source and documentation",
        href: "https://github.com/janusson/ChromaMCP",
        external: true,
      },
    ],
    featured: true,
  },
  {
    slug: "masspilot",
    name: "MassPilot",
    visibility: "proprietary",
    status: "Proprietary · In development",
    tagline: "Review the chemical and spectral consistency of LC-HRMS annotations.",
    description:
      "MassPilot is an in-development tool for reviewing LC-HRMS compound annotations. Reviewers can inspect the chemical and spectral consistency behind a proposed assignment and record what needs a closer look.",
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
      { label: "Domain", value: "LC-HRMS Annotation Review" },
      { label: "License", value: "Proprietary" },
    ],
    links: [],
    featured: false,
  },
  // Carbon Twelve Software is the authoritative source for Billet; keep this entry a brief summary.
  {
    slug: "billet",
    name: "Billet",
    visibility: "proprietary",
    status: "Proprietary · In preparation for the Mac App Store",
    tagline: "A small notepad for the macOS menu bar.",
    description:
      "Billet keeps five notes a keystroke away and can condense a note or turn it into a prompt with Apple’s on-device model. It is a product of Carbon Twelve Software, my independent software studio, where the product, support and privacy pages are maintained.",
    problem: "Short working notes need to be quick to capture and easy to clear.",
    approach:
      "Notes are plain-text files on the Mac and archives are dated Markdown files. The writing tools use Apple’s on-device model, with no account or AI server.",
    verification:
      "Not yet publicly available. The product page records current features and requirements.",
    limits:
      "Requires macOS 26 or later. The on-device writing tools need a Mac that supports Apple Intelligence.",
    tech: ["macOS", "Foundation Models"],
    meta: [
      { label: "Domain", value: "macOS Productivity" },
      { label: "License", value: "Proprietary" },
    ],
    links: [
      { label: "Official product page", href: "https://carbontwelve.ca/billet/", external: true },
    ],
    featured: false,
  },
];

export const publicProjects = projects.filter((project) => project.visibility === "public");
export const proprietaryProjects = projects.filter(
  (project) => project.visibility === "proprietary",
);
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
    value: "eric@carbontwelve.ca",
    href: "mailto:eric@carbontwelve.ca",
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
