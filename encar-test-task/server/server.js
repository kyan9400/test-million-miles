require('dotenv').config();

const express = require('express');
const cors = require('cors');
const cron = require('node-cron');

const { loadCars } = require('./utils/loadCars');
const { saveCars, backupCarsFileIfExists } = require('./utils/saveCars');
const { parseEncarListings } = require('./parser/encarParser');
const { createCarsRouter } = require('./routes/cars');
const { createCorsOptions } = require('./utils/corsOptions');

const PORT = Number(process.env.PORT || 3001);
const ENCAR_LISTINGS_URL =
  process.env.ENCAR_LISTINGS_URL || 'https://www.encar.com/dc/dc_carsearchlist.do?carType=kor';
const ENCAR_MAX_CARS = Number(process.env.ENCAR_MAX_CARS || 16);
const CRON_SCHEDULE = process.env.CRON_SCHEDULE || '0 3 * * *'; // daily 03:00
const PLAYWRIGHT_HEADFUL = String(process.env.PLAYWRIGHT_HEADFUL || '0') === '1';

async function refreshCars() {
  const parsed = await parseEncarListings({
    listingsUrl: ENCAR_LISTINGS_URL,
    maxCars: ENCAR_MAX_CARS,
    headful: PLAYWRIGHT_HEADFUL,
  });

  await backupCarsFileIfExists();
  await saveCars(parsed);

  return {
    parsed: parsed.length,
    saved: parsed.length,
    updatedAt: new Date().toISOString(),
  };
}

async function ensureInitialData() {
  const existing = await loadCars();
  if (existing.length > 0) return;
  await refreshCars();
}

async function main() {
  const app = express();

  app.use(cors(createCorsOptions()));
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (_req, res) => res.json({ ok: true }));

  app.use('/api', createCarsRouter({ refreshFn: refreshCars }));

  app.use((err, _req, res, _next) => {
    res.status(500).json({ ok: false, error: err?.message || 'Server error' });
  });

  app.listen(PORT, async () => {
    // Start cron after server is up.
    cron.schedule(CRON_SCHEDULE, async () => {
      try {
        await refreshCars();
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error('[cron] refresh failed:', e?.message || e);
      }
    });

    try {
      await ensureInitialData();
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error('[startup] initial refresh failed:', e?.message || e);
    }

    // eslint-disable-next-line no-console
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

main().catch((e) => {
  // eslint-disable-next-line no-console
  console.error('Fatal error:', e);
  process.exit(1);
});

