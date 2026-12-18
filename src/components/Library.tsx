import { useMemo, useState } from 'react';
import { Plus, Search, SlidersHorizontal, Star, X } from 'lucide-react';
import { STATUS_LABEL, TYPE_LABEL } from '../lib/constants';
import { faDigits, faNum } from '../lib/format';
import { useApp } from '../lib/state';
import type { Title, TitleStatus } from '../lib/types';
import { Cover, EmptyState, ProgressBar, RatingBadge } from './bits';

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

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>کتابخانه</h1>
          <p className="page-sub">
            {hasAny
              ? `${faNum(snapshot.titles.length)} عنوان ثبت شده • ${faNum(snapshot.titles.filter((t) => t.type === 'movie').length)} فیلم و ${faNum(snapshot.titles.filter((t) => t.type === 'series').length)} سریال`
              : 'فیلم‌ها و سریال‌هایت را اینجا جمع کن'}
          </p>
        </div>
        <button type="button" className="btn btn-gold add-desktop" onClick={openAdd}>
          <Plus size={18} /> افزودن فیلم / سریال
        </button>
      </div>

      {!hasAny ? (
        <EmptyState
          icon={<span style={{ fontSize: 44 }}>🎬</span>}
          title="کتابخانه‌ات خالیه"
          text="اولین فیلم یا سریال رو اضافه کن تا ثبت تماشا و امتیاز گرفتن شروع بشه."
        >
          <button type="button" className="btn btn-gold btn-lg" onClick={openAdd}>
            <Plus size={18} /> افزودن به کتابخانه
          </button>
        </EmptyState>
      ) : (
        <>
          <div className="library-toolbar card">
            <div className="search-box">
              <Search size={17} className="search-icon" />
              <input
                className="search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جست‌وجوی اسم، ژانر یا سال..."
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
            <EmptyState icon={<Search size={34} />} title="چیزی پیدا نشد" text="فیلتر یا عبارت جست‌وجو را عوض کن.">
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
            <div className="cards-grid">
              {filtered.map((t) => (
                <article
                  key={t.id}
                  className="title-card card"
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
                  <div className="title-cover-wrap">
                    <Cover name={t.name} color={t.color} type={t.type} className="title-cover" />
                    <span className="badge-type">{TYPE_LABEL[t.type]}</span>
                    <RatingBadge rating={t.rating} />
                  </div>
                  <div className="title-body">
                    <h3 className="title-name" title={t.name}>
                      {t.name}
                    </h3>
                    <div className="title-meta">
                      {t.genre}
                      {t.year ? ` • ${faDigits(t.year)}` : ''}
                    </div>
                    {t.type === 'series' && (
                      <div className="title-progress">
                        <ProgressBar value={progressOf(t)} tone={t.status === 'completed' ? 'teal' : 'gold'} />
                        <span>
                          {faDigits(t.watched_episodes)} از {faDigits(t.episode_count)} قسمت
                        </span>
                      </div>
                    )}
                    <div className="title-foot">
                      <span className={`status-chip status-${t.status}`}>{STATUS_LABEL[t.status]}</span>
                      {t.rating > 0 && (
                        <span className="title-rating">
                          <Star size={13} fill="currentColor" strokeWidth={0} /> {faDigits(t.rating)}/۱۰
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
