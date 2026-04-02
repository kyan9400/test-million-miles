const express = require('express');
const fs = require('fs/promises');
const { loadCars } = require('../utils/loadCars');
const { CARS_JSON_PATH } = require('../utils/paths');

async function getCarsUpdatedAt() {
  try {
    const stat = await fs.stat(CARS_JSON_PATH);
    return stat.mtime.toISOString();
  } catch {
    return null;
  }
}

function createCarsRouter({ refreshFn }) {
  const router = express.Router();

  router.get('/cars', async (_req, res) => {
    try {
      const cars = await loadCars();
      const updatedAt = await getCarsUpdatedAt();
      res.json({
        count: cars.length,
        cars,
        updatedAt,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err?.message || 'Failed to load cars',
      });
    }
  });

  router.post('/refresh', async (_req, res) => {
    if (typeof refreshFn !== 'function') {
      return res.status(500).json({ ok: false, error: 'Refresh is not configured' });
    }
    try {
      const result = await refreshFn();
      res.json({
        ok: true,
        parsed: result.parsed,
        saved: result.saved,
        updatedAt: result.updatedAt,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err?.message || 'Refresh failed',
      });
    }
  });

  return router;
}

module.exports = { createCarsRouter };

