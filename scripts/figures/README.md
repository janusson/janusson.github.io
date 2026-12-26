# Figure sources

Both MassFlow figures on the site are regenerated from public data with the
scripts here. No data or labels are drawn or edited by hand. When the site palette
changes, the four hex colours may be replaced identically in the plot script and the
committed SVG instead of regenerating it.

| Output                                          | Source                                | Data                                                          |
| ----------------------------------------------- | ------------------------------------- | ------------------------------------------------------------- |
| `public/assets/images/massflow-mirror-plot.svg` | `massflow_mirror_plot.py`             | MassFlow tutorial query `scan_101` and library `Testosterone` |
| `scripts/figures/massflow-session.txt`          | `massflow_session.sh`, `show_hits.py` | MassFlow tutorial (all eight queries, six-entry library)      |

**Data provenance.** `tutorial/tutorial_experimental.mgf` and
`tutorial/tutorial_library.msp` from
[janusson/MassFlow](https://github.com/janusson/MassFlow) at commit `a47feb7`
(release 0.1.0a1, MIT). They are synthetic demonstration spectra, not
measurements, and the site labels them that way.

**Software.** MassFlow 0.1.0a1 installed from that commit into a clean Python
3.13 environment (`uv pip install <checkout>`), which also provides
matplotlib, numpy, and matchms.

```sh
git -C ../MassFlow archive a47feb7 | tar -x -C /tmp/massflow-src
uv venv -p 3.13 /tmp/massflow-venv && VIRTUAL_ENV=/tmp/massflow-venv uv pip install /tmp/massflow-src
/tmp/massflow-venv/bin/python -I scripts/figures/massflow_mirror_plot.py /tmp/massflow-src public/assets/images/massflow-mirror-plot.svg
sh scripts/figures/massflow_session.sh /tmp/massflow-src /tmp/massflow-venv
```

The plot script fails if its matchms cosine (CosineGreedy, 0.02 Da) disagrees
with the score MassFlow wrote for the same pair (0.998908). The session script
records stdout only; MassFlow's structured JSON logs go to stderr. MassFlow
0.1.0a1 writes each accepted hit twice in its CSV, so `show_hits.py` prints one
row per query.
