# Repository guide

Working notes for anyone — human or agent — changing this site. `README.md` documents the
structure and tooling; this file records the rules that fail silently when they are broken.

## Verification

Run `make verify` (lint, formatting, unit tests, fact audit, production build and a post-build
site audit) before pushing. `make responsive-check` additionally exercises the built site in
headless Chromium across the 320–1440 px breakpoints. CI runs the same `make check`,
`npm run build`, and `make verify-site` steps on pull requests.

## Deployment

`.github/workflows/astro.yml` publishes GitHub Pages from `refs/heads/main` only. That guard
covers manual `workflow_dispatch` runs too: dispatching the workflow on another branch builds and
verifies the site, then stops before the deploy job. The build job needs only `contents: read`;
the deploy job holds `pages: write` and `id-token: write`.

## Facts and claims

- `src/pages/about.mdx` is the canonical career record for the site. `audit-facts.mjs`
  cross-checks employment windows and titles, publication years, and instrument claims against
  it, so edit the Experience page first and then reconcile every other page.
- `claim-register.json` lists the instruments and platforms that may be named, plus the
  platforms that must never appear. A new platform is a claim about the owner: it needs evidence
  in their career record before it is registered here.
- Keep scope qualifiers with the instrument they qualify (for example the Orbitrap and ICP-MS
  wording on the Experience page). Quantitative outcomes on the site are approved figures; do
  not round, extrapolate, or invent additional ones.

## Billet

carbontwelve.ca is the authoritative source for Billet product, support and privacy text. The three
`/billet/` addresses here are permanent, because the app's settings and App Store Connect may use
them.

- The privacy page carries the full policy text, because Apple requires the policy itself at that
  address. When the Carbon Twelve policy changes, update this copy and its date at the same time. The one deliberate difference: here the
  website privacy notice is described as covering carbontwelve.ca only.
- The support page keeps direct contact details; instructions stay at Carbon Twelve.
- Do not copy other product text back here.

## Never publish

- Private career records and application material. They live outside this repository and must
  stay there; do not copy paths, quotations, or derived details into tracked files.
- An unapproved résumé. `src/data/resume.ts` links
  `public/assets/files/eric-janusson-resume.pdf` only when that exact file exists, so the
  download never 404s and an unreviewed draft cannot be published by accident.
- A personal telephone number, home address, or personal social profile. The public contact
  channels are the ones listed in `src/data/projects.ts`.

## Local agent artefacts

`.delta/`, `.worktrees/`, `.agents/`, `.impeccable/`, and `.zed/` are per-machine tooling
(Delta clones and worktrees, agent skills, editor tasks). They are ignored by Git and by
`.repomixignore`, so they never enter a repository export or a commit.
