function translateKoBrandToRu(brand) {
  const b = String(brand || '').trim();
  const map = {
    '현대': 'Хёндэ',
    '기아': 'Киа',
    '제네시스': 'Дженезис',
    '르노코리아': 'Рено (Корея)',
    '르노': 'Рено',
    '쌍용': 'СсангЙонг',
    'KG모빌리티': 'KG Mobility',
    '쉐보레': 'Шевроле',
    '대우': 'Дэу',
    '삼성': 'Самсунг',
  };
  return map[b] || b;
}

function normalizeBrandModel(car) {
  const brand = translateKoBrandToRu(car?.brand);
  const model = String(car?.model || '').trim();

  // Filter out noisy promo tokens that sometimes appear in list pages.
  const noisy = ['진단+', '진단++', '믿고'];
  const cleanBrand = noisy.includes(brand) ? '' : brand;
  const cleanModel = noisy.includes(model) ? '' : model;

  return { brand: cleanBrand, model: cleanModel };
}

function formatTitle(car) {
  const { brand, model } = normalizeBrandModel(car);
  const name = [brand, model].filter(Boolean).join(' ');
  return name || 'Автомобиль';
}

function safeText(v, fallback = '—') {
  const s = String(v || '').trim();
  return s ? s : fallback;
}

function placeholderImage(title) {
  const t = encodeURIComponent(title);
  // Simple inline-friendly placeholder (no extra dependency).
  return `https://placehold.co/800x500/f1f5f9/0f172a?text=${t}`;
}

export default function CarCard({ car }) {
  const title = formatTitle(car);
  const img = car?.image ? car.image : placeholderImage(title);
  const year = safeText(car?.year, '—');
  const mileage = safeText(car?.mileage, '—');
  const price = safeText(car?.price, 'Цена по запросу');
  const sourceUrl = car?.sourceUrl || '#';

  return (
    <article className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card transition will-change-transform hover:-translate-y-1 hover:shadow-xl">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
        <img
          src={img}
          alt={title}
          loading="lazy"
          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.05]"
          onError={(e) => {
            e.currentTarget.src = placeholderImage(title);
          }}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-black/0 to-transparent" />
        <div className="pointer-events-none absolute left-3 top-3 inline-flex items-center rounded-full bg-white/85 px-2.5 py-1 text-[11px] font-medium text-slate-900 backdrop-blur shadow-sm ring-1 ring-black/5">
          <span className="mr-1.5 inline-block size-1.5 rounded-full bg-emerald-500" />
          Выгодное предложение
        </div>
      </div>

      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-semibold leading-5 text-slate-900">{title}</h3>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span className="inline-flex items-center rounded-full bg-slate-50 px-2 py-1 ring-1 ring-slate-200">
                <span className="mr-1 text-slate-500">Год:</span>
                <span className="font-medium text-slate-900">{year}</span>
              </span>
              <span className="inline-flex items-center rounded-full bg-slate-50 px-2 py-1 ring-1 ring-slate-200">
                <span className="mr-1 text-slate-500">Пробег:</span>
                <span className="font-medium text-slate-900">{mileage}</span>
              </span>
            </div>
          </div>

          <div className="shrink-0 text-right">
            <div className="text-xs text-slate-500">Цена</div>
            <div className="mt-0.5 text-lg font-semibold tracking-tight text-slate-900">
              {price}
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <a
            href={sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:from-indigo-500 hover:to-fuchsia-500 hover:shadow-md active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:ring-offset-2"
          >
            Смотреть детали
          </a>
          <span className="text-xs text-slate-500">Источник: Encar</span>
        </div>
      </div>
    </article>
  );
}

