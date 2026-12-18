import { CalendarClock, Check, Clapperboard, Flame, Info, Play, Plus, RotateCcw, Sparkles, Star, Tv } from 'lucide-react';
import { getNextEpisode } from '../lib/db';
import { faDate, faDayLabel, faDigits, faFullDate, faNum } from '../lib/format';
import { POINTS_EPISODE, POINTS_MOVIE, POINTS_REWATCH } from '../lib/level';
import { isOverdue, planWhenLabel, upcomingPlans } from '../lib/plan';
import { continueWatching, computeStreak } from '../lib/stats';
import { useApp } from '../lib/state';
import type { LogRow, PlannedEpisode, Title } from '../lib/types';
import { Cover, ProgressBar, SectionHeader } from './bits';

function logSentence(l: LogRow): string {
  if (l.kind === 'movie') return `فیلم «${l.title_name}» رو دیدی`;
  if (l.kind === 'rewatch') return `تماشای مجدد «${l.title_name}»`;
  const s = l.season_number != null ? `فصل ${faDigits(l.season_number)}، ` : '';
  return `${s}قسمت ${faDigits(l.episode_number ?? 0)} از «${l.title_name}»`;
}

export default function Dashboard() {
  const { snapshot, level, openTitle, openAdd, setTab, actions } = useApp();
  const { titles, logs, days } = snapshot;
  const streak = computeStreak(days);
  const watching = continueWatching(titles);
  const recent = logs.slice(0, 7);
  // Upcoming watch plans: whole titles and single scheduled episodes, earliest day first.
  const episodePlans = snapshot.plannedEpisodes;
  const titleById = new Map(titles.map((t) => [t.id, t]));
  type UpcomingEntry =
    | { kind: 'title'; day: string; title: Title }
    | { kind: 'episode'; day: string; ep: PlannedEpisode };
  const upcoming: UpcomingEntry[] = [
    ...upcomingPlans(titles, 4).map((t) => ({ kind: 'title' as const, day: t.plan_day ?? '', title: t })),
    ...episodePlans.slice(0, 4).map((ep) => ({ kind: 'episode' as const, day: ep.plan_day, ep })),
  ]
    .sort((a, b) => a.day.localeCompare(b.day) || (a.kind === b.kind ? 0 : a.kind === 'title' ? -1 : 1))
    .slice(0, 4);
  const plannedTotal = titles.filter((t) => !!t.plan_day).length + episodePlans.length;

  const moviesWatched = titles.filter((t) => t.type === 'movie' && t.watched === 1).length;
  const episodesWatched = titles.reduce((sum, t) => sum + (t.type === 'series' ? t.watched_episodes : 0), 0);
  const ratingAvg = (() => {
    const rated = titles.filter((t) => t.rating > 0);
    if (!rated.length) return '—';
    const avg = rated.reduce((s, t) => s + t.rating, 0) / rated.length;
    return faDigits(avg.toFixed(1));
  })();

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">{faFullDate(new Date().toISOString())}</span>
          <h1>داشبورد</h1>
          <p className="page-sub">امروز چی دیدی؟</p>
        </div>
        <button type="button" className="btn btn-ink add-desktop" onClick={openAdd}>
          <Plus size={18} /> افزودن فیلم / سریال
        </button>
      </div>

      {/* Membership ticket: level + streak + XP */}
      <section className="hero-ticket ticket" aria-label="وضعیت لِوِل">
        <div className="hero-stamp" aria-hidden="true">
          <span className="hero-stamp-emoji">{level.emoji}</span>
          <span className="hero-stamp-label">لِوِل {faDigits(level.level)}</span>
        </div>
        <div className="hero-body">
          <div className="hero-head">
            <div>
              <span className="eyebrow">کارت عضویت سینما • {level.title}</span>
              <h2 className="hero-title">لِوِل {faDigits(level.level)}</h2>
            </div>
            <div className="hero-chips">
              <span className="pill pill-gold">
                <Sparkles size={14} /> {faNum(snapshot.xp)} امتیاز کل
              </span>
              {streak > 0 && (
                <span className="pill pill-red">
                  <Flame size={14} /> {faNum(streak)} روز پیاپی
                </span>
              )}
            </div>
          </div>

          <div className="hero-meter">
            <div className="meter-row">
              <span>
                {faNum(Math.round(level.gainedInLevel))} از {faNum(level.span)} امتیاز این لِوِل
              </span>
              <span>{faNum(level.remaining)} امتیاز تا لِوِل {faDigits(level.level + 1)}</span>
            </div>
            <ProgressBar value={level.progress} tone="red" className="hero-progress" />
          </div>

          <div className="hero-rules">
            <span>
              <Clapperboard size={14} /> فیلم <b>+{faNum(POINTS_MOVIE)}</b>
            </span>
            <span>
              <Tv size={14} /> هر قسمت سریال <b>+{faNum(POINTS_EPISODE)}</b>
            </span>
            <span>
              <RotateCcw size={13} /> تماشای مجدد <b>+{faNum(POINTS_REWATCH)}</b>
            </span>
          </div>
        </div>
      </section>

      {titles.length === 0 ? (
        <section className="welcome-card card">
          <div className="welcome-art" aria-hidden="true">
            <div className="fan fan-red">🎬</div>
            <div className="fan fan-gold">🍿</div>
            <div className="fan fan-blue">📺</div>
          </div>
          <h2>به سینما لِوِل خوش اومدی!</h2>
          <p>
            فیلم‌ها و سریال‌هایی که می‌بینی رو اینجا ثبت کن، عکس پوسترشون رو بذار، برای دیدنشون برنامه بذار، به هر کدوم از ۱۰
            ستاره امتیاز بده و با هر فیلم و هر قسمت جدید امتیاز بگیر و لِوِل‌آپ شو.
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
            <span>🖼️ عکس پوستر برای هر عنوان</span>
            <span>🗓️ برنامه‌ریزی برای تماشا</span>
            <span>📺 قسمت‌بندی جدا برای هر فصل</span>
            <span>🏆 سیستم امتیاز و لِوِل</span>
          </div>
        </section>
      ) : (
        <>
          <section className="stat-grid">
            <div className="stat-card sc-red">
              <span className="stat-ico">
                <Clapperboard size={19} />
              </span>
              <div className="stat-num">{faNum(moviesWatched)}</div>
              <div className="stat-lbl">فیلم دیده‌شده</div>
            </div>
            <div className="stat-card sc-teal">
              <span className="stat-ico">
                <Tv size={19} />
              </span>
              <div className="stat-num">{faNum(episodesWatched)}</div>
              <div className="stat-lbl">قسمت دیده‌شده</div>
            </div>
            <div className="stat-card sc-blue">
              <span className="stat-ico">
                <Play size={19} />
              </span>
              <div className="stat-num">{faNum(watching.length)}</div>
              <div className="stat-lbl">سریال در حال تماشا</div>
            </div>
            <div className="stat-card sc-gold">
              <span className="stat-ico">
                <Star size={19} />
              </span>
              <div className="stat-num">{ratingAvg}</div>
              <div className="stat-lbl">میانگین امتیازها</div>
            </div>
          </section>

          {upcoming.length > 0 && (
            <section className="section">
              <SectionHeader
                title="برنامهٔ تماشا"
                action={
                  <button type="button" className="link-btn" onClick={() => setTab('plan')}>
                    <CalendarClock size={14} /> همهٔ برنامه‌ها ({faNum(plannedTotal)})
                  </button>
                }
              />
              <div className="plan-list">
                {upcoming.map((entry) => {
                  if (entry.kind === 'title') {
                    const t = entry.title;
                    const overdue = isOverdue(t.plan_day);
                    return (
                      <article key={t.id} className={`continue-card plan-card plan-mini ${overdue ? 'is-overdue' : ''}`}>
                        <Cover name={t.name} color={t.color} type={t.type} poster={t.poster} className="continue-poster" />
                        <div
                          className="continue-info plan-card-main"
                          role="button"
                          tabIndex={0}
                          onClick={() => openTitle(t.id)}
                          onKeyDown={(e) => {
                            if (e.target !== e.currentTarget) return;
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              openTitle(t.id);
                            }
                          }}
                        >
                          <div className="continue-top">
                            <h3>{t.name}</h3>
                            <span className={`plan-when ${overdue ? 'plan-when-overdue' : ''}`}>
                              <CalendarClock size={13} />
                              {planWhenLabel(t.plan_day ?? '', t.plan_time)}
                            </span>
                          </div>
                          <span className="plan-meta">
                            {t.type === 'movie' ? 'فیلم' : 'سریال'} • {t.genre}
                            {t.year ? ` • ${faDigits(t.year)}` : ''}
                          </span>
                        </div>
                        {t.type === 'movie' ? (
                          <button
                            type="button"
                            className="btn btn-red btn-sm plan-main-action"
                            onClick={() => actions.setMovieWatched(t.id, true)}
                          >
                            <Check size={14} /> دیدم
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-gold btn-sm plan-main-action"
                            onClick={() => openTitle(t.id)}
                          >
                            <Play size={14} fill="currentColor" /> تماشا
                          </button>
                        )}
                      </article>
                    );
                  }
                  const ep = entry.ep;
                  const t = titleById.get(ep.title_id);
                  if (!t) return null;
                  const overdue = isOverdue(ep.plan_day);
                  return (
                    <article
                      key={`ep-${ep.episode_id}`}
                      className={`continue-card plan-card plan-mini plan-ep-card ${overdue ? 'is-overdue' : ''}`}
                    >
                      <Cover name={t.name} color={t.color} type={t.type} poster={t.poster} className="continue-poster" />
                      <div
                        className="continue-info plan-card-main"
                        role="button"
                        tabIndex={0}
                        onClick={() => openTitle(t.id)}
                        onKeyDown={(e) => {
                          if (e.target !== e.currentTarget) return;
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openTitle(t.id);
                          }
                        }}
                      >
                        <div className="continue-top">
                          <h3>
                            {t.name}{' '}
                            <span className="plan-ep-tag">
                              فصل {faDigits(ep.season_number)} • قسمت {faDigits(ep.episode_number)}
                            </span>
                          </h3>
                          <span className={`plan-when ${overdue ? 'plan-when-overdue' : ''}`}>
                            <CalendarClock size={13} />
                            {planWhenLabel(ep.plan_day, null)}
                          </span>
                        </div>
                        <span className="plan-meta">
                          {ep.episode_name ?? `قسمت ${faDigits(ep.episode_number)} از فصل ${faDigits(ep.season_number)}`}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-red btn-sm plan-main-action"
                        onClick={() => actions.toggleEpisode(ep.episode_id, true)}
                      >
                        <Check size={14} /> دیدم
                      </button>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {watching.length > 0 && (
            <section className="section">
              <SectionHeader
                title="ادامهٔ تماشا"
                action={<span className="section-count">{faNum(watching.length)} سریال نیمه‌کاره</span>}
              />
              <div className="continue-list">
                {watching.map((t) => {
                  const next = getNextEpisode(t.id);
                  return (
                    <article
                      key={t.id}
                      className="continue-card"
                      role="button"
                      tabIndex={0}
                      onClick={() => openTitle(t.id)}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openTitle(t.id);
                        }
                      }}
                    >
                      <Cover name={t.name} color={t.color} type={t.type} poster={t.poster} className="continue-poster" />
                      <div className="continue-info">
                        <div className="continue-top">
                          <h3>{t.name}</h3>
                          {next ? (
                            <span className="ep-pill">
                              قسمت بعدی: فصل {faDigits(next.season_number)} • قسمت {faDigits(next.number)}
                            </span>
                          ) : (
                            <span className="ep-pill ep-pill-done">همهٔ قسمت‌ها دیده شده</span>
                          )}
                        </div>
                        <ProgressBar
                          value={t.episode_count ? t.watched_episodes / t.episode_count : 0}
                          tone="teal"
                        />
                        <span className="continue-count">
                          {faDigits(t.watched_episodes)} از {faDigits(t.episode_count)} قسمت دیده شده
                        </span>
                      </div>
                      {next && (
                        <button
                          type="button"
                          className="btn btn-red continue-watch"
                          onClick={(e) => {
                            e.stopPropagation();
                            actions.watchNext(t.id);
                          }}
                        >
                          <Play size={14} fill="currentColor" /> دیدم
                          <span className="btn-plus">+{faNum(POINTS_EPISODE)}</span>
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          <section className="section">
            <SectionHeader
              title="اخیراً"
              action={
                recent.length > 0 ? (
                  <span className="section-hint">
                    <Info size={13} /> آخرین فعالیت: {faDate(recent[0].created_at)}
                  </span>
                ) : undefined
              }
            />
            {recent.length === 0 ? (
              <div className="card muted-card">هنوز فعالیتی ثبت نشده — اولین قسمت یا فیلم رو «دیدم» کن!</div>
            ) : (
              <div className="recent-list card">
                {recent.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    className={`recent-row kind-${l.kind}`}
                    onClick={() => openTitle(l.title_id)}
                  >
                    <span className="recent-icon">
                      {l.kind === 'movie' ? (
                        <Clapperboard size={17} />
                      ) : l.kind === 'rewatch' ? (
                        <RotateCcw size={15} />
                      ) : (
                        <Tv size={17} />
                      )}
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
        </>
      )}
    </div>
  );
}
