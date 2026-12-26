# FitPro Fitness Tracker

A personal full-stack fitness tracker with a responsive React/Vite frontend, Express API, and SQLite storage.

## Features

- Daily nutrition logging (calories, protein, carbohydrates, fat)
- Workout logging (exercise, muscle group, sets, reps, load, notes)
- Body weight and optional waist measurement history
- Water, sleep, and daily habit tracking
- Weekly training split overview
- Responsive desktop, tablet, and mobile layouts
- Dark and light themes; the selected theme is saved in browser local storage
- Local SQLite database

## Design

The interface uses a graphite / warm-neutral base with a fresh lime accent and muted teal, orange, and green status colors. Use the sun/moon control in the top bar to switch between dark and light mode.

## Requirements

- Node.js 22 or newer
- npm

## Run locally

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173`.

The frontend uses the Vite development server and sends `/api` requests to the Express API on port `3001`.

## Production build

```bash
npm run build
npm start
```

Open `http://127.0.0.1:3001` after starting the production server.

## Same-Wi-Fi phone testing

```bash
npm run dev:lan
```

Then open `http://YOUR-COMPUTER-IP:5173` on a device connected to the same trusted Wi-Fi. The development setup is intended for a trusted local network only; this app does not include user authentication.

## Data and privacy

The SQLite database is created automatically in `data/bankai.sqlite`. This legacy filename is intentionally retained so existing FitPro users can keep their previously saved fitness records when updating from the earlier BANKAI-branded version. The database is excluded from Git by `.gitignore`. Do not commit personal health/fitness records, `.env` files, or `node_modules`.

The browser theme preference is migrated to `fitpro-theme`, with a fallback read from the earlier `bankai-theme` setting.

## Notes

This is a single-user local app. Before public deployment or access from untrusted networks, add authentication, authorization, secure configuration, HTTPS, and a suitable hosted database/backup strategy.

### Desktop navigation

The mobile bottom navigation is hidden by default on desktop and is enabled only inside the mobile breakpoint (760px and below).
