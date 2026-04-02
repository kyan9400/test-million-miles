const DEFAULT_API_BASE = 'http://127.0.0.1:3001';

function apiBase() {
  const fromEnv = import.meta.env.VITE_API_BASE_URL;
  const base = (fromEnv && String(fromEnv).trim()) || DEFAULT_API_BASE;
  return base.endsWith('/') ? base.slice(0, -1) : base;
}

export async function fetchCars({ signal } = {}) {
  const res = await fetch(`${apiBase()}/api/cars`, { signal });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `Request failed: ${res.status}`);
  }
  return await res.json();
}

export async function refreshCars() {
  const res = await fetch(`${apiBase()}/api/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `Refresh failed: ${res.status}`);
  }
  return await res.json();
}

