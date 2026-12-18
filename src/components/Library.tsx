import { useMemo, useState } from 'react';
import { CalendarClock, Plus, Search, SlidersHorizontal, Star, X } from 'lucide-react';
import { STATUS_LABEL } from '../lib/constants';
import { faDigits, faNum } from '../lib/format';
import { isOverdue, planWhenLabel } from '../lib/plan';
import { useApp } from '../lib/state';
import type { PlannedEpisode, Title, TitleStatus } from '../lib/types';
import { Cover, EmptyState, ProgressBar } from './bits';
import PlanModal from './PlanModal';

type Filter = 'all' | 'movie' | 'series' | 'watching' | 'completed' | 'planned';
type Sort = 'newest' | 'rating' | 'name' | 'progress';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'همه' },
  { key: 'movie', label: 'فیلم‌ها' },
  { key: 'series', label: 'سریال‌ها' },
  { key: 'watching', label: 'در حال تماشا' },
  { key: 'completed', label: 'تمام‌شده' },
  { key: 'planned', label: 'می‌خوام ببینم' },
];

function matchesFilter(t: Title, f: Filter): boolean {
  switch (f) {
    case 'all':
      return true;
    case 'movie':
      return t.type === 'movie';
    case 'series':
      return t.type === 'series';
    default:
      return t.status === (f as TitleStatus);
  }
}

function progressOf(t: Title): number {
  if (t.type === 'movie') return t.watched ? 1 : 0;
  return t.episode_count ? t.watched_episodes / t.episode_count : 0;
}

export default function Library() {
  const { snapshot, openTitle, openAdd } = useApp();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('newest');
  const [planId, setPlanId] = useState<number | null>(null);
  const planning = planId != null ? (snapshot.titles.find((t) => t.id === planId) ?? null) : null;

  // Next scheduled episode per series (snapshot.plannedEpisodes is already sorted by day).
  const nextEpPlan = useMemo(() => {
    const map = new Map<number, PlannedEpisode>();
    for (const p of snapshot.plannedEpisodes) if (!map.has(p.title_id)) map.set(p.title_id, p);
    return map;
  }, [snapshot.plannedEpisodes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = snapshot.titles.filter((t) => {
      if (!matchesFilter(t, filter)) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.genre.toLowerCase().includes(q) ||
        String(t.year ?? '').includes(q)
      );
    });
    const sorted = [...list];
    switch (sort) {
      case 'rating':
        sorted.sort((a, b) => b.rating - a.rating || (b.year ?? 0) - (a.year ?? 0));
        break;
      case 'name':
        sorted.sort((a, b) => a.name.localeCompare(b.name, 'fa'));
        break;
      case 'progress':
        sorted.sort((a, b) => progressOf(b) - progressOf(a));
        break;
      default:
        sorted.sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id);
    }
    return sorted;
  }, [snapshot.titles, query, filter, sort]);

  const hasAny = snapshot.titles.length > 0;
  const moviesCount = snapshot.titles.filter((t) => t.type === 'movie').length;
  const seriesCount = snapshot.titles.filter((t) => t.type === 'series').length;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">قفسهٔ شخصی</span>
          <h1>کتابخانه</h1>
          <p className="page-sub">
            {hasAny
              ? `${faNum(snapshot.titles.length)} عنوان • ${faNum(moviesCount)} فیلم و ${faNum(seriesCount)} سریال`
              : 'فیلم‌ها و سریال‌هایت را اینجا جمع کن'}
          </p>
        </div>
        <button type="button" className="btn btn-ink add-desktop" onClick={openAdd}>
          <Plus size={18} /> افزودن فیلم / سریال
        </button>
      </div>

      {!hasAny ? (
        <EmptyState
          icon={<span style={{ fontSize: 38 }}>🎬</span>}
          title="کتابخانه‌ات خالیه"
          text="اولین فیلم یا سریال رو اضافه کن؛ می‌تونی عکس پوسترش رو هم بذاری و قسمت‌های هر فصل رو جدا مشخص کنی."
        >
          <button type="button" className="btn btn-gold btn-lg" onClick={openAdd}>
            <Plus size={18} /> افزودن به کتابخانه
          </button>
        </EmptyState>
      ) : (
        <>
          <div className="lib-toolbar">
            <div className="search-box">
              <Search size={17} className="search-icon" />
              <input
                className="search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جست‌وجوی اسم، ژانر یا سال…"
                aria-label="جست‌وجو در کتابخانه"
              />
              {query && (
                <button type="button" className="search-clear" onClick={() => setQuery('')} aria-label="پاک کردن جست‌وجو">
                  <X size={15} />
                </button>
              )}
            </div>
            <div className="sort-box">
              <SlidersHorizontal size={15} />
              <select
                className="sort-select"
                value={sort}
                onChange={(e) => setSort(e.target.value as Sort)}
                aria-label="مرتب‌سازی"
              >
                <option value="newest">جدیدترین</option>
                <option value="rating">بیشترین امتیاز</option>
                <option value="progress">بیشترین پیشرفت</option>
                <option value="name">حروف الفبا</option>
              </select>
            </div>
          </div>

          <div className="filter-chips" role="tablist" aria-label="فیلتر کتابخانه">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                role="tab"
                aria-selected={filter === f.key}
                className={`filter-chip ${filter === f.key ? 'active' : ''}`}
                onClick={() => setFilter(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <EmptyState icon={<Search size={32} />} title="چیزی پیدا نشد" text="فیلتر یا عبارت جست‌وجو را عوض کن.">
              <button
                type="button"
                className="btn btn-soft"
                onClick={() => {
                  setQuery('');
                  setFilter('all');
                }}
              >
                نمایش همه
              </button>
            </EmptyState>
          ) : (
            <div className="poster-grid">
              {filtered.map((t) => {
                const nextEp = t.plan_day ? undefined : nextEpPlan.get(t.id);
                return (
                <article
                  key={t.id}
                  className="poster-card"
                  role="button"
                  tabIndex={0}
                  onClick={() => openTitle(t.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openTitle(t.id);
                    }
                  }}
                >
                  <div className="poster-frame">
                    <Cover name={t.name} color={t.color} type={t.type} poster={t.poster} className="poster-img" />
                    <span className="poster-type">{t.type === 'movie' ? 'فیلم' : 'سریال'}</span>
                    {t.rating > 0 && (
                      <span className="poster-rating" title={`امتیاز ${faDigits(t.rating)} از ۱۰`}>
                        <Star size={12} fill="currentColor" strokeWidth={0} /> {faDigits(t.rating)}
                      </span>
                    )}
                  </div>
                  <div className="poster-body">
                    <h3 className="poster-name" title={t.name}>
                      {t.name}
                    </h3>
                    <div className="poster-meta">
                      {t.genre}
                      {t.year ? ` • ${faDigits(t.year)}` : ''}
                    </div>
                    {t.type === 'series' && (
                      <div className="poster-progress">
                        <ProgressBar value={progressOf(t)} tone={t.status === 'completed' ? 'teal' : 'gold'} />
                        <span>
                          {faDigits(t.watched_episodes)} از {faDigits(t.episode_count)} قسمت
                        </span>
                      </div>
                    )}
                    {t.plan_day ? (
                      <span className={`poster-plan ${isOverdue(t.plan_day) ? 'is-overdue' : ''}`}>
                        <CalendarClock size={12} /> {planWhenLabel(t.plan_day, t.plan_time)}
                      </span>
                    ) : nextEp ? (
                      <span className={`poster-plan ${isOverdue(nextEp.plan_day) ? 'is-overdue' : ''}`}>
                        <CalendarClock size={12} /> قسمت {faDigits(nextEp.episode_number)} •{' '}
                        {planWhenLabel(nextEp.plan_day, null)}
                      </span>
                    ) : null}
                    <div className="poster-foot">
                      <span className={`status-chip status-${t.status}`}>{STATUS_LABEL[t.status]}</span>
                      <button
                        type="button"
                        className={`poster-plan-btn ${t.plan_day || nextEp ? 'has-plan' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setPlanId(t.id);
                        }}
                        aria-label={t.plan_day ? `تغییر برنامهٔ ${t.name}` : `برنامه‌ریزی برای ${t.name}`}
                        title={t.plan_day ? 'تغییر برنامه' : 'برنامه‌ریزی برای تماشا'}
                      >
                        <CalendarClock size={14} />
                        <span>برنامه</span>
                      </button>
                    </div>
                  </div>
                </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {planning && <PlanModal key={planning.id} title={planning} onClose={() => setPlanId(null)} />}
    </div>
  );
}
