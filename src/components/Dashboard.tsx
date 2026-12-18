import { Clapperboard, Flame, Info, Play, Plus, RotateCcw, Sparkles, Star, Tv } from 'lucide-react';
import { getNextEpisode } from '../lib/db';
import { faDate, faDayLabel, faDigits, faFullDate, faNum } from '../lib/format';
import { POINTS_EPISODE, POINTS_MOVIE } from '../lib/level';
import { continueWatching, computeStreak } from '../lib/stats';
import { useApp } from '../lib/state';
import type { LogRow } from '../lib/types';
import { Cover, ProgressBar, SectionHeader } from './bits';

function logSentence(l: LogRow): string {
  if (l.kind === 'movie') return `فیلم «${l.title_name}» رو دیدی`;
  if (l.kind === 'rewatch') return `تماشای مجدد «${l.title_name}»`;
  const s = l.season_number != null ? `فصل ${faDigits(l.season_number)}، ` : '';
  return `${s}قسمت ${faDigits(l.episode_number ?? 0)} از «${l.title_name}»`;
}

export default function Dashboard() {
  const { snapshot, level, openTitle, openAdd, actions } = useApp();
  const { titles, logs, days } = snapshot;
  const streak = computeStreak(days);
  const watching = continueWatching(titles);
  const recent = logs.slice(0, 7);

  const moviesWatched = titles.filter((t) => t.type === 'movie' && t.watched === 1).length;
  const episodesWatched = titles.reduce((sum, t) => sum + (t.type === 'series' ? t.watched_episodes : 0), 0);
  const ratingAvg = (() => {
    const rated = titles.filter((t) => t.rating > 0);
    if (!rated.length) return '—';
    const avg = rated.reduce((s, t) => s + t.rating, 0) / rated.length;
    return `${faDigits(avg.toFixed(1))}`;
  })();

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>داشبورد</h1>
          <p className="page-sub">{faFullDate(new Date().toISOString())} • امروز چی دیدی؟</p>
        </div>
        <button type="button" className="btn btn-gold add-desktop" onClick={openAdd}>
          <Plus size={18} /> افزودن فیلم / سریال
        </button>
      </div>

      {/* Level hero */}
      <section className="hero card" aria-label="وضعیت لِوِل">
        <div className="hero-ring">
          <svg viewBox="0 0 120 120" className="ring" aria-hidden="true">
            <defs>
              <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#fff0bf" />
                <stop offset="0.45" stopColor="#ffb347" />
                <stop offset="1" stopColor="#a78bfa" />
              </linearGradient>
            </defs>
            <circle cx="60" cy="60" r="52" className="ring-bg" />
            <circle
              cx="60"
              cy="60"
              r="52"
              className="ring-fg"
              strokeDasharray={`${(level.progress * 326.73).toFixed(1)} 326.73`}
              transform="rotate(-90 60 60)"
            />
          </svg>
          <div className="hero-ring-inner">
            <span className="hero-emoji">{level.emoji}</span>
            <span className="hero-level-num">{faDigits(level.level)}</span>
            <span className="hero-level-word">لِوِل</span>
          </div>
        </div>
        <div className="hero-main">
          <div className="hero-top">
            <div>
              <div className="hero-kicker">لِوِل {faDigits(level.level)}</div>
              <h2 className="hero-title">{level.title}</h2>
            </div>
            <div className="hero-chips">
              <span className="chip chip-gold">
                <Sparkles size={14} /> {faNum(snapshot.xp)} امتیاز کل
              </span>
              {streak > 0 && (
                <span className="chip chip-flame">
                  <Flame size={14} /> {faNum(streak)} روز پیاپی
                </span>
              )}
            </div>
          </div>
          <ProgressBar value={level.progress} className="hero-progress" />
          <div className="hero-bottom">
            <span>
              {faNum(Math.round(level.gainedInLevel))} از {faNum(level.span)} امتیاز تا لِوِل {faDigits(level.level + 1)}
            </span>
            <span className="hero-remain">{faNum(level.remaining)} امتیاز باقی مونده</span>
          </div>
          <p className="hero-hint">
            <Info size={13} /> هر فیلم {faNum(POINTS_MOVIE)}+ امتیاز • هر قسمت سریال {faNum(POINTS_EPISODE)}+ امتیاز • تماشای مجدد فیلم{' '}
            {faNum(15)}+ امتیاز
          </p>
        </div>
      </section>

      {titles.length === 0 ? (
        <section className="welcome card">
          <div className="welcome-art" aria-hidden="true">
            <div className="welcome-ring r1" />
            <div className="welcome-ring r2" />
            <div className="welcome-emoji">🎬</div>
          </div>
          <h2>به سینما لِوِل خوش اومدی!</h2>
          <p>
            فیلم‌ها و سریال‌هایی که می‌بینی رو اینجا ثبت کن، به هر کدوم از ۱۰ ستاره امتیاز بده و با هر فیلم و هر قسمت جدید، امتیاز
            بگیر و لِوِل‌آپ شو.
          </p>
          <div className="welcome-actions">
            <button type="button" className="btn btn-gold btn-lg" onClick={openAdd}>
              <Plus size={18} /> افزودن اولین فیلم / سریال
            </button>
            <button type="button" className="btn btn-soft btn-lg" onClick={() => actions.seedDemo()}>
              <Sparkles size={17} /> نمایش با دادهٔ نمونه
            </button>
          </div>
          <div className="welcome-features">
            <span>💾 دیتابیس SQLite لوکال</span>
            <span>📺 ثبت قسمت‌به‌قسمت سریال‌ها</span>
            <span>🏆 سیستم امتیاز و لِوِل</span>
            <span>📱 ویندوز و موبایل</span>
          </div>
        </section>
      ) : (
        <>
          <section className="stat-grid">
            <div className="stat-card card stat-orange">
              <div className="stat-icon tone-orange">
                <Clapperboard size={20} />
              </div>
              <div>
                <div className="stat-value">{faNum(moviesWatched)}</div>
                <div className="stat-label">فیلم دیده‌شده</div>
              </div>
            </div>
            <div className="stat-card card stat-teal">
              <div className="stat-icon tone-teal">
                <Tv size={20} />
              </div>
              <div>
                <div className="stat-value">{faNum(episodesWatched)}</div>
                <div className="stat-label">قسمت دیده‌شده</div>
              </div>
            </div>
            <div className="stat-card card stat-violet">
              <div className="stat-icon tone-violet">
                <Play size={20} />
              </div>
              <div>
                <div className="stat-value">{faNum(watching.length)}</div>
                <div className="stat-label">سریال در حال تماشا</div>
              </div>
            </div>
            <div className="stat-card card stat-gold">
              <div className="stat-icon tone-gold">
                <Star size={20} />
              </div>
              <div>
                <div className="stat-value">{ratingAvg}</div>
                <div className="stat-label">میانگین امتیازها</div>
              </div>
            </div>
          </section>

          {watching.length > 0 && (
            <section className="section">
              <SectionHeader title="ادامهٔ تماشا" />
              <div className="continue-grid">
                {watching.map((t) => {
                  const next = getNextEpisode(t.id);
                  return (
                    <div
                      key={t.id}
                      className="continue-card card"
                      role="button"
                      tabIndex={0}
                      onClick={() => openTitle(t.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') openTitle(t.id);
                      }}
                    >
                      <Cover name={t.name} color={t.color} type={t.type} className="continue-cover" />
                      <div className="continue-info">
                        <div className="continue-name">{t.name}</div>
                        <div className="continue-next">
                          {next
                            ? `قسمت بعدی: فصل ${faDigits(next.season_number)}، قسمت ${faDigits(next.number)}`
                            : 'همهٔ قسمت‌ها دیده شده'}
                        </div>
                        <ProgressBar
                          value={t.episode_count ? t.watched_episodes / t.episode_count : 0}
                          tone="teal"
                        />
                        <div className="continue-count">
                          {faDigits(t.watched_episodes)} از {faDigits(t.episode_count)} قسمت
                        </div>
                      </div>
                      {next && (
                        <button
                          type="button"
                          className="btn btn-gold btn-sm continue-watch"
                          onClick={(e) => {
                            e.stopPropagation();
                            actions.watchNext(t.id);
                          }}
                        >
                          <Play size={14} fill="currentColor" /> دیدم
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section className="section">
            <SectionHeader title="اخیراً" />
            {recent.length === 0 ? (
              <div className="card muted-card">هنوز فعالیتی ثبت نشده — اولین قسمت یا فیلم رو «دیدم» کن!</div>
            ) : (
              <div className="recent-list card">
                {recent.map((l) => (
                  <button key={l.id} type="button" className={`recent-row kind-${l.kind}`} onClick={() => openTitle(l.title_id)}>
                    <span className="recent-icon">
                      {l.kind === 'movie' ? <Clapperboard size={17} /> : l.kind === 'rewatch' ? <RotateCcw size={16} /> : <Tv size={17} />}
                    </span>
                    <span className="recent-text">
                      <span className="recent-title">{logSentence(l)}</span>
                      <span className="recent-time">{faDayLabel(l.day)}</span>
                    </span>
                    <span className="recent-points">+{faNum(l.points)}</span>
                  </button>
                ))}
              </div>
            )}
          </section>
          <p className="dashboard-foot">آخرین فعالیت‌ها: {recent.length ? faDate(recent[0].created_at) : '—'}</p>
        </>
      )}
    </div>
  );
}
