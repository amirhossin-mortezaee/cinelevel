import { useRef, useState } from 'react';
import {
  Award,
  Check,
  Database,
  Download,
  Film,
  Flame,
  HardDrive,
  ListVideo,
  Sparkles,
  Star,
  Trash2,
  TrendingUp,
  Tv,
  Upload,
} from 'lucide-react';
import { STATUS_LABEL } from '../lib/constants';
import {
  faDayOfMonth,
  faDigits,
  faFullDate,
  faNum,
  faWeekdayShort,
  formatBytes,
  parseDayKey,
} from '../lib/format';
import { LEVEL_EMOJIS, LEVEL_TITLES, levelInfo, xpForLevel } from '../lib/level';
import { computeActivity, computeStreak, genreBreakdown, topRated } from '../lib/stats';
import { useApp } from '../lib/state';
import { ConfirmDialog, Cover, ProgressBar, SectionHeader } from './bits';

export default function Stats() {
  const { snapshot, level, actions, openTitle } = useApp();
  const { titles, logs, days, dbSize } = snapshot;
  const [confirmClear, setConfirmClear] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const todayRef = useRef(new Date());
  const todayKey = (() => {
    const d = todayRef.current;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();

  const activity = computeActivity(logs, 14);
  const maxXp = Math.max(1, ...activity.map((a) => a.xp));
  const genres = genreBreakdown(titles);
  const maxGenre = Math.max(1, ...(genres.length ? genres.map((g) => g.count) : [1]));
  const totalEngaged = genres.reduce((s, g) => s + g.count, 0);
  const top = topRated(titles, 5);
  const streak = computeStreak(days);

  const movies = titles.filter((t) => t.type === 'movie');
  const series = titles.filter((t) => t.type === 'series');
  const moviesWatched = movies.filter((t) => t.watched === 1).length;
  const seriesWatching = series.filter((t) => t.status === 'watching').length;
  const seriesCompleted = series.filter((t) => t.status === 'completed').length;
  const planned = titles.filter((t) => t.status === 'planned').length;
  const episodesWatched = series.reduce((s, t) => s + t.watched_episodes, 0);
  const totalWatchedItems = moviesWatched + episodesWatched;
  const ratedCount = titles.filter((t) => t.rating > 0).length;

  const onPickFile = async (file: File | undefined) => {
    if (!file) return;
    const buf = await file.arrayBuffer();
    await actions.importDb(new Uint8Array(buf));
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">آمار و دستاوردها</span>
          <h1>کارنامهٔ سینمایی</h1>
          <p className="page-sub">هر چی دیده‌ای، امتیاز داده‌ای و ساخته‌ای اینجا خلاصه شده.</p>
        </div>
      </div>

      {/* Level summary strip */}
      <section className="level-strip card">
        <div className="level-strip-id">
          <span className="level-strip-emoji" aria-hidden="true">
            {level.emoji}
          </span>
          <div>
            <span className="eyebrow">لِوِل {faDigits(level.level)}</span>
            <strong>{level.title}</strong>
          </div>
        </div>
        <div className="level-strip-meter">
          <ProgressBar value={level.progress} tone="red" />
          <div className="level-strip-meta">
            <span>
              {faNum(level.xp)} امتیاز • {faNum(Math.round(level.gainedInLevel))} از {faNum(level.span)} در این لِوِل
            </span>
            <span>{faNum(level.remaining)} امتیاز تا لِوِل {faDigits(level.level + 1)}</span>
          </div>
        </div>
        <div className="level-strip-chips">
          <span className="pill pill-gold">
            <Sparkles size={14} /> {faNum(level.xp)} امتیاز
          </span>
          <span className="pill pill-red">
            <Flame size={14} /> {faNum(streak)} روز پیاپی
          </span>
        </div>
      </section>

      <div className="stats-grid">
        {/* Activity */}
        <section className="card stats-card span-2">
          <SectionHeader
            title="فعالیت ۱۴ روز اخیر"
            action={
              <span className="section-hint">
                <TrendingUp size={14} /> مجموع {faNum(activity.reduce((s, a) => s + a.xp, 0))} امتیاز
              </span>
            }
          />
          <div className="chart" role="img" aria-label="نمودار امتیاز ۱۴ روز اخیر">
            {activity.map((d) => {
              const h = d.xp > 0 ? Math.max(8, (d.xp / maxXp) * 100) : 0;
              return (
                <div
                  key={d.key}
                  className={`chart-col ${d.key === todayKey ? 'today' : ''} ${d.xp > 0 ? 'has-xp' : ''}`}
                  title={`${faFullDate(parseDayKey(d.key).toISOString())} — ${faNum(d.xp)} امتیاز`}
                >
                  <span className="chart-xp">{d.xp > 0 ? faDigits(d.xp) : ''}</span>
                  <div className="chart-track">
                    <div className="chart-bar" style={{ height: `${h}%` }} />
                  </div>
                  <span className="chart-label">{faDayOfMonth(d.key)}</span>
                  <span className="chart-week">{faWeekdayShort(d.key)}</span>
                </div>
              );
            })}
          </div>
          <div className="chart-legend">
            <span>
              <i className="legend-sq today" /> امروز
            </span>
            <span>
              <i className="legend-sq" /> امتیاز روزانه (XP)
            </span>
          </div>
        </section>

        {/* Genre */}
        <section className="card stats-card">
          <SectionHeader title="ژانرهای محبوب تو" />
          {genres.length === 0 ? (
            <div className="stats-empty">هنوز چیزی ندیدی که بخوایم ژانرهات رو حساب کنیم.</div>
          ) : (
            <div className="genre-list">
              {genres.slice(0, 7).map((g, i) => (
                <div key={g.genre} className="genre-row">
                  <span className="genre-rank">{faDigits(i + 1)}</span>
                  <span className="genre-name">{g.genre}</span>
                  <div className="genre-track">
                    <div
                      className={`genre-fill gf-${i % 5}`}
                      style={{ width: `${Math.max(6, (g.count / maxGenre) * 100)}%` }}
                    />
                  </div>
                  <span className="genre-count">
                    {faNum(g.count)}{' '}
                    <em>({faDigits(Math.round((g.count / Math.max(1, totalEngaged)) * 100))}٪)</em>
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Library status */}
        <section className="card stats-card">
          <SectionHeader title="وضعیت کتابخانه" />
          <div className="status-grid">
            <div className="status-tile">
              <Film size={17} />
              <strong>{faNum(moviesWatched)}</strong>
              <span>فیلم دیده‌شده</span>
            </div>
            <div className="status-tile">
              <ListVideo size={17} />
              <strong>{faNum(episodesWatched)}</strong>
              <span>قسمت دیده‌شده</span>
            </div>
            <div className="status-tile">
              <Tv size={17} />
              <strong>{faNum(seriesWatching)}</strong>
              <span>سریال در حال تماشا</span>
            </div>
            <div className="status-tile">
              <Check size={17} />
              <strong>{faNum(seriesCompleted)}</strong>
              <span>سریال تمام‌شده</span>
            </div>
          </div>
          <div className="library-summary">
            <div>
              <span>کل عنوان‌ها</span>
              <strong>{faNum(titles.length)}</strong>
            </div>
            <div>
              <span>در لیست انتظار</span>
              <strong>{faNum(planned)}</strong>
            </div>
            <div>
              <span>امتیازداده‌شده</span>
              <strong>{faNum(ratedCount)}</strong>
            </div>
            <div>
              <span>مجموع آیتم‌های دیده‌شده</span>
              <strong>{faNum(totalWatchedItems)}</strong>
            </div>
          </div>
        </section>

        {/* Top rated */}
        <section className="card stats-card">
          <SectionHeader title="بهترین‌های تو" />
          {top.length === 0 ? (
            <div className="stats-empty">هنوز به چیزی امتیاز ندادی. از صفحهٔ هر عنوان بهش ستاره بده!</div>
          ) : (
            <div className="top-list">
              {top.map((t, i) => (
                <button key={t.id} type="button" className="top-row" onClick={() => openTitle(t.id)}>
                  <span className={`top-rank r${i + 1}`}>{faDigits(i + 1)}</span>
                  <Cover name={t.name} color={t.color} type={t.type} poster={t.poster} className="top-cover" />
                  <span className="top-info">
                    <span className="top-name">{t.name}</span>
                    <span className="top-meta">
                      {t.genre} • {STATUS_LABEL[t.status]}
                    </span>
                  </span>
                  <span className="top-score">
                    <Star size={13} fill="currentColor" strokeWidth={0} /> {faDigits(t.rating)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Level ladder */}
        <section className="card stats-card">
          <SectionHeader title="نردبان لِوِل‌ها" action={<Award size={18} />} />
          <div className="ladder">
            {LEVEL_TITLES.map((lvlTitle, idx) => {
              const l = idx + 1;
              const reached = level.level >= l;
              const current = level.level === l;
              return (
                <div key={l} className={`ladder-row ${reached ? 'reached' : ''} ${current ? 'current' : ''}`}>
                  <span className="ladder-emoji">{LEVEL_EMOJIS[idx]}</span>
                  <span className="ladder-level">لِوِل {faDigits(l)}</span>
                  <span className="ladder-title">{lvlTitle}</span>
                  <span className="ladder-xp">{l === 1 ? 'از ۰ امتیاز' : `از ${faNum(xpForLevel(l))} امتیاز`}</span>
                  {reached && <Check size={15} className="ladder-check" />}
                </div>
              );
            })}
          </div>
          {level.level > LEVEL_TITLES.length && (
            <p className="ladder-note">
              لِوِل فعلی تو {faDigits(level.level)} ـه! {levelInfo(xpForLevel(level.level)).emoji} بالاتر از نردبان هم می‌شه رفت.
            </p>
          )}
        </section>

        {/* Backup & database */}
        <section className="card stats-card span-all">
          <SectionHeader title="دیتابیس و پشتیبان‌گیری" action={<Database size={17} />} />
          <div className="backup-grid">
            <div className="backup-info">
              <div className="backup-badges">
                <span className="backup-badge">
                  <HardDrive size={14} /> SQLite لوکال
                </span>
                <span className="backup-badge">{faNum(logs.length)} رکورد تماشا</span>
                <span className="backup-badge">{formatBytes(dbSize)}</span>
              </div>
              <p>
                همهٔ داده‌ها — از جمله عکس‌های پوستر و قسمت‌های هر فصل — در یک دیتابیس واقعی SQLite روی همین دستگاه ذخیره
                می‌شن؛ بدون سرور و بدون حساب کاربری. با دکمه‌های روبه‌رو می‌تونی یه فایل <code>.sqlite</code> پشتیبان بگیری یا
                پشتیبان قبلی رو برگردونی.
              </p>
            </div>
            <div className="backup-actions">
              <button type="button" className="btn btn-gold" onClick={actions.exportDb}>
                <Download size={17} /> دریافت فایل پشتیبان (.sqlite)
              </button>
              <button type="button" className="btn btn-soft" onClick={() => fileRef.current?.click()}>
                <Upload size={17} /> بازیابی از فایل پشتیبان
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".sqlite,.sqlite3,.db,application/octet-stream,application/x-sqlite3"
                className="visually-hidden"
                onChange={(e) => onPickFile(e.target.files?.[0])}
              />
            </div>
          </div>
          <div className="danger-zone">
            <button type="button" className="btn btn-danger-ghost btn-sm" onClick={() => setConfirmClear(true)}>
              <Trash2 size={14} /> پاک کردن همهٔ داده‌ها
            </button>
          </div>
        </section>
      </div>

      {confirmClear && (
        <ConfirmDialog
          title="پاک کردن همهٔ داده‌ها"
          message={
            <p>
              همهٔ فیلم‌ها، سریال‌ها، قسمت‌ها، عکس‌ها، امتیازها و تاریخچهٔ تماشا حذف می‌شن و لِوِلت به ۱ برمی‌گرده. این کار
              برگشت‌پذیر نیست — اگه لازم داری اول پشتیبان بگیر.
            </p>
          }
          confirmLabel="بله، همه‌چیز پاک بشه"
          danger
          onConfirm={() => {
            setConfirmClear(false);
            actions.clearAll();
          }}
          onClose={() => setConfirmClear(false)}
        />
      )}
    </div>
  );
}
