# report

The team's reports. The site's Reports tab shows every folder here that holds a `report.md`: the texts to begin with first
(`…_from-zero`, `…_start-here`), then the final report, then the newest.

```
report/
  2026-03-09_cooling-rod/   one folder per report: YYYY-MM-DD_topic (a–z, 0–9, hyphens)
    report.md
    report.ko.md            the same report in Korean (optional)
    figures/                SVG or PNG
  final/report.md           the final report
  drafts/                   not shown: no report.md directly in a folder of its own
```

- A report starts with `# Title`, then `- Date: YYYY-MM-DD`, `- Status: draft` or `final`, `- Authors: …`.
- Do not number the headings, equations or figures: the site does.
- Change a report in its own folder and keep the folder's name. The name is the address (`#reports/<folder>`) and holds the comments.
- `report.ko.md` has the same date, headings, paragraphs, pictures and `\label` names. Change the English report first and the
  Korean one in the same pull request.
- `python3 tools/build_reports.py --check` fails on a wrong folder name, a missing title or date, a missing picture, or two languages
  that do not match.
