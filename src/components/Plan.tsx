import { useState } from 'react';
import { CalendarClock, CalendarPlus, Check, Pencil, Play, Plus, X } from 'lucide-react';
import { dayKey, faDigits, faNum } from '../lib/format';
import { isOverdue, groupPlans, planWhenLabel } from '../lib/plan';
import { POINTS_MOVIE } from '../lib/level';
import { useApp } from '../lib/state';
import { Cover, EmptyState, SectionHeader } from './bits';
import PlanModal from './PlanModal';

export default function Plan() {
  const { snapshot, openTitle, openAdd, setTab, actions } = useApp();
  const [editingId, setEditingId] = useState<number | null>(null);

  const today = dayKey();
  const groups = groupPlans(snapshot.titles);
  const plannedCount = snapshot.titles.filter((t) => !!t.plan_day).length;
  const unscheduled = snapshot.titles.filter(
    (t) => !t.plan_day && (t.status === 'planned' || t.status === 'watching'),
  );
  const editing = editingId != null ? (snapshot.titles.find((t) => t.id === editingId) ?? null) : null;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">تقویم تماشا</span>
          <h1>برنامهٔ تماشا</h1>
          <p className="page-sub">
            {plannedCount > 0
              ? `${faNum(plannedCount)} عنوان برای دیدن وقت‌گذاری شده`
              : 'برای فیلم‌ها و سریال‌هایت روز و ساعت تماشا مشخص کن'}
          </p>
        </div>
        <button type="button" className="btn btn-ink add-desktop" onClick={openAdd}>
          <Plus size={18} /> افزودن فیلم / سریال
        </button>
      </div>

      {plannedCount === 0 ? (
        <EmptyState
          icon={<span style={{ fontSize: 38 }}>🗓️</span>}
          title="هنوز برنامه‌ای نداری"
          text="از دکمهٔ «برنامه» روی هر فیلم یا سریال در کتابخانه، یا از صفحهٔ خودش، روز و ساعت تماشاش رو مشخص کن تا اینجا بهت یادآوری بشه."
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
        groups.map((group) => (
          <section className="section" key={group.key}>
            <SectionHeader
              title={group.label}
              action={
                <span className={`section-count ${group.key === 'overdue' ? 'plan-count-overdue' : ''}`}>
                  {faNum(group.items.length)} عنوان
                </span>
              }
            />
            <div className="plan-list">
              {group.items.map((t) => {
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
    </div>
  );
}
