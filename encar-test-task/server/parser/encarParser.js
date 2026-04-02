const crypto = require('crypto');
const { chromium } = require('playwright');

function normalizeWhitespace(value) {
  if (!value) return '';
  return String(value).replace(/\s+/g, ' ').trim();
}

function stripNonText(value) {
  return normalizeWhitespace(value).replace(/\u00a0/g, ' ');
}

function pickFirstNonEmpty(...values) {
  for (const v of values) {
    const s = normalizeWhitespace(v);
    if (s) return s;
  }
  return '';
}

function parseBrandModelFromTitle(title) {
  const t = stripNonText(title);
  if (!t) return { brand: '', model: '' };
  const parts = t.split(' ').filter(Boolean);
  if (parts.length === 1) return { brand: parts[0], model: '' };
  return { brand: parts[0], model: parts.slice(1).join(' ') };
}

function inferYear(text) {
  const t = stripNonText(text);
  const m = t.match(/(19|20)\d{2}/);
  return m ? m[0] : '';
}

function inferMileage(text) {
  const t = stripNonText(text);
  // Try common patterns: "45,000 km", "45000km", "45,000 KM"
  const m = t.match(/(\d{1,3}(?:,\d{3})+|\d{1,7})\s*(km|KM|Km)\b/);
  if (!m) return '';
  const num = m[1];
  return `${num} km`;
}

function inferPrice(text) {
  const t = stripNonText(text);
  // Keep whatever currency/format Encar shows; best-effort.
  // Examples might include "₩ 18,000,000" or "18,000,000원"
  const m = t.match(/(₩\s?[\d,]+|[\d,]+\s?원|USD\s?[\d,]+|\$[\d,]+)/i);
  if (m) return normalizeWhitespace(m[0]);
  // Common Korean listing unit: "2,190만원"
  const manWon = t.match(/(\d{1,3}(?:,\d{3})*|\d+)\s*만원/);
  if (manWon) return `${normalizeWhitespace(manWon[1])}만원`;
  return '';
}

function safeUrl(url) {
  try {
    if (!url) return '';
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    return u.toString();
  } catch {
    return '';
  }
}

function makeId(sourceUrl, brand, model, year) {
  const base = `${sourceUrl}|${brand}|${model}|${year}`.toLowerCase();
  return crypto.createHash('sha1').update(base).digest('hex').slice(0, 16);
}

async function tryAcceptCookies(page) {
  // Best-effort. Site UI varies by region/session.
  const candidates = [
    'button:has-text("Accept")',
    'button:has-text("I agree")',
    'button:has-text("동의")',
    'button:has-text("확인")',
    'button:has-text("닫기")',
    '[role="button"]:has-text("Accept")',
  ];

  for (const sel of candidates) {
    try {
      const btn = page.locator(sel).first();
      if (await btn.count()) {
        await btn.click({ timeout: 1000 }).catch(() => {});
        break;
      }
    } catch {
      // ignore
    }
  }
}

async function extractFromCards(page, maxCars) {
  // We don’t know Encar’s exact DOM shape ahead of time, so we:
  // - look for anchors leading to listing detail pages
  // - walk up to a "card" container and extract title/meta/image heuristically
  const linkLocators = [
    'a[href*="detail"]',
    'a[href*="carid"]',
    'a[href*="view"]',
    'a[href*="car"]',
  ];

  let links = null;
  for (const sel of linkLocators) {
    const loc = page.locator(sel);
    if ((await loc.count()) > 10) {
      links = loc;
      break;
    }
  }
  if (!links) links = page.locator('a');

  const seen = new Set();
  const results = [];

  const total = Math.min(await links.count(), maxCars * 6);
  for (let i = 0; i < total && results.length < maxCars; i++) {
    const link = links.nth(i);
    let href = '';
    try {
      href = await link.getAttribute('href');
    } catch {
      continue;
    }
    const rawHref = normalizeWhitespace(href);
    if (!rawHref) continue;
    if (rawHref.startsWith('#')) continue;
    if (rawHref.toLowerCase().startsWith('javascript:')) continue;
    const sourceUrl = safeUrl(new URL(rawHref, page.url()).toString());
    if (!sourceUrl) continue;
    if (seen.has(sourceUrl)) continue;
    seen.add(sourceUrl);

    // Try to find a nearby "card" container for text+image.
    const card = link.locator('xpath=ancestor-or-self::*[self::li or self::article or self::div][1]');

    const title = await pickFirstText(card, [
      '[class*="title"]',
      'h3',
      'h2',
      'strong',
      'p',
    ]);

    const meta = await pickFirstText(card, [
      '[class*="spec"]',
      '[class*="info"]',
      '[class*="meta"]',
      'ul',
    ]);

    const price = await pickFirstText(card, [
      '[class*="price"]',
      'em',
      'b',
      'strong',
    ]);

    const img = await pickFirstImage(card, page.url());

    const { brand, model } = parseBrandModelFromTitle(title);
    const year = pickFirstNonEmpty(inferYear(title), inferYear(meta));
    const mileage = inferMileage(meta);
    const normalizedPrice = pickFirstNonEmpty(inferPrice(price), inferPrice(meta));

    // Only keep entries that look like actual cars.
    const hasSignal = brand || model || year || mileage || normalizedPrice || img || sourceUrl;
    if (!hasSignal) continue;

    results.push({
      id: makeId(sourceUrl, brand, model, year),
      brand: brand || '',
      model: model || '',
      year: year || '',
      mileage: mileage || '',
      price: normalizedPrice || '',
      image: img || '',
      sourceUrl,
    });
  }

  return results;
}

async function pickFirstText(rootLocator, selectors) {
  for (const sel of selectors) {
    try {
      const loc = rootLocator.locator(sel).first();
      if ((await loc.count()) === 0) continue;
      const txt = stripNonText(await loc.innerText().catch(() => ''));
      if (txt) return txt;
    } catch {
      // ignore
    }
  }
  return '';
}

async function fetchOgImage(context, url) {
  const page = await context.newPage();
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(500);
    const og = page.locator('meta[property="og:image"]').first();
    const tw = page.locator('meta[name="twitter:image"]').first();
    const content =
      (await og.getAttribute('content').catch(() => null)) ||
      (await tw.getAttribute('content').catch(() => null));
    const resolved = resolveMaybeRelative(content || '', page.url());
    return safeUrl(resolved);
  } catch {
    return '';
  } finally {
    await page.close().catch(() => {});
  }
}

async function fetchDetailMeta(context, url) {
  const page = await context.newPage();
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(600);

    const ogTitle = page.locator('meta[property="og:title"]').first();
    const ogDesc = page.locator('meta[property="og:description"]').first();
    const title =
      (await ogTitle.getAttribute('content').catch(() => null)) ||
      (await page.title().catch(() => null)) ||
      '';
    const desc = (await ogDesc.getAttribute('content').catch(() => null)) || '';

    const t = stripNonText(title);
    const d = stripNonText(desc);

    // Try to infer year/mileage/price from description text.
    const year = pickFirstNonEmpty(inferYear(t), inferYear(d));
    const mileage = pickFirstNonEmpty(inferMileage(d), inferMileage(t));
    const price = pickFirstNonEmpty(inferPrice(d), inferPrice(t));

    // Better brand/model parsing from full title.
    const { brand, model } = parseBrandModelFromTitle(t);

    return { brand, model, year, mileage, price };
  } catch {
    return { brand: '', model: '', year: '', mileage: '', price: '' };
  } finally {
    await page.close().catch(() => {});
  }
}

async function enrichMissingFieldsFromDetails(context, cars, maxToEnrich = 12) {
  const out = [...cars];
  for (let i = 0; i < out.length && i < maxToEnrich; i++) {
    const car = out[i];
    if (!car?.sourceUrl) continue;

    const needs =
      !car.brand ||
      !car.model ||
      !car.year ||
      !car.mileage ||
      !car.price;
    if (!needs) continue;

    const meta = await fetchDetailMeta(context, car.sourceUrl);
    out[i] = {
      ...car,
      brand: car.brand || meta.brand || '',
      model: car.model || meta.model || '',
      year: car.year || meta.year || '',
      mileage: car.mileage || meta.mileage || '',
      price: car.price || meta.price || '',
    };
  }
  return out;
}

async function enrichMissingImages(context, cars, maxToEnrich = 16) {
  const out = [...cars];
  for (let i = 0; i < out.length && i < maxToEnrich; i++) {
    const car = out[i];
    if (!car || car.image) continue;
    if (!car.sourceUrl) continue;
    const img = await fetchOgImage(context, car.sourceUrl);
    if (img) out[i] = { ...car, image: img };
  }
  return out;
}

function resolveMaybeRelative(raw, baseUrl) {
  const v = normalizeWhitespace(raw);
  if (!v) return '';
  try {
    return new URL(v, baseUrl).toString();
  } catch {
    return '';
  }
}

function pickBestFromSrcset(srcset) {
  const s = normalizeWhitespace(srcset);
  if (!s) return '';
  // Format: "url1 1x, url2 2x" or widths. Choose last (usually highest res).
  const parts = s
    .split(',')
    .map((p) => normalizeWhitespace(p))
    .filter(Boolean);
  if (parts.length === 0) return '';
  const last = parts[parts.length - 1];
  return normalizeWhitespace(last.split(' ')[0]);
}

async function pickFirstImage(rootLocator, baseUrl) {
  const selectors = [
    'img',
    '[style*="background-image"]',
  ];

  for (const sel of selectors) {
    try {
      if (sel === 'img') {
        const img = rootLocator.locator('img').first();
        if ((await img.count()) === 0) continue;
        const src = await img.getAttribute('src');
        const dataSrc = await img.getAttribute('data-src');
        const dataLazy = await img.getAttribute('data-lazy');
        const dataOriginal = await img.getAttribute('data-original');
        const srcset = await img.getAttribute('srcset');
        const dataSrcset = await img.getAttribute('data-srcset');

        const bestFromSet = pickFirstNonEmpty(pickBestFromSrcset(dataSrcset), pickBestFromSrcset(srcset));
        const best = pickFirstNonEmpty(bestFromSet, dataOriginal, dataLazy, dataSrc, src);

        const resolved = resolveMaybeRelative(best, baseUrl);
        const url = safeUrl(resolved);
        if (url) return url;
      } else {
        const el = rootLocator.locator(sel).first();
        if ((await el.count()) === 0) continue;
        const style = await el.getAttribute('style');
        const m = style ? style.match(/background-image:\s*url\(["']?(.*?)["']?\)/i) : null;
        const resolved = resolveMaybeRelative(m ? m[1] : '', baseUrl);
        const url = safeUrl(resolved);
        if (url) return url;
      }
    } catch {
      // ignore
    }
  }
  return '';
}

async function parseEncarListings({
  listingsUrl,
  maxCars = 16,
  headful = false,
}) {
  const browser = await chromium.launch({
    headless: !headful,
    args: [
      '--disable-blink-features=AutomationControlled',
      '--no-sandbox',
    ],
  });

  const context = await browser.newContext({
    locale: 'en-US',
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
    viewport: { width: 1280, height: 720 },
  });

  const page = await context.newPage();

  try {
    await page.goto(listingsUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(1000);
    await tryAcceptCookies(page);

    // Some pages are SPAs; allow time for cards to render.
    await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(1500);

    // Try scrolling a bit to trigger lazy loading.
    for (let i = 0; i < 4; i++) {
      await page.mouse.wheel(0, 1200);
      await page.waitForTimeout(800);
    }

    let cars = await extractFromCards(page, maxCars);
    // Encar often hides thumbnails behind lazy-loading. As a reliable fallback,
    // enrich missing images using og:image from the detail pages.
    cars = await enrichMissingImages(context, cars, maxCars);
    // Also enrich missing fields (brand/model/year/mileage/price) from detail meta.
    cars = await enrichMissingFieldsFromDetails(context, cars, Math.min(maxCars, 12));

    // De-dupe by id, keep stable order.
    const uniq = [];
    const seen = new Set();
    for (const c of cars) {
      if (!c?.id) continue;
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      uniq.push(c);
    }

    return uniq;
  } finally {
    await context.close().catch(() => {});
    await browser.close().catch(() => {});
  }
}

module.exports = {
  parseEncarListings,
};

