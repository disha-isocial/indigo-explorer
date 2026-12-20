# INDIGO Toolkit explorer (DISHA)

An optional support tool for the DISHA Toolkit Localization Workshop, December 2026. It maps the DISHA learner and HCD Expert journeys (Cohort 1 and Cohort 2) to the pages of INDIGO HCD Toolkit 2.0 and the INDIGO HCD Facilitator Guide.

Live site: https://disha-isocial.github.io/indigo-explorer/

## What is in this repository

| Path | What it is |
| --- | --- |
| `index.html`, `app.css`, `app.js` | The site. Plain HTML, CSS and JavaScript, with no build step. |
| `data.js` | All content: tools, chapters, cases, journeys, day plans and suggested reading. |
| `docs/` | The two GIZ PDFs, unmodified. Page links open these. |
| `assets/img/` | DISHA logo, partner credits and favicon, from the DISHA design system. |
| `sw.js` | Offline cache. After one visit, the site keeps working on weak Wi-Fi. |

## Sources

- DISHA Corpus Map, INDIGO resource package (December 2026): tool IDs, page numbers and one-line descriptions.
- Participant Journey Grid (December 2026): draft day-by-day placement of tools (iSocial).
- DISHA learner and HCD Expert journeys, pre-reads (December 2026).

Page numbers are PDF pages. Printed Toolkit 2.0 pages are 8 lower. Facilitator Guide PDF and printed pages match.

## Updating content

Edit `data.js`, then commit and push. GitHub Pages republishes within a minute or two. If people need the change offline, raise `VERSION` in `sw.js` at the same time.

## Licence and credits

INDIGO HCD Toolkit 2.0 and the INDIGO HCD Facilitator Guide are by Deutsche Gesellschaft für Internationale Zusammenarbeit (GIZ) GmbH. They are shared here unmodified, under their Creative Commons non-commercial, no-derivatives terms. This site does not adapt their content. GIZ does not endorse it. Any translated or adapted version needs GIZ's written permission.

DISHA is implemented by Nagorik Uddyog and iSocial under Nagorikata's Civic Engagement Fund, supported by Switzerland, Canada and the European Union.
