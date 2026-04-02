import { useEffect, useMemo, useRef, useState } from 'react';
import CarCard from '../components/CarCard.jsx';
import Container from '../components/Container.jsx';
import Header from '../components/Header.jsx';
import SkeletonCard from '../components/SkeletonCard.jsx';
import { fetchCars, refreshCars } from '../services/api.js';

function includesLoose(haystack, needle) {
  const h = String(haystack || '').toLowerCase();
  const n = String(needle || '').toLowerCase().trim();
  if (!n) return true;
  return h.includes(n);
}

export default function Home() {
  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [updatedAt, setUpdatedAt] = useState(null);
  const gridRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');

    fetchCars({ signal: controller.signal })
      .then((data) => {
        setCars(Array.isArray(data?.cars) ? data.cars : []);
        setUpdatedAt(data?.updatedAt || null);
      })
      .catch((e) => {
        if (e?.name === 'AbortError') return;
        setError(e?.message || 'Failed to load cars');
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const root = gridRef.current;
    if (!root) return;
    const items = Array.from(root.querySelectorAll('.reveal'));
    if (items.length === 0) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('is-visible');
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.12 }
    );

    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [loading, cars.length, query]);

  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return cars;
    return cars.filter((c) => {
      const title = [c?.brand, c?.model].filter(Boolean).join(' ');
      return includesLoose(title, q);
    });
  }, [cars, query]);

  async function onManualRefresh() {
    setRefreshing(true);
    setError('');
    try {
      await refreshCars();
      const data = await fetchCars();
      setCars(Array.isArray(data?.cars) ? data.cars : []);
      setUpdatedAt(data?.updatedAt || null);
    } catch (e) {
      setError(e?.message || 'Refresh failed');
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="min-h-screen">
      <Header totalCount={cars.length} />

      <main>
        <section className="relative overflow-hidden border-b border-slate-200/70 bg-white">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-50 via-white to-white" />
          <Container className="relative py-10 sm:py-12">
            <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
              <div>
                <p className="inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 shadow-sm">
                  Ежедневное обновление • Ручной запуск парсинга
                </p>
                <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
                  Премиальная витрина авто — быстро, чисто, удобно
                </h1>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
                  MVP на один день: парсинг Playwright, хранение в JSON, обновление по расписанию и
                  современная адаптивная сетка карточек в стиле премиальных авто‑маркетплейсов.
                </p>
                <p className="mt-3 text-xs text-slate-500">
                  Последнее обновление:{' '}
                  <span className="font-medium text-slate-700">
                    {updatedAt ? new Date(updatedAt).toLocaleString() : '—'}
                  </span>
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 shadow-sm">
                <label className="text-xs font-medium text-slate-700">Поиск по марке / модели</label>
                <div className="mt-2 flex gap-2">
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="например: Kia K5"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:ring-2 focus:ring-slate-300"
                  />
                  <button
                    onClick={onManualRefresh}
                    disabled={refreshing}
                    className="shrink-0 rounded-xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-500 hover:to-fuchsia-500 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {refreshing ? 'Обновляем…' : 'Обновить'}
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                  <span>
                    Показано <span className="font-medium text-slate-700">{filtered.length}</span> из{' '}
                    <span className="font-medium text-slate-700">{cars.length}</span>
                  </span>
                  <span className="hidden sm:inline">
                    API: <span className="font-medium text-slate-700">/api/cars</span>
                  </span>
                </div>
              </div>
            </div>
          </Container>
        </section>

        <section>
          <Container className="py-10">
            {error ? (
              <div className="mb-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                <div className="font-semibold">Не удалось загрузить авто</div>
                <div className="mt-1">{error}</div>
                <div className="mt-3">
                  <button
                    onClick={onManualRefresh}
                    className="rounded-xl bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-600"
                  >
                    Повторить
                  </button>
                </div>
              </div>
            ) : null}

            {loading ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 9 }).map((_, idx) => (
                  <SkeletonCard key={idx} />
                ))}
              </div>
            ) : error && cars.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
                <div className="text-lg font-semibold text-slate-900">Сервер недоступен</div>
                <p className="mt-2 text-sm text-slate-600">
                  Убедитесь, что backend запущен на{' '}
                  <span className="font-medium">127.0.0.1:3001</span> и нажмите «Обновить».
                </p>
                <div className="mt-4 flex justify-center">
                  <button
                    onClick={onManualRefresh}
                    className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                  >
                    Обновить
                  </button>
                </div>
              </div>
            ) : filtered.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
                <div className="text-lg font-semibold text-slate-900">Ничего не найдено</div>
                <p className="mt-2 text-sm text-slate-600">
                  Попробуйте другой запрос или обновите данные, чтобы подтянуть свежие объявления.
                </p>
                <div className="mt-4 flex justify-center">
                  <button
                    onClick={onManualRefresh}
                    className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                  >
                    Обновить сейчас
                  </button>
                </div>
              </div>
            ) : (
              <div ref={gridRef} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((car, idx) => (
                  <div key={car.id} className="reveal" style={{ animationDelay: `${idx * 50}ms` }}>
                    <CarCard car={car} />
                  </div>
                ))}
              </div>
            )}
          </Container>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <Container className="py-8 text-sm text-slate-500">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>© {new Date().getFullYear()} Подбор авто • Encar</span>
            <span className="text-xs">Сделано как MVP: React + Tailwind + Express + Playwright + JSON + Cron</span>
          </div>
        </Container>
      </footer>
    </div>
  );
}

