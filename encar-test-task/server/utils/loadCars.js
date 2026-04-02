const fs = require('fs/promises');
const { CARS_JSON_PATH } = require('./paths');

async function loadCars() {
  try {
    const raw = await fs.readFile(CARS_JSON_PATH, 'utf8');
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

module.exports = { loadCars };
