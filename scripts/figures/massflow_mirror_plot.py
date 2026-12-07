"""Head-to-tail MS/MS comparison figure for the homepage and Projects page.

Data: MassFlow's public tutorial files (synthetic demonstration spectra, not
measurements), from https://github.com/janusson/MassFlow at commit a47feb7
(release 0.1.0a1): tutorial/tutorial_experimental.mgf (query scan_101) and
tutorial/tutorial_library.msp (Testosterone, [M+H]+).

The cosine score is recomputed here with matchms CosineGreedy at the
tutorial's 0.02 Da fragment tolerance, and must agree with the score MassFlow
wrote to its results CSV. Run from the repository root:

    python -I scripts/figures/massflow_mirror_plot.py <massflow-checkout> \
        public/assets/images/massflow-mirror-plot.svg

Requires matplotlib, numpy, and matchms (all installed with massflow-msms).
"""

import sys
from pathlib import Path

import matplotlib

matplotlib.use("svg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
from matchms import Spectrum  # noqa: E402
from matchms.similarity import CosineGreedy  # noqa: E402

QUERY_SCAN = "scan_101"
REFERENCE_NAME = "Testosterone"
TOLERANCE_DA = 0.02
MASSFLOW_SCORE = 0.9989082034116897  # tutorial_experimental_query_0 in the results CSV


def read_mgf_scan(path: Path, scan_id: str):
    block, inside = [], False
    for line in path.read_text().splitlines():
        if line == "BEGIN IONS":
            block, inside = [], True
        elif line == "END IONS" and inside:
            header = dict(item.split("=", 1) for item in block if "=" in item)
            if header.get("SCAN_ID") == scan_id:
                peaks = [tuple(map(float, item.split())) for item in block if "=" not in item]
                return float(header["PRECURSOR_MZ"]), peaks
            inside = False
        elif inside:
            block.append(line)
    raise SystemExit(f"{scan_id} not found in {path}")


def read_msp_entry(path: Path, name: str):
    for entry in path.read_text().strip().split("\n\n"):
        lines = entry.splitlines()
        header = dict(line.split(": ", 1) for line in lines if ": " in line)
        if header.get("COMPOUND_NAME") == name:
            peaks = [tuple(map(float, line.split())) for line in lines if ": " not in line]
            return float(header["PRECURSOR_MZ"]), peaks
    raise SystemExit(f"{name} not found in {path}")


def spectrum(precursor, peaks):
    mz, intensity = map(np.array, zip(*sorted(peaks)))
    return Spectrum(mz=mz, intensities=intensity / intensity.max(), metadata={"precursor_mz": precursor})


def main(massflow_root: str, output: str):
    tutorial = Path(massflow_root) / "tutorial"
    query = spectrum(*read_mgf_scan(tutorial / "tutorial_experimental.mgf", QUERY_SCAN))
    reference = spectrum(*read_msp_entry(tutorial / "tutorial_library.msp", REFERENCE_NAME))
    result = CosineGreedy(tolerance=TOLERANCE_DA).pair(query, reference)
    score, matched = float(result["score"]), int(result["matches"])
    if abs(score - MASSFLOW_SCORE) > 1e-6:
        raise SystemExit(f"matchms cosine {score} disagrees with MassFlow {MASSFLOW_SCORE}")

    plt.rcParams.update(
        {
            "font.family": ["Helvetica Neue", "Arial", "DejaVu Sans"],
            "font.size": 10,
            "svg.fonttype": "none",
            "svg.hashsalt": "massflow-mirror-plot",
            "axes.spines.top": False,
            "axes.spines.right": False,
        }
    )
    # Site palette (src/styles/site.css): text, accent, and secondary accent on the raised surface.
    surface, ink, query_colour, reference_colour = "#232a30", "#f2ede4", "#a6c8d9", "#d5bb8b"
    fig, ax = plt.subplots(figsize=(6.4, 3.6), dpi=100, facecolor=surface)
    ax.set_facecolor(surface)
    for side in ("left", "bottom"):
        ax.spines[side].set_color(ink)
    ax.vlines(query.mz, 0, 100 * query.intensities, color=query_colour, linewidth=2)
    ax.vlines(reference.mz, 0, -100 * reference.intensities, color=reference_colour, linewidth=2)
    ax.axhline(0, color=ink, linewidth=0.8)
    for mz, intensity in zip(reference.mz, reference.intensities):
        ax.annotate(f"{mz:.3f}", (mz, -100 * intensity), xytext=(0, -11), textcoords="offset points",
                    ha="center", fontsize=8, color=ink)
    ax.set_xlim(85, 300)
    ax.set_ylim(-125, 118)
    ax.set_yticks([-100, -50, 0, 50, 100], ["100", "50", "0", "50", "100"])
    ax.set_xlabel("m/z", color=ink)
    ax.set_ylabel("Relative intensity (%)", color=ink)
    ax.tick_params(colors=ink)
    ax.text(0.01, 0.97, f"Query {QUERY_SCAN}, precursor m/z {query.get('precursor_mz'):.3f}",
            transform=ax.transAxes, va="top", color=query_colour)
    ax.text(0.01, 0.03, f"Library: {REFERENCE_NAME} [M+H]$^+$, m/z {reference.get('precursor_mz'):.3f}",
            transform=ax.transAxes, va="bottom", color=reference_colour)
    ax.set_title(f"Cosine {score:.3f} · {matched} of {len(reference.mz)} fragments matched within ±{TOLERANCE_DA} Da",
                 loc="left", fontsize=10, color=ink)
    fig.tight_layout()
    fig.savefig(output, facecolor=surface, metadata={"Date": None, "Creator": None})
    # matplotlib leaves trailing spaces in path data; strip them so the file passes git diff --check.
    svg = Path(output)
    svg.write_text("\n".join(line.rstrip() for line in svg.read_text().splitlines()) + "\n")
    print(f"cosine={score:.6f} matched={matched} -> {output}")


if __name__ == "__main__":
    main(*sys.argv[1:3])
