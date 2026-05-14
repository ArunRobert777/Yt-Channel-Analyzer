# YouTube Channel Analyzer MVP

Frontend-only YouTube Channel Analyzer built with Vite, Vanilla JavaScript, TailwindCSS, and Chart.js.

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create an API key in Google Cloud Console with YouTube Data API v3 enabled.

3. Copy the example env file:

   ```bash
   cp .env.example .env
   ```

4. Add your key:

   ```bash
   VITE_YOUTUBE_API_KEY=your_key_here
   ```

5. Start the app:

   ```bash
   npm run dev
   ```

## Folder Structure

```text
.
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
├── .env.example
└── src
    ├── api
    │   └── youtube.js
    ├── components
    │   └── render.js
    ├── utils
    │   ├── analytics.js
    │   ├── cache.js
    │   └── youtube.js
    ├── config.js
    ├── main.js
    └── styles.css
```

## Notes

- The app resolves channel URLs, `@handles`, channel IDs, and search terms.
- It uses `channels.list` to get the uploads playlist, then `playlistItems.list` and batched `videos.list` calls for quota efficiency.
- Results are cached in `localStorage` for six hours.
- API keys in frontend apps are visible to users. This is acceptable only for a temporary MVP; add a backend proxy before production.

## Current Features

- Home screen with tool descriptions and a quick analyzer form.
- Max upload presets: 50, 100, 200, 500, or all fetched uploads.
- Date range filtering: last 30 days, last 90 days, last 1 year, or all fetched uploads.
- Optional two-channel comparison.
- Channel header, core statistics, engagement rate, and upload frequency.
- Shorts versus long-form comparison.
- Trend analysis using recent uploads versus older uploads in the selected range.
- Best posting day and hour based on average views.
- Repeated title keyword insights.
- Plain-English channel health summary.
- Personalized growth recommendations with priority, insight, recommendation, and action items.
- Conservative estimated revenue range using public views and low RPM assumptions. This is not official YouTube revenue, and actual values could be more or less.
- Top 5 videos by views.
- Video explorer with format filters and sorting by views, date, likes, comments, or performance score.
- Charts for video mix, recent views, and views over time.
- Quota usage estimate for each analysis run.
- Local cache refresh button.
- Dark mode.
