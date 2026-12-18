import { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  CircleCheck,
  Clapperboard,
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
import { POINTS_EPISODE, POINTS_MOVIE, POINTS_REWATCH } from '../lib/level';
import { useApp } from '../lib/state';
import type { SeasonRow } from '../lib/types';
import { ConfirmDialog, Cover, Modal, ModalHeader, ProgressBar, Stars, Stepper } from './bits';

function ratingWord(r: number): string {
  if (r <= 0) return '';
  if (r <= 2) return 'ضعیف';
  if (r <= 4) return 'بد نیست';
  if (r <= 6) return 'متوسط';
  if (r <= 8) return 'خوب';
  if (r === 9) return 'عالی';
  return 'شاهکار';
}

function SeasonPrompt({
  nextNumber,
  onConfirm,
  onClose,
}: {
  nextNumber: number;
  onConfirm: (episodes: number) => void;
  onClose: () => void;
}) {
  const [eps, setEps] = useState(8);
  return (
    <Modal onClose={onClose} className="modal-sm" labelledBy="season-prompt-title">
      <ModalHeader title="افزودن فصل جدید" onClose={onClose} id="season-prompt-title" />
      <div className="prompt-body">
        <p>
          فصل {faDigits(nextNumber)} با چند قسمت ساخته بشه؟ بعداً می‌تونی قسمت هم بهش اضافه کنی.
        </p>
        <Stepper value={eps} min={1} max={100} onChange={setEps} label="تعداد قسمت‌ها" />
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

export default function Detail() {
  const { snapshot, detailId, closeTitle, openEdit, actions } = useApp();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [seasonPrompt, setSeasonPrompt] = useState(false);
  const [episodePrompt, setEpisodePrompt] = useState<SeasonRow | null>(null);

  const title = detailId != null ? snapshot.titles.find((t) => t.id === detailId) : undefined;

  if (!title) {
    return (
      <div className="page">
        <button type="button" className="btn btn-ghost btn-sm back-btn" onClick={closeTitle}>
          <ArrowRight size={16} /> بازگشت به کتابخانه
        </button>
        <div className="card muted-card">این عنوان پیدا نشد یا حذف شده.</div>
      </div>
    );
  }

  const isSeries = title.type === 'series';
  const { seasons, episodes } = isSeries ? getSeasonsWithEpisodes(title.id) : { seasons: [], episodes: [] };
  const rewatchCount = snapshot.logs.filter((l) => l.title_id === title.id && l.kind === 'rewatch').length;
  const progress = isSeries ? (title.episode_count ? title.watched_episodes / title.episode_count : 0) : title.watched ? 1 : 0;
  const nextSeasonNumber = seasons.length ? Math.max(...seasons.map((s) => s.number)) + 1 : 1;

  return (
    <div className="page detail-page">
      <button type="button" className="btn btn-ghost btn-sm back-btn" onClick={closeTitle}>
        <ArrowRight size={16} /> بازگشت
      </button>

      <section className="detail-banner card">
        <Cover name={title.name} color={title.color} type={title.type} className="detail-cover" />
        <div className="detail-banner-info">
          <div className="detail-chips">
            <span className="chip chip-dark">
              {title.type === 'movie' ? <Clapperboard size={13} /> : <Tv size={13} />} {TYPE_LABEL[title.type]}
            </span>
            <span className="chip chip-dark">{title.genre}</span>
            {title.year ? <span className="chip chip-dark">{faDigits(title.year)}</span> : null}
            <span className={`chip status-chip status-${title.status}`}>{STATUS_LABEL[title.status]}</span>
          </div>
          <h1 className="detail-name">{title.name}</h1>
          {isSeries && (
            <div className="detail-progress-line">
              <ProgressBar value={progress} tone={title.status === 'completed' ? 'teal' : 'gold'} />
              <span>
                {faDigits(title.watched_episodes)} از {faDigits(title.episode_count)} قسمت ({faDigits(Math.round(progress * 100))}٪)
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
                  <div className="watch-state done">
                    <span className="watch-state-icon">
                      <CircleCheck size={24} />
                    </span>
                    <div>
                      <strong>دیدیش! 🎉</strong>
                      <span>
                        ثبت‌شده در {faFullDate(title.watched_at)}
                        {rewatchCount > 0 ? ` • ${faDigits(rewatchCount)} بار تماشای مجدد` : ''}
                      </span>
                    </div>
                  </div>
                  <div className="watch-actions">
                    <button type="button" className="btn btn-gold" onClick={() => actions.rewatch(title.id)}>
                      <RotateCcw size={16} /> تماشای مجدد <span className="btn-points">+{faNum(POINTS_REWATCH)}</span>
                    </button>
                    <button type="button" className="btn btn-ghost" onClick={() => actions.setMovieWatched(title.id, false)}>
                      لغو تماشا
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="watch-state todo">
                    <span className="watch-state-icon">
                      <Play size={22} />
                    </span>
                    <div>
                      <strong>هنوز ندیدیش</strong>
                      <span>وقتی دیدی، اینجا ثبتش کن تا امتیاز بگیری.</span>
                    </div>
                  </div>
                  <button type="button" className="btn btn-gold btn-lg btn-block" onClick={() => actions.setMovieWatched(title.id, true)}>
                    <Check size={19} /> دیدم! <span className="btn-points">+{faNum(POINTS_MOVIE)} امتیاز</span>
                  </button>
                </>
              )}
            </section>
          ) : (
            <>
              <div className="seasons-head">
                <h2>فصل‌ها و قسمت‌ها</h2>
                <span className="seasons-count">
                  {faDigits(seasons.length)} فصل • {faDigits(title.episode_count)} قسمت
                </span>
              </div>
              {seasons.map((season) => {
                const eps = episodes.filter((e) => e.season_id === season.id);
                const allWatched = season.episode_count > 0 && season.watched_count >= season.episode_count;
                const remaining = Math.max(0, season.episode_count - season.watched_count);
                const nextNumber = eps.length ? Math.max(...eps.map((e) => e.number)) + 1 : 1;
                return (
                  <section key={season.id} className="season-block card">
                    <div className="season-head">
                      <div className="season-title">
                        <span className="season-num">فصل {faDigits(season.number)}</span>
                        <span className="season-count">
                          {faDigits(season.watched_count)} از {faDigits(season.episode_count)} قسمت
                        </span>
                      </div>
                      <div className="season-actions">
                        {season.episode_count > 0 &&
                          (allWatched ? (
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => actions.setSeasonWatched(season.id, false)}>
                              لغو همه
                            </button>
                          ) : (
                            <button type="button" className="btn btn-soft btn-sm" onClick={() => actions.setSeasonWatched(season.id, true)}>
                              <Check size={15} /> دیدم همه{' '}
                              <span className="btn-points">+{faNum(remaining * POINTS_EPISODE)}</span>
                            </button>
                          ))}
                      </div>
                    </div>
                    <div className="ep-list">
                      {eps.map((ep) => (
                        <button
                          key={ep.id}
                          type="button"
                          className={`ep-row ${ep.watched ? 'watched' : ''}`}
                          aria-pressed={!!ep.watched}
                          onClick={() => actions.toggleEpisode(ep.id, !ep.watched)}
                        >
                          <span className="ep-check">{ep.watched ? <Check size={15} /> : null}</span>
                          <span className="ep-info">
                            <span className="ep-title">
                              قسمت {faDigits(ep.number)}
                              {ep.name ? <em> — {ep.name}</em> : null}
                            </span>
                            {ep.watched && ep.watched_at ? <span className="ep-date">{faDate(ep.watched_at)}</span> : null}
                          </span>
                          <span className="ep-points">{ep.watched ? 'دیده‌شد' : `+${faNum(POINTS_EPISODE)}`}</span>
                        </button>
                      ))}
                    </div>
                    <div className="season-foot">
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEpisodePrompt(season)}>
                        <Plus size={15} /> افزودن قسمت
                      </button>
                    </div>
                  </section>
                );
              })}
              <button type="button" className="btn btn-soft btn-block add-season-btn" onClick={() => setSeasonPrompt(true)}>
                <Plus size={17} /> افزودن فصل جدید
              </button>
            </>
          )}
        </div>

        <aside className="detail-side">
          <section className="card side-card">
            <h3 className="side-title">
              <Star size={17} /> امتیاز تو
            </h3>
            <Stars value={title.rating} onChange={(v) => actions.rate(title.id, v)} size={23} />
            <div className="rating-text">
              {title.rating > 0 ? (
                <>
                  <strong>{faDigits(title.rating)}</strong> از ۱۰
                  <span className="rating-word">{ratingWord(title.rating)}</span>
                </>
              ) : (
                'هنوز امتیازی ندادی — روی ستاره‌ها بزن'
              )}
            </div>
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
                <Pencil size={15} /> ویرایش
              </button>
              <button type="button" className="btn btn-danger-ghost btn-sm" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={15} /> حذف
              </button>
            </div>
          </section>
        </aside>
      </div>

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
          onConfirm={(eps) => {
            setSeasonPrompt(false);
            actions.addSeason(title.id, eps);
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
          onConfirm={(name) => {
            const seasonId = episodePrompt.id;
            setEpisodePrompt(null);
            actions.addEpisode(seasonId, title.id, name);
          }}
        />
      )}
    </div>
  );
}
