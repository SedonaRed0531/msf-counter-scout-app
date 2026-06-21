# MSF Counter Scout

This is a browser-based MVP prototype for a Marvel Strike Force War and Cosmic Crucible counter assistant.

## What works now

- Enter an enemy team, enemy power, mode, and room or buff notes.
- Add your available teams and power levels.
- Get ranked counter recommendations with estimated win chance.
- See punch-up or punch-down guidance, confidence, notes, and kill order.
- Save battle results locally with "How did it go?" feedback.
- Select screenshot files as a placeholder for future OCR roster import.

## Project structure

```text
msf-counter-app/
├── index.html
├── styles.css
├── package.json
├── src/
│   ├── app.js
│   ├── data/
│   │   └── counters.json
│   ├── services/
│   │   ├── battleReportService.js
│   │   └── recommendationService.js
│   └── storage/
│       └── localStorageService.js
└── README.md
```

## Running locally

Because the counter data now lives in `src/data/counters.json`, open the app through a local static server rather than directly from the file system.

From this folder:

```bash
npm start
```

Then open:

```text
http://localhost:4173
```

## What is simulated

The counter data is seeded manually in `src/data/counters.json`. It is not yet pulling live data from Marvel Church, Discord, Reddit, YouTube, or community sheets.

## Recommended next build

1. Add Supabase and send battle reports to a shared `battle_reports` table.
2. Keep local storage as an offline fallback.
3. Build an admin/import tool for trusted counter sources.
4. Add confidence scoring based on the number and freshness of reports.
5. Add screenshot OCR to read roster team names and power levels.
6. Add source attribution and permission-aware data collection.

## Important data note

Public websites, public sheets, and opt-in community submissions are reasonable sources. Private Discord content should only be used with permission from the server owners or channel moderators.
