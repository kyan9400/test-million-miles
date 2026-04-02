function parseOrigins(value) {
  if (!value) return [];
  return String(value)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function createCorsOptions() {
  const allowList = parseOrigins(process.env.CLIENT_ORIGIN || 'http://localhost:5173');

  return {
    origin(origin, callback) {
      // Allow non-browser clients (curl, server-to-server) with no Origin header.
      if (!origin) return callback(null, true);

      if (allowList.includes(origin)) return callback(null, true);

      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
  };
}

module.exports = { createCorsOptions };

