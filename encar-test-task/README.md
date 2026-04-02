# Encar Test Task (Full‑Stack MVP)

A small full-stack app that **parses car listings from Encar**, stores a normalized subset of listing fields in a **local JSON file**, refreshes automatically **once per day**, and displays the cars on a **modern responsive landing page** (premium-ish card grid feel inspired by sites like millionmiles.ae, but not copied).

## Stack

- **Frontend**: React + Vite + Tailwind CSS
- **Backend**: Node.js + Express
- **Parsing**: Playwright
- **Storage**: JSON file (`server/data/cars.json`)
- **Scheduling**: node-cron
- **Client ↔ Server**: `fetch`

## Features

- **Playwright parser** that extracts (best effort):
  - brand
  - model
  - year
  - mileage
  - price
  - image
  - sourceUrl
- **GET** ` /api/cars` returns stored cars
- **POST** `/api/refresh` triggers a manual re-parse
- **Daily cron refresh** (configurable via env)
- On server start: **auto-refresh if `cars.json` is empty/missing**
- UI:
  - **Responsive grid cards**
  - **Loading / error / empty** states
  - **Simple search** by brand/model
  - **Total count badge**
  - Skeleton loaders

## Monorepo structure

```
encar-test-task/
  client/
  server/
  README.md
```

## Quick start (local dev)

### 1) Server

```bash
cd server
npm install
npx playwright install
copy .env.example .env
npm run dev
```

Server runs on `http://localhost:3001`.

### 2) Client

```bash
cd client
npm install
copy .env.example .env
npm run dev
```

Client runs on `http://localhost:5173`.

## API

- **GET** `http://localhost:3001/api/cars`
  - Returns `{ count, cars, updatedAt }`
- **POST** `http://localhost:3001/api/refresh`
  - Triggers parsing, overwrites `server/data/cars.json`

## How parsing works

The parser lives in `server/parser/encarParser.js` and uses **Playwright Chromium** to:

- Open the configured Encar URL (`ENCAR_LISTINGS_URL`)
- Wait for rendering (SPA-safe delays + `networkidle`)
- Scroll to trigger lazy-loaded cards
- Extract a small demo-friendly number of listings (`ENCAR_MAX_CARS`, default 16)
- Normalize values and save them in a consistent JSON shape:

```json
{
  "id": "unique-id",
  "brand": "Kia",
  "model": "K5",
  "year": "2021",
  "mileage": "45,000 km",
  "price": "₩ 18,000,000",
  "image": "https://...",
  "sourceUrl": "https://..."
}
```

### Important note about Encar reliability

Websites can change their DOM and may employ anti-bot measures. This parser is implemented as a **robust best-effort MVP** with multiple selector fallbacks and safe extraction. If parsing becomes inconsistent:

- Try a different `ENCAR_LISTINGS_URL` (e.g. a results page URL instead of homepage)
- Run headful mode for debugging: set `PLAYWRIGHT_HEADFUL=1`
- Adjust extraction heuristics inside `server/parser/encarParser.js`

## How daily refresh works

The server schedules a cron job via `node-cron`:

- Env var: `CRON_SCHEDULE` (default: `0 3 * * *` → 03:00 daily)
- On schedule: re-parse and overwrite `server/data/cars.json`

## Environment variables

### Server (`server/.env`)

- **PORT**: server port (default `3001`)
- **CLIENT_ORIGIN**: allowed CORS origin (default `http://localhost:5173`)
- **ENCAR_LISTINGS_URL**: page to parse (default `https://www.encar.com/`)
- **ENCAR_MAX_CARS**: number of listings to store (default `16`)
- **CRON_SCHEDULE**: cron string (default `0 3 * * *`)
- **PLAYWRIGHT_HEADFUL**: set `1` to show browser UI for debugging

### Client (`client/.env`)

- **VITE_API_BASE_URL**: backend base URL (default `http://localhost:3001`)

## Deployment notes (simple)

### Frontend to Vercel

- Set build command: `npm run build`
- Output: `dist`
- Set env var: `VITE_API_BASE_URL` to your backend URL

### Backend to Render / Railway

- Build: `npm install && npx playwright install --with-deps` (Render may need extra OS deps)
- Start: `npm start`
- Set env vars from `server/.env.example`

**Note**: Playwright on some hosts requires additional system dependencies. If the platform doesn’t support full browser automation, consider:
- Running parsing on a VM/container where Playwright is supported
- Or swapping to a simpler HTML fetch approach (less reliable for SPAs)

## Limitations (MVP tradeoffs)

- Encar DOM/anti-bot changes may require selector tweaks.
- Storage is a single JSON file (fine for demo; not for heavy concurrency).
- No pagination in UI (demo-friendly 12–20 cars).

## Future improvements

- Store more fields and add “details” modal/page
- Add retries + screenshot-on-failure for parser debugging
- Add basic caching headers and ETag on `/api/cars`
- Add Dockerfile for consistent deployment
- Add CI workflow (lint + build)

