const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const CARS_JSON_PATH = path.join(DATA_DIR, 'cars.json');

module.exports = {
  DATA_DIR,
  CARS_JSON_PATH,
};
