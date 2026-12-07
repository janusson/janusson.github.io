"""Print one line per query from a MassFlow results CSV (used in the recorded session).

MassFlow 0.1.0a1 writes each accepted hit twice, so repeated query rows are skipped.
"""

import csv
import sys

seen = set()
print(f"{'query':8} {'precursor':>9}  {'candidate':13} {'cosine':>6}  {'n':>2}  status")
for row in csv.DictReader(open(sys.argv[1], newline="")):
    if row["query_id"] in seen:
        continue
    seen.add(row["query_id"])
    score = f"{float(row['score']):.3f}" if row["score"] else "-"
    print(
        f"{row['query_id'].rsplit('_', 1)[-1]:8} {float(row['query_precursor_mz']):9.3f}  "
        f"{row['reference_name'] or 'no candidate':13} {score:>6}  "
        f"{row['matched_peaks'] or '-':>2}  {row['Annotation_Status']}"
    )
