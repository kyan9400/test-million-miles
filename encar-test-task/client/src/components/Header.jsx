import Container from './Container.jsx';

export default function Header({ totalCount }) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/70 backdrop-blur">
      <Container className="flex items-center justify-between py-3">
        <div className="flex items-center gap-3">
          <div className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-700 text-white shadow-sm ring-1 ring-white/40">
            <span className="text-sm font-semibold">AE</span>
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold text-slate-900">Подбор авто (Encar)</div>
            <div className="text-xs text-slate-500">Современная витрина • Ежедневное обновление</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden text-xs text-slate-500 sm:inline">Всего</span>
          <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-900 shadow-sm">
            {typeof totalCount === 'number' ? totalCount : '—'} авто
          </span>
        </div>
      </Container>
    </header>
  );
}

