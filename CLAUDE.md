# Notes for Claude Code in this repository

- This is a static site for GitHub Pages (`disha-isocial/indigo-explorer`, branch `main`, root folder). No build step. Do not add frameworks or a bundler.
- Content lives in `data.js`. Keep tool IDs (T01–T52, C01–C03, G01–G07, FG-A1–A15) and page numbers exactly as the DISHA Corpus Map gives them.
- Licence: INDIGO Toolkit 2.0 and the Facilitator Guide are CC BY-NC-ND. Never paste, summarise or translate their text into the site. Titles, page numbers and DISHA's own one-line descriptions only. Keep the PDFs in `docs/` unmodified.
- Brand: DISHA design system. Colours navy #16304D, blue #295687, amber #FEC066 (one highlight at a time), mist #E9F0F7, white. Font: Poppins; Bangla in Noto Sans Bengali. No emoji, no exclamation marks, no icon sets. Keep the funder strip and the "Implemented by" lockup in the footer, unaltered.
- Writing: plain English, short sentences, sentence case. Use DISHA terms exactly ("HCD Experts", "CSO participants", "remote sessions").
- After any change: open `index.html` through a local server (`python3 -m http.server`), check the phone width (390 px) and desktop, then raise `VERSION` in `sw.js` before pushing.
