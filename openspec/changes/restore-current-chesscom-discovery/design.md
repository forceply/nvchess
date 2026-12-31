# Independent review and bounded actual observations

Original draft PR #12: exact `4145605d84878ae1abb717543f526bf9b8c8244f` off beta
`274271ca357225493496566360f3d8cc8d3c74ac`. Its hosted workflow
[52965142195](https://github.com/forceply/nvchess/actions/runs/52965142195) actually
passed isolated native build/browser engines and disposable PostgreSQL gates.
Integrate the actual diff with original commit authorship, not an unreviewed
rewrite. A separate reviewer successor addresses the following findings.

A limited read-only resample of the existing provider endpoints on 2026-12-31
12:46–12:52 UTC confirmed:
- Home listed four curated events; current returned 50; 23 positive numeric
  player counts, 27 explicit zero counts, 16 windows longer than 732 days. The
  sole overlap in that sample was Thursday, exact same numeric identity and
  matching measured date/room/count/asset fields.
- Hastings Congress is a real current parent, with six rooms. Masters reported
  a decimal-string count of 144, two active Con Power sections reported 39/68,
  and three legitimate future sections explicitly reported zero. Masters round
  4 had 67 in-progress games and three half-point byes. Do not filter expanded
  rooms by the top-level current spam heuristic.
- An additional bounded metadata-only sample placed Hastings raw result #11,
  eligible #9 after home deduplication, sixth eligible index expansion (including
  three curated indexes), with 38 schedules having local start times. Total
  qualifying index expansions in that observation: eight, below the cap.
- Legitimate league windows of 109–210 days were present; the synthetic 397-day
  championship fixture is also retained. Dates define existing catalogue
  activity, not an assertion that every season-long event has a game currently
  in progress. No new round-status heuristic is introduced here.
- The bounded past query returns recent dates when using the provider's endDate
  sort field, but observed response order was not guaranteed descending. Stored
  archive sorting remains explicit. Neither current nor past response exposes
  a reliable total or completeness indicator in the observed envelope: fresh
  means successfully observed bounded slice, not global provider history.

No raw third-party response, player identity list or unlicensed image is stored
in this repo. The regression fixtures are independently authored synthetic
shapes; actual observations are described as aggregate receipts only.

## Qualification decisions

Optional count missing/null/unreported does not hide a valid current event.
Explicit zero or negative reported numeric count is excluded **only** in the
new top-level current slice (curated home and verified child rooms retain their
existing semantics). Valid bounded start-only or ended end-only windows can
remain without invented dates; malformed or inverted date shapes mark the
observation partial. Existing date-window status semantics are preserved.

Home order remains canonical. Missing presentation fields may be filled only
from the same verified numeric event identity and compatible room membership;
conflicting stable numeric IDs or contradictory advertised membership on the
same slug leave a UI fallback but no durable observation. Malformed source
entries mark coverage partial; deliberate heuristic exclusions do not falsely
imply a failed source. When either live slice fails, surviving data and previous
verified items remain; live indexes may include upcoming or completed siblings,
so affected internal status coverage is conservative. No normal-catalogue
technical diagnostic panel is reintroduced.

Use existing search timeout, shared index coalescing and overall admission
deadline. After deadline/cap exhaustion a genuine parent may remain visible
with its own metadata and provenance, never as a durable room record.
Schedule-cache entries (including observed absence) are bounded to 512;
known parent schedules take precedence over an empty child-cache observation.
No new per-row detail call. Archive entry and archived Information remain
database-only; current-catalogue Refresh is offered only on Live/Upcoming.

Partial repeated observations retain verified siblings but not duplicate fallback
parents: each bucket remembers only verified provider parent-to-child membership,
so reordered caps can suppress a redundant placeholder in the same status category
without hiding a current parent whose known prior children are all completed,
without guessing from event
names or slug prefixes. No such cached relation is written to a production schema.
