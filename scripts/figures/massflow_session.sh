#!/bin/sh
# Record a real MassFlow terminal session for the Projects page.
#
# Usage: sh scripts/figures/massflow_session.sh <massflow-checkout> <massflow-venv>
#
# Runs the public MassFlow tutorial (synthetic demonstration spectra) with the
# installed CLI and writes the verbatim transcript to
# scripts/figures/massflow-session.txt. Structured JSON logs go to stderr and
# are not part of the transcript. Trailing whitespace and the final blank
# line are trimmed; nothing else is changed. The last command prints selected columns of
# MassFlow's own results CSV via show_hits.py (one row per query, because
# 0.1.0a1 writes each accepted hit twice). The site renders the transcript as
# text in src/components/MassflowEvidence.astro.
set -eu

MASSFLOW_ROOT=$(cd "$1" && pwd)
VENV=$(cd "$2" && pwd)
OUT="$(pwd)/scripts/figures/massflow-session.txt"
DEMO=/tmp/claude/massflow-demo

rm -rf "$DEMO"
mkdir -p "$DEMO"
cp "$MASSFLOW_ROOT"/tutorial/tutorial_config.yaml "$MASSFLOW_ROOT"/tutorial/tutorial_*.m?? "$DEMO"/
cp "$(dirname "$0")/show_hits.py" "$DEMO"/
# Keep results beside the inputs rather than under tutorial/results.
sed -i.bak 's#output_directory: "tutorial/results"#output_directory: "results"#' "$DEMO/tutorial_config.yaml"
rm "$DEMO/tutorial_config.yaml.bak"
cd "$DEMO"

export PATH="$VENV/bin:$PATH" COLUMNS=88 NO_COLOR=1 MPLCONFIGDIR=/tmp/claude/mpl

run() {
  printf '$ %s\n' "$1"
  sh -c "$1" 2>/dev/null
  printf '\n'
}

{
  run "massflow --version"
  run "massflow annotate --config tutorial_config.yaml"
  run "python show_hits.py results/tutorial_experimental_results.csv"
} | sed -e 's/[[:space:]]*$//' -e '$ { /^$/d; }' > "$OUT"

echo "Wrote $OUT"
