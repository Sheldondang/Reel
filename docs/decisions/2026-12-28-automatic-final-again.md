# 2026-12-28: the final of an automatic run can be rendered again without QC round 1

[Đại chiến VS](2026-12-23-dai-chien-vs-template.md) decided that an automatic run is not asked for round 1. The button "Dựng bản cuối"
did not know that: after an automatic run failed at its final (projects 55 and 56), the member was refused until round 1 was confirmed.

## Decision

- Once an automatic run of the **current script version** has reached the final, a member may render that final again without round 1,
  for every template with `QC_ROUNDS`. Projects that failed before this change are covered too: it is read from their jobs.
- Unchanged: a blocking layout error or a draft measured wrong still stops the final, round 2 is always asked before Chờ duyệt, and a
  draft, a new voice or a changed script asks for round 1.
