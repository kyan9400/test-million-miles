const fs = require('fs/promises');
const path = require('path');
const { DATA_DIR, CARS_JSON_PATH } = require('./paths');

async function saveCars(cars) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const normalized = Array.isArray(cars) ? cars : [];
  const pretty = JSON.stringify(normalized, null, 2);
  await fs.writeFile(CARS_JSON_PATH, pretty, 'utf8');
}

function safeFilenameDate(d = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(
    d.getMinutes()
  )}${pad(d.getSeconds())}`;
}

async function backupCarsFileIfExists() {
  try {
    const raw = await fs.readFile(CARS_JSON_PATH, 'utf8');
    const backupsDir = path.join(DATA_DIR, 'backups');
    await fs.mkdir(backupsDir, { recursive: true });
    const backupPath = path.join(backupsDir, `cars_${safeFilenameDate()}.json`);
    await fs.writeFile(backupPath, raw, 'utf8');
  } catch {
    // ignore
  }
}

module.exports = { saveCars, backupCarsFileIfExists };
