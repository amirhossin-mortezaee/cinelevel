import { useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CalendarClock,
  Check,
  CircleCheck,
  Clapperboard,
  ImagePlus,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  Tv,
} from 'lucide-react';
import { STATUS_LABEL, TYPE_LABEL } from '../lib/constants';
import { getSeasonsWithEpisodes } from '../lib/db';
import { faDate, faDigits, faFullDate, faNum } from '../lib/format';
import { fileToPoster } from '../lib/image';
import { POINTS_EPISODE, POINTS_MOVIE, POINTS_REWATCH } from '../lib/level';
import { isOverdue, planWhenLabel } from '../lib/plan';
import { useApp } from '../lib/state';
import type { EpisodeRow, SeasonRow } from '../lib/types';
import { ConfirmDialog, Cover, Modal, ModalHeader, ProgressBar, Stars, Stepper } from './bits';
import EpisodePlanModal from './EpisodePlanModal';
import PlanModal from './PlanModal';

function ratingWord(r: number): string {
  if (r <= 0) return '';
  if (r <= 2) return 'ضعیف';
  if (r <= 4) return 'بد نیست';
  if (r <= 6) return 'متوسط';
  if (r <= 8) return 'خوب';
  if (r === 9) return 'عالی';
  return 'شاهکار';
}

/* ---------------------------- Add season ---------------------------- */

function SeasonPrompt({
  nextNumber,
  onConfirm,
  onClose,
}: {
  nextNumber: number;
  onConfirm: (episodes: number) => void;
  onClose: () => void;
}) {
  const [eps, setEps] = useState(10);
  return (
    <Modal onClose={onClose} className="modal-sm" labelledBy="season-prompt-title">
      <ModalHeader title="افزودن فصل جدید" onClose={onClose} id="season-prompt-title" />
      <div className="prompt-body">
        <p>
          فصل {faDigits(nextNumber)} با چند قسمت ساخته بشه؟ هر فصل تعداد قسمت خودش رو داره و بعداً هم می‌تونی از «ویرایش فصل»
          کم یا زیادش کنی.
        </p>
        <div className="season-edit-row">
          <span>تعداد قسمت‌ها</span>
          <Stepper value={eps} min={1} max={100} onChange={setEps} label="تعداد قسمت‌ها" />
        </div>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn btn-gold" onClick={() => onConfirm(eps)}>
          افزودن فصل {faDigits(nextNumber)}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          انصراف
        </button>
      </div>
    </Modal>
  );
}

/* ---------------------------- Edit season ---------------------------- */

function SeasonEditModal({
  season,
  eps,
  onSave,
  onDelete,
  onClose,
}: {
  season: SeasonRow;
  eps: EpisodeRow[];
  onSave: (count: number) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [count, setCount] = useState(Math.max(1, season.episode_count));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const sorted = [...eps].sort((a, b) => a.number - b.number);
  const target = Math.max(1, count);
  const added = Math.max(0, target - season.episode_count);
  const removed = Math.max(0, season.episode_count - target);
  const removedWatched = sorted.slice(target).filter((e) => e.watched).length;
  const lostXp = removedWatched * POINTS_EPISODE;
  const dirty = target !== season.episode_count;

  return (
    <Modal onClose={onClose} className="modal-sm" labelledBy="season-edit-title">
      <ModalHeader title={`ویرایش فصل ${faDigits(season.number)}`} onClose={onClose} id="season-edit-title" />
      <div className="prompt-body">
        <p>
          تعداد قسمت‌های فصل {faDigits(season.number)} رو مشخص کن. قسمت‌های جدید به انتهای فصل اضافه می‌شن و با کم کردن،
          قسمت‌های آخر حذف می‌شن.
        </p>
        <div className="season-edit-row">
          <span>تعداد قسمت‌ها</span>
          <Stepper value={count} min={1} max={100} onChange={setCount} label="تعداد قسمت‌های فصل" />
        </div>
        {added > 0 && (
          <p className="season-edit-note add">+ {faDigits(added)} قسمت جدید به انتهای فصل اضافه می‌شه.</p>
        )}
        {removed > 0 && removedWatched === 0 && (
          <p className="season-edit-note remove">
            {faDigits(removed)} قسمت آخر فصل حذف می‌شه (هیچ‌کدوم دیده‌نشده بودن).
          </p>
        )}
        {removedWatched > 0 && (
          <p className="season-edit-note warn">
            {faDigits(removedWatched)} قسمت دیده‌شده از انتهای فصل حذف می‌شه و {faNum(lostXp)} امتیاز ازت کم می‌شه.
          </p>
        )}
      </div>
      <div className="modal-actions">
        <button type="button" className="btn btn-gold" onClick={() => onSave(target)} disabled={!dirty}>
          ذخیرهٔ تغییرات
        </button>
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          انصراف
        </button>
      </div>

      <div className="season-danger">
        {!confirmDelete ? (
          <button type="button" className="btn btn-danger-ghost btn-sm" onClick={() => setConfirmDelete(true)}>
            <Trash2 size={14} /> حذف کل فصل
          </button>
        ) : (
          <div className="season-delete-box">
            <p>
              فصل {faDigits(season.number)} با {faDigits(season.episode_count)} قسمت
              {season.watched_count > 0 ? ` (شامل ${faDigits(season.watched_count)} قسمت دیده‌شده)` : ''} برای همیشه حذف بشه؟
            </p>
            {season.watched_count > 0 && (
              <p className="season-edit-note warn">
                با حذف این فصل، {faNum(season.watched_count * POINTS_EPISODE)} امتیاز قسمت‌های دیده‌شده هم کم می‌شه.
              </p>
            )}
            <div className="season-delete-actions">
              <button type="button" className="btn btn-danger btn-sm" onClick={onDelete}>
                بله، حذف کن
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmDelete(false)}>
                انصراف
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

/* ---------------------------- Add episode ---------------------------- */

function EpisodePrompt({
  season,
  nextNumber,
  onConfirm,
  onClose,
}: {
  season: SeasonRow;
  nextNumber: number;
  onConfirm: (name: string | null) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  return (
    <Modal onClose={onClose} className="modal-sm" labelledBy="episode-prompt-title">
      <ModalHeader title="افزودن قسمت" onClose={onClose} id="episode-prompt-title" />
      <form
        className="prompt-body"
        onSubmit={(e) => {
          e.preventDefault();
          onConfirm(name.trim() ? name.trim() : null);
        }}
      >
        <p>
          قسمت {faDigits(nextNumber)} به فصل {faDigits(season.number)} اضافه می‌شه. اسم قسمت اختیاریه.
        </p>
        <input
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="اسم قسمت (اختیاری)"
          maxLength={120}
          autoFocus
        />
        <div className="modal-actions">
          <button type="submit" className="btn btn-gold">
            افزودن قسمت {faDigits(nextNumber)}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            انصراف
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------- Detail ------------------------------- */

export default function Detail() {
  const { snapshot, detailId, closeTitle, openEdit, actions, toast, tab } = useApp();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [seasonPrompt, setSeasonPrompt] = useState(false);
  const [episodePrompt, setEpisodePrompt] = useState<SeasonRow | null>(null);
  const [seasonEditId, setSeasonEditId] = useState<number | null>(null);
  const [planOpen, setPlanOpen] = useState(false);
  const [epPlanTarget, setEpPlanTarget] = useState<EpisodeRow | null>(null);
  const [posterBusy, setPosterBusy] = useState(false);
  const posterInputRef = useRef<HTMLInputElement>(null);

  const title = detailId != null ? snapshot.titles.find((t) => t.id === detailId) : undefined;
  const backLabel = tab === 'plan' ? 'بازگشت به برنامه' : tab === 'dashboard' ? 'بازگشت به داشبورد' : 'بازگشت به کتابخانه';

  if (!title) {
    return (
      <div className="page">
        <button type="button" className="back-link" onClick={closeTitle}>
          <ArrowRight size={16} /> {backLabel}
        </button>
        <div className="card muted-card">این عنوان پیدا نشد یا حذف شده.</div>
      </div>
    );
  }

  const changePoster = async (file: File | undefined) => {
    if (!file || posterBusy) return;
    setPosterBusy(true);
    try {
      const dataUrl = await fileToPoster(file);
      await actions.setPoster(title.id, dataUrl);
      toast('پوستر جدید ذخیره شد', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'عکس انتخاب‌شده قابل استفاده نیست.', 'warn');
    } finally {
      setPosterBusy(false);
      if (posterInputRef.current) posterInputRef.current.value = '';
    }
  };

  const isSeries = title.type === 'series';
  const { seasons, episodes } = isSeries ? getSeasonsWithEpisodes(title.id) : { seasons: [], episodes: [] };
  const rewatchCount = snapshot.logs.filter((l) => l.title_id === title.id && l.kind === 'rewatch').length;
  const progress = isSeries ? (title.episode_count ? title.watched_episodes / title.episode_count : 0) : title.watched ? 1 : 0;
  const nextSeasonNumber = seasons.length ? Math.max(...seasons.map((s) => s.number)) + 1 : 1;
  const editSeason = seasonEditId != null ? (seasons.find((s) => s.id === seasonEditId) ?? null) : null;
  const editEpisodes = editSeason ? episodes.filter((e) => e.season_id === editSeason.id) : [];
  const episodePlans = isSeries ? snapshot.plannedEpisodes.filter((p) => p.title_id === title.id) : [];
  const epPlanSeason =
    epPlanTarget != null ? (seasons.find((s) => s.id === epPlanTarget.season_id)?.number ?? 1) : 1;

  return (
    <div className="page detail-page">
      <button type="button" className="back-link" onClick={closeTitle}>
        <ArrowRight size={16} /> {backLabel}
      </button>

      <section className="detail-hero">
        <div className="detail-poster-wrap">
          <Cover
            name={title.name}
            color={title.color}
            type={title.type}
            poster={title.poster}
            className="detail-poster"
            eager
          />
          <button
            type="button"
            className="poster-edit-btn"
            onClick={() => posterInputRef.current?.click()}
            disabled={posterBusy}
          >
            <ImagePlus size={14} /> {posterBusy ? 'در حال ذخیره…' : title.poster ? 'تغییر پوستر' : 'افزودن پوستر'}
          </button>
          <input
            ref={posterInputRef}
            type="file"
            accept="image/*"
            className="visually-hidden"
            aria-label="انتخاب عکس پوستر"
            onChange={(e) => changePoster(e.target.files?.[0])}
          />
        </div>
        <div className="detail-hero-info">
          <div className="detail-chips">
            <span className="chip chip-ink">
              {title.type === 'movie' ? <Clapperboard size={13} /> : <Tv size={13} />} {TYPE_LABEL[title.type]}
            </span>
            <span className="chip">{title.genre}</span>
            {title.year ? <span className="chip">{faDigits(title.year)}</span> : null}
            <span className={`status-chip status-${title.status}`}>{STATUS_LABEL[title.status]}</span>
          </div>
          <h1 className="detail-name">{title.name}</h1>
          {isSeries && (
            <div className="detail-progress">
              <ProgressBar value={progress} tone={title.status === 'completed' ? 'teal' : 'red'} />
              <span>
                {faDigits(title.watched_episodes)} از {faDigits(title.episode_count)} قسمت دیده شده (
                {faDigits(Math.round(progress * 100))}٪)
              </span>
            </div>
          )}
        </div>
      </section>

      <div className="detail-grid">
        <div className="detail-main">
          {!isSeries ? (
            <section className="card watch-card">
              {title.watched ? (
                <>
                  <div className="watch-state">
                    <span className="watch-state-icon">
                      <CircleCheck size={24} />
                    </span>
                    <div>
                      <strong>دیدیش! 🎉</strong>
                      <span className="watch-state-sub">
                        ثبت‌شده در {faFullDate(title.watched_at)}
                        {rewatchCount > 0 ? ` • ${faDigits(rewatchCount)} بار تماشای مجدد` : ''}
                      </span>
                    </div>
                  </div>
                  <div className="watch-actions">
                    <button type="button" className="btn btn-gold" onClick={() => actions.rewatch(title.id)}>
                      <RotateCcw size={16} /> تماشای مجدد <span className="btn-plus">+{faNum(POINTS_REWATCH)}</span>
                    </button>
                    <button type="button" className="btn btn-ghost" onClick={() => actions.setMovieWatched(title.id, false)}>
                      لغو تماشا
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="watch-state">
                    <span className="watch-state-icon todo">
                      <Play size={22} />
                    </span>
                    <div>
                      <strong>هنوز ندیدیش</strong>
                      <span className="watch-state-sub">وقتی دیدی، اینجا ثبتش کن تا امتیاز بگیری.</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-red btn-lg btn-block"
                    onClick={() => actions.setMovieWatched(title.id, true)}
                  >
                    <Check size={19} /> دیدم! <span className="btn-plus">+{faNum(POINTS_MOVIE)} امتیاز</span>
                  </button>
                </>
              )}
            </section>
          ) : (
            <>
              <div className="seasons-head">
                <div>
                  <span className="eyebrow">قسمت‌ها</span>
                  <h2>فصل‌ها و قسمت‌ها</h2>
                </div>
                <span className="seasons-count">
                  {faDigits(seasons.length)} فصل • {faDigits(title.episode_count)} قسمت
                </span>
              </div>

              {seasons.map((season) => {
                const eps = episodes.filter((e) => e.season_id === season.id);
                const allWatched = season.episode_count > 0 && season.watched_count >= season.episode_count;
                const remaining = Math.max(0, season.episode_count - season.watched_count);
                return (
                  <section key={season.id} className={`season-card card ${allWatched ? 'is-done' : ''}`}>
                    <div className="season-head">
                      <div className="season-title-wrap">
                        <h3 className="season-title">فصل {faDigits(season.number)}</h3>
                        <span className="season-meta">
                          {faDigits(season.watched_count)} از {faDigits(season.episode_count)} قسمت
                        </span>
                      </div>
                      <div className="season-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setSeasonEditId(season.id)}
                          aria-label={`ویرایش فصل ${faDigits(season.number)}`}
                        >
                          <Pencil size={13} /> ویرایش فصل
                        </button>
                        {season.episode_count > 0 &&
                          (allWatched ? (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => actions.setSeasonWatched(season.id, false)}
                            >
                              لغو همه
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-soft btn-sm"
                              onClick={() => actions.setSeasonWatched(season.id, true)}
                            >
                              <Check size={15} /> دیدم همه{' '}
                              <span className="btn-plus">+{faNum(remaining * POINTS_EPISODE)}</span>
                            </button>
                          ))}
                      </div>
                    </div>
                    <ProgressBar
                      value={season.episode_count ? season.watched_count / season.episode_count : 0}
                      tone={allWatched ? 'teal' : 'red'}
                    />

                    {eps.length === 0 ? (
                      <p className="season-empty">این فصل هنوز قسمتی نداره — از «ویرایش فصل» تعداد قسمت‌ها رو مشخص کن.</p>
                    ) : (
                      <div className="ep-grid">
                        {eps.map((ep) => (
                          <div key={ep.id} className="ep-item">
                            <button
                              type="button"
                              className={`ep-chip ${ep.watched ? 'watched' : ''}`}
                              aria-pressed={!!ep.watched}
                              title={ep.watched_at ? `دیده‌شده در ${faFullDate(ep.watched_at)}` : `علامت زدن قسمت ${faDigits(ep.number)}`}
                              onClick={() => actions.toggleEpisode(ep.id, !ep.watched)}
                            >
                              <span className="ep-box">{ep.watched ? <Check size={14} strokeWidth={3} /> : null}</span>
                              <span className="ep-text">
                                <span className="ep-num">قسمت {faDigits(ep.number)}</span>
                                {ep.name ? <span className="ep-name">{ep.name}</span> : null}
                              </span>
                              <span className="ep-xp">
                                {ep.watched
                                  ? ep.watched_at
                                    ? faDate(ep.watched_at)
                                    : 'دیده‌شد'
                                  : `+${faNum(POINTS_EPISODE)}`}
                              </span>
                            </button>
                            {!ep.watched && (
                              <button
                                type="button"
                                className={`ep-plan-btn ${ep.plan_day ? 'has-plan' : ''}`}
                                onClick={() => setEpPlanTarget(ep)}
                                aria-label={
                                  ep.plan_day
                                    ? `تغییر برنامهٔ قسمت ${faDigits(ep.number)} از فصل ${faDigits(season.number)}`
                                    : `برنامه‌ریزی برای قسمت ${faDigits(ep.number)} از فصل ${faDigits(season.number)}`
                                }
                                title={ep.plan_day ? 'تغییر برنامهٔ این قسمت' : 'برنامه‌ریزی برای دیدن این قسمت'}
                              >
                                <CalendarClock size={12} />
                                <span>{ep.plan_day ? planWhenLabel(ep.plan_day, null) : 'برنامه'}</span>
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="season-foot">
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEpisodePrompt(season)}>
                        <Plus size={15} /> افزودن قسمت
                      </button>
                    </div>
                  </section>
                );
              })}

              <button type="button" className="add-season" onClick={() => setSeasonPrompt(true)}>
                <Plus size={19} /> افزودن فصل جدید
              </button>
            </>
          )}
        </div>

        <aside className="detail-side">
          <section className="card side-card">
            <h3 className="side-title">
              <Star size={17} /> امتیاز تو
            </h3>
            <Stars value={title.rating} onChange={(v) => actions.rate(title.id, v)} size={22} />
            <div className="rating-read">
              {title.rating > 0 ? (
                <>
                  <strong>{faDigits(title.rating)}</strong>
                  <span>
                    از ۱۰ • {ratingWord(title.rating)}
                  </span>
                </>
              ) : (
                <span className="rating-empty">هنوز امتیازی ندادی — روی ستاره‌ها بزن</span>
              )}
            </div>
          </section>

          <section className="card side-card plan-side-card">
            <h3 className="side-title">
              <CalendarClock size={17} /> برنامهٔ تماشا
            </h3>
            {title.plan_day ? (
              <>
                <p className="plan-side-when">{planWhenLabel(title.plan_day, title.plan_time)}</p>
                <div className="side-actions">
                  <button type="button" className="btn btn-soft btn-sm" onClick={() => setPlanOpen(true)}>
                    <Pencil size={14} /> تغییر برنامه
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => actions.setPlan(title.id, null, null)}
                  >
                    حذف برنامه
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="plan-side-empty">هنوز برای دیدنش روز و ساعتی مشخص نکردی.</p>
                <div className="side-actions">
                  <button type="button" className="btn btn-soft btn-sm" onClick={() => setPlanOpen(true)}>
                    <CalendarClock size={14} /> برنامه‌ریزی برای تماشا
                  </button>
                </div>
              </>
            )}
            {episodePlans.length > 0 && (
              <div className="plan-side-eps">
                <span className="plan-side-eps-title">برنامهٔ قسمت‌ها ({faDigits(episodePlans.length)})</span>
                <ul className="plan-side-ep-list">
                  {episodePlans.slice(0, 4).map((p) => (
                    <li key={p.episode_id}>
                      <span>
                        فصل {faDigits(p.season_number)} • قسمت {faDigits(p.episode_number)}
                      </span>
                      <b className={isOverdue(p.plan_day) ? 'is-overdue' : ''}>{planWhenLabel(p.plan_day, null)}</b>
                    </li>
                  ))}
                  {episodePlans.length > 4 && (
                    <li className="plan-side-more">و {faDigits(episodePlans.length - 4)} قسمت دیگر…</li>
                  )}
                </ul>
              </div>
            )}
          </section>

          <section className="card side-card">
            <h3 className="side-title">
              <Calendar size={17} /> اطلاعات
            </h3>
            <dl className="info-list">
              <div>
                <dt>نوع</dt>
                <dd>{TYPE_LABEL[title.type]}</dd>
              </div>
              <div>
                <dt>ژانر</dt>
                <dd>{title.genre}</dd>
              </div>
              <div>
                <dt>سال انتشار</dt>
                <dd>{title.year ? faDigits(title.year) : '—'}</dd>
              </div>
              {isSeries && (
                <>
                  <div>
                    <dt>فصل‌ها</dt>
                    <dd>{faDigits(seasons.length)}</dd>
                  </div>
                  <div>
                    <dt>قسمت‌ها</dt>
                    <dd>
                      {faDigits(title.watched_episodes)} از {faDigits(title.episode_count)}
                    </dd>
                  </div>
                </>
              )}
              <div>
                <dt>افزودن به کتابخانه</dt>
                <dd>{faFullDate(title.created_at)}</dd>
              </div>
            </dl>
            <div className="side-actions">
              <button type="button" className="btn btn-soft btn-sm" onClick={() => openEdit(title.id)}>
                <Pencil size={14} /> ویرایش اطلاعات
              </button>
              <button type="button" className="btn btn-danger-ghost btn-sm" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={14} /> حذف
              </button>
            </div>
          </section>
        </aside>
      </div>

      {planOpen && <PlanModal title={title} onClose={() => setPlanOpen(false)} />}

      {epPlanTarget && (
        <EpisodePlanModal
          key={epPlanTarget.id}
          episode={{
            id: epPlanTarget.id,
            number: epPlanTarget.number,
            name: epPlanTarget.name,
            plan_day: epPlanTarget.plan_day,
          }}
          titleName={title.name}
          seasonNumber={epPlanSeason}
          onClose={() => setEpPlanTarget(null)}
        />
      )}

      {confirmDelete && (
        <ConfirmDialog
          title="حذف عنوان"
          message={
            <p>
              «{title.name}» و همهٔ قسمت‌ها، امتیازها و تاریخچهٔ تماشاش برای همیشه حذف بشه؟ امتیازهای گرفته‌شده هم کم می‌شن.
            </p>
          }
          confirmLabel="بله، حذف کن"
          danger
          onConfirm={() => {
            setConfirmDelete(false);
            closeTitle();
            actions.deleteTitle(title.id);
          }}
          onClose={() => setConfirmDelete(false)}
        />
      )}

      {seasonPrompt && (
        <SeasonPrompt
          nextNumber={nextSeasonNumber}
          onClose={() => setSeasonPrompt(false)}
          onConfirm={async (eps) => {
            setSeasonPrompt(false);
            await actions.addSeason(title.id, eps);
            toast(`فصل ${faDigits(nextSeasonNumber)} با ${faDigits(eps)} قسمت اضافه شد`, 'success');
          }}
        />
      )}

      {episodePrompt && (
        <EpisodePrompt
          season={episodePrompt}
          nextNumber={
            episodes.filter((e) => e.season_id === episodePrompt.id).length
              ? Math.max(...episodes.filter((e) => e.season_id === episodePrompt.id).map((e) => e.number)) + 1
              : 1
          }
          onClose={() => setEpisodePrompt(null)}
          onConfirm={async (name) => {
            const seasonId = episodePrompt.id;
            setEpisodePrompt(null);
            await actions.addEpisode(seasonId, title.id, name);
            toast('قسمت جدید اضافه شد', 'success');
          }}
        />
      )}

      {editSeason && (
        <SeasonEditModal
          season={editSeason}
          eps={editEpisodes}
          onClose={() => setSeasonEditId(null)}
          onSave={async (count) => {
            const s = editSeason;
            setSeasonEditId(null);
            const removedWatched = await actions.setSeasonEpisodes(s.id, count);
            toast(
              removedWatched > 0
                ? `فصل ${faDigits(s.number)} حالا ${faDigits(count)} قسمت داره (${faNum(removedWatched * POINTS_EPISODE)} امتیاز کم شد)`
                : `فصل ${faDigits(s.number)} حالا ${faDigits(count)} قسمت داره`,
              removedWatched > 0 ? 'warn' : 'success',
            );
          }}
          onDelete={async () => {
            const s = editSeason;
            setSeasonEditId(null);
            const lostXp = s.watched_count * POINTS_EPISODE;
            await actions.deleteSeason(s.id);
            toast(
              lostXp > 0
                ? `فصل ${faDigits(s.number)} حذف شد (${faNum(lostXp)} امتیاز کم شد)`
                : `فصل ${faDigits(s.number)} حذف شد`,
              lostXp > 0 ? 'warn' : 'info',
            );
          }}
        />
      )}
    </div>
  );
}
