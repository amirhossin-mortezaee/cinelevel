import { useState } from 'react';
import { CalendarClock, CalendarPlus, Check, Pencil, Play, Plus, X } from 'lucide-react';
import { dayKey, faDigits, faNum } from '../lib/format';
import { isOverdue, PLAN_BUCKETS, planBucket, planWhenLabel, sortPlanned, type PlanBucketKey } from '../lib/plan';
import { POINTS_EPISODE, POINTS_MOVIE } from '../lib/level';
import { useApp } from '../lib/state';
import type { PlannedEpisode, Title } from '../lib/types';
import { Cover, EmptyState, SectionHeader } from './bits';
import EpisodePlanModal from './EpisodePlanModal';
import PlanModal from './PlanModal';

interface DayGroup {
  key: PlanBucketKey;
  label: string;
  titles: Title[];
  episodes: PlannedEpisode[];
}

export default function Plan() {
  const { snapshot, openTitle, openAdd, setTab, actions } = useApp();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [epEditing, setEpEditing] = useState<PlannedEpisode | null>(null);

  const today = dayKey();
  const titlePlans = sortPlanned(snapshot.titles);
  const episodePlans = snapshot.plannedEpisodes;
  const titleById = new Map(snapshot.titles.map((t) => [t.id, t]));
  const plannedTitleIds = new Set(episodePlans.map((p) => p.title_id));
  const totalPlanned = titlePlans.length + episodePlans.length;

  // Titles and single episodes share the same day buckets, so each section is one "watch list".
  const groups: DayGroup[] = PLAN_BUCKETS.map((b) => ({ key: b.key, label: b.label, titles: [], episodes: [] }));
  const groupByKey = new Map(groups.map((g) => [g.key, g]));
  for (const t of titlePlans) groupByKey.get(planBucket(t.plan_day ?? '', today))!.titles.push(t);
  for (const p of episodePlans) groupByKey.get(planBucket(p.plan_day, today))!.episodes.push(p);
  const visibleGroups = groups.filter((g) => g.titles.length + g.episodes.length > 0);

  const unscheduled = snapshot.titles.filter(
    (t) => !t.plan_day && !plannedTitleIds.has(t.id) && (t.status === 'planned' || t.status === 'watching'),
  );
  const editing = editingId != null ? (snapshot.titles.find((t) => t.id === editingId) ?? null) : null;

  const subtitleParts: string[] = [];
  if (titlePlans.length > 0) subtitleParts.push(`${faNum(titlePlans.length)} عنوان`);
  if (episodePlans.length > 0) subtitleParts.push(`${faNum(episodePlans.length)} قسمت`);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">تقویم تماشا</span>
          <h1>برنامهٔ تماشا</h1>
          <p className="page-sub">
            {totalPlanned > 0
              ? `${subtitleParts.join(' و ')} برای دیدن وقت‌گذاری شده`
              : 'برای فیلم‌ها و سریال‌هایت روز و ساعت تماشا مشخص کن'}
          </p>
        </div>
        <button type="button" className="btn btn-ink add-desktop" onClick={openAdd}>
          <Plus size={18} /> افزودن فیلم / سریال
        </button>
      </div>

      {totalPlanned === 0 ? (
        <EmptyState
          icon={<span style={{ fontSize: 38 }}>🗓️</span>}
          title="هنوز برنامه‌ای نداری"
          text="از دکمهٔ «برنامه» روی هر فیلم یا سریال در کتابخانه، از صفحهٔ خودش، یا از دکمهٔ «برنامه» زیر هر قسمت سریال، روز تماشاش رو مشخص کن تا اینجا بهت یادآوری بشه."
        >
          {snapshot.titles.length > 0 ? (
            <button type="button" className="btn btn-gold btn-lg" onClick={() => setTab('library')}>
              رفتن به کتابخانه
            </button>
          ) : (
            <button type="button" className="btn btn-gold btn-lg" onClick={openAdd}>
              <Plus size={18} /> افزودن اولین فیلم / سریال
            </button>
          )}
        </EmptyState>
      ) : (
        visibleGroups.map((group) => (
          <section className="section" key={group.key}>
            <SectionHeader
              title={group.label}
              action={
                <span className={`section-count ${group.key === 'overdue' ? 'plan-count-overdue' : ''}`}>
                  {faNum(group.titles.length + group.episodes.length)} مورد
                </span>
              }
            />
            <div className="plan-list">
              {group.titles.map((t) => {
                const overdue = isOverdue(t.plan_day, today);
                return (
                  <article key={t.id} className={`continue-card plan-card ${overdue ? 'is-overdue' : ''}`}>
                    <Cover
                      name={t.name}
                      color={t.color}
                      type={t.type}
                      poster={t.poster}
                      className="continue-poster"
                    />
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
                          {planWhenLabel(t.plan_day ?? today, t.plan_time, today)}
                        </span>
                      </div>
                      <span className="plan-meta">
                        {t.type === 'movie' ? 'فیلم' : 'سریال'} • {t.genre}
                        {t.year ? ` • ${faDigits(t.year)}` : ''}
                        {t.type === 'series' ? ` • ${faDigits(t.watched_episodes)} از ${faDigits(t.episode_count)} قسمت` : ''}
                      </span>
                    </div>
                    <div className="plan-actions">
                      {t.type === 'movie' ? (
                        <button
                          type="button"
                          className="btn btn-red btn-sm"
                          onClick={() => actions.setMovieWatched(t.id, true)}
                        >
                          <Check size={14} /> دیدم <span className="btn-plus">+{faNum(POINTS_MOVIE)}</span>
                        </button>
                      ) : (
                        <button type="button" className="btn btn-red btn-sm" onClick={() => openTitle(t.id)}>
                          <Play size={14} fill="currentColor" /> تماشا
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setEditingId(t.id)}
                        aria-label={`تغییر برنامهٔ ${t.name}`}
                      >
                        <Pencil size={13} /> جابه‌جایی
                      </button>
                      <button
                        type="button"
                        className="icon-btn plan-remove"
                        onClick={() => actions.setPlan(t.id, null, null)}
                        aria-label={`حذف برنامهٔ ${t.name}`}
                        title="حذف برنامه"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </article>
                );
              })}

              {group.episodes.map((ep) => {
                const t = titleById.get(ep.title_id);
                if (!t) return null;
                const overdue = isOverdue(ep.plan_day, today);
                return (
                  <article
                    key={`ep-${ep.episode_id}`}
                    className={`continue-card plan-card plan-ep-card ${overdue ? 'is-overdue' : ''}`}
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
                          {planWhenLabel(ep.plan_day, null, today)}
                        </span>
                      </div>
                      <span className="plan-meta">
                        {ep.episode_name
                          ? ep.episode_name
                          : `قسمت ${faDigits(ep.episode_number)} از فصل ${faDigits(ep.season_number)}`}
                      </span>
                    </div>
                    <div className="plan-actions">
                      <button
                        type="button"
                        className="btn btn-red btn-sm"
                        onClick={() => actions.toggleEpisode(ep.episode_id, true)}
                      >
                        <Check size={14} /> دیدم <span className="btn-plus">+{faNum(POINTS_EPISODE)}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setEpEditing(ep)}
                        aria-label={`تغییر برنامهٔ قسمت ${faDigits(ep.episode_number)} از فصل ${faDigits(ep.season_number)}`}
                      >
                        <Pencil size={13} /> جابه‌جایی
                      </button>
                      <button
                        type="button"
                        className="icon-btn plan-remove"
                        onClick={() => actions.setEpisodePlan(ep.episode_id, null)}
                        aria-label={`حذف برنامهٔ قسمت ${faDigits(ep.episode_number)} از فصل ${faDigits(ep.season_number)}`}
                        title="حذف برنامه"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))
      )}

      {unscheduled.length > 0 && (
        <section className="section">
          <SectionHeader
            title="بدون برنامه"
            action={<span className="section-count">{faNum(unscheduled.length)} عنوان</span>}
          />
          <div className="plan-unscheduled">
            {unscheduled.map((t) => (
              <button
                key={t.id}
                type="button"
                className="plan-unscheduled-chip"
                onClick={() => setEditingId(t.id)}
                aria-label={`برنامه‌ریزی برای ${t.name}`}
              >
                <Cover name={t.name} color={t.color} type={t.type} poster={t.poster} className="plan-unscheduled-poster" />
                <span className="plan-unscheduled-name">{t.name}</span>
                <CalendarPlus size={15} />
              </button>
            ))}
          </div>
        </section>
      )}

      {editing && <PlanModal key={editing.id} title={editing} onClose={() => setEditingId(null)} />}

      {epEditing && (
        <EpisodePlanModal
          key={epEditing.episode_id}
          episode={{
            id: epEditing.episode_id,
            number: epEditing.episode_number,
            name: epEditing.episode_name,
            plan_day: epEditing.plan_day,
          }}
          titleName={titleById.get(epEditing.title_id)?.name ?? ''}
          seasonNumber={epEditing.season_number}
          onClose={() => setEpEditing(null)}
        />
      )}
    </div>
  );
}
