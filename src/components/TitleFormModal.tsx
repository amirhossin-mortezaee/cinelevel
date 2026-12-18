import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CalendarClock, Check, Clapperboard, ImagePlus, ListVideo, Trash2, Tv, X } from 'lucide-react';
import { GENRES, PALETTES, paletteFor } from '../lib/constants';
import { faDigits, faNum, toLatinDigits } from '../lib/format';
import { fileToPoster } from '../lib/image';
import { POINTS_MOVIE } from '../lib/level';
import { planWhenLabel } from '../lib/plan';
import { useApp } from '../lib/state';
import type { Title, TitleType } from '../lib/types';
import { Cover, Modal, ModalHeader, Stepper } from './bits';

const DEFAULT_EPISODES = 10;

function TitleForm({ editing, onClose }: { editing: Title | null; onClose: () => void }) {
  const { actions, openTitle, setTab, toast } = useApp();
  const [type, setType] = useState<TitleType>(editing?.type ?? 'movie');
  const [name, setName] = useState(editing?.name ?? '');
  const [genre, setGenre] = useState(editing?.genre ?? 'درام');
  const [year, setYear] = useState(editing?.year ? String(editing.year) : '');
  const [color, setColor] = useState<number>(() => editing?.color ?? Math.floor(Math.random() * PALETTES.length));
  const [poster, setPoster] = useState<string | null>(editing?.poster ?? null);
  const [posterBusy, setPosterBusy] = useState(false);
  const [posterError, setPosterError] = useState('');
  const [planDay, setPlanDay] = useState(editing?.plan_day ?? '');
  const [planTime, setPlanTime] = useState(editing?.plan_time ?? '');
  const [seasonEpisodes, setSeasonEpisodes] = useState<number[]>([DEFAULT_EPISODES]);
  const [watchedNow, setWatchedNow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = window.setTimeout(() => nameRef.current?.focus(), 80);
    return () => window.clearTimeout(t);
  }, []);

  const switchType = (next: TitleType) => {
    setType(next);
    if (next === 'movie' && !GENRES.includes(genre)) setGenre('درام');
  };

  const setSeasonCount = (n: number) => {
    setSeasonEpisodes((prev) => {
      const next = prev.slice(0, n);
      while (next.length < n) next.push(DEFAULT_EPISODES);
      return next;
    });
  };

  const setSeasonCountAt = (index: number, value: number) => {
    setSeasonEpisodes((prev) => prev.map((v, i) => (i === index ? value : v)));
  };

  const onPickPoster = async (file: File | undefined) => {
    if (!file) return;
    setPosterBusy(true);
    setPosterError('');
    try {
      const dataUrl = await fileToPoster(file);
      setPoster(dataUrl);
    } catch (e) {
      setPosterError(e instanceof Error ? e.message : 'عکس انتخاب‌شده قابل استفاده نیست.');
    } finally {
      setPosterBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || posterBusy) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setError('اسم فیلم یا سریال رو بنویس.');
      return;
    }
    let yearNum: number | null = null;
    const yearLatin = toLatinDigits(year.trim());
    if (yearLatin) {
      const parsed = parseInt(yearLatin, 10);
      if (!Number.isFinite(parsed) || parsed < 1888 || parsed > 2100) {
        setError('سال انتشار باید بین ۱۸۸۸ تا ۲۱۰۰ باشه.');
        return;
      }
      yearNum = parsed;
    }
    setBusy(true);
    try {
      const nextPlanDay = planDay || null;
      const nextPlanTime = planDay && planTime ? planTime : null;
      if (editing) {
        await actions.updateTitle(editing.id, {
          name: trimmed,
          genre,
          year: yearNum,
          color,
          poster,
          planDay: nextPlanDay,
          planTime: nextPlanTime,
        });
        onClose();
        toast('اطلاعات ویرایش شد', 'success');
        return;
      }
      const counts = type === 'series' ? seasonEpisodes : [];
      const id = await actions.addTitle({
        name: trimmed,
        type,
        genre,
        year: yearNum,
        color,
        poster,
        planDay: nextPlanDay,
        planTime: nextPlanTime,
        seasonEpisodes: counts,
        watchedNow: type === 'movie' && watchedNow,
      });
      onClose();
      if (!(type === 'movie' && watchedNow)) toast('به کتابخانه اضافه شد', 'success');
      setTab('library');
      if (type === 'series' && id) openTitle(id);
    } finally {
      setBusy(false);
    }
  };

  const totalEpisodes = seasonEpisodes.reduce((sum, n) => sum + n, 0);
  const previewColor = paletteFor(color);

  return (
    <Modal onClose={onClose} className="modal-form" labelledBy="title-form-heading">
      <ModalHeader title={editing ? 'ویرایش اطلاعات' : 'افزودن به کتابخانه'} onClose={onClose} id="title-form-heading" />
      <form onSubmit={submit} className="form" noValidate>
        {!editing && (
          <div className="segmented" role="tablist" aria-label="نوع عنوان">
            <button
              type="button"
              role="tab"
              aria-selected={type === 'movie'}
              className={type === 'movie' ? 'active' : ''}
              onClick={() => switchType('movie')}
            >
              <Clapperboard size={17} /> فیلم
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={type === 'series'}
              className={type === 'series' ? 'active' : ''}
              onClick={() => switchType('series')}
            >
              <Tv size={17} /> سریال
            </button>
          </div>
        )}

        <div className="form-top">
          <div className="poster-field">
            <div className="poster-pick">
              <Cover name={name || '؟'} color={color} type={type} poster={poster} eager />
              {posterBusy && <div className="poster-busy">در حال پردازش…</div>}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="visually-hidden"
              onChange={(e) => onPickPoster(e.target.files?.[0])}
              aria-label="انتخاب عکس پوستر"
            />
            <div className="poster-btns">
              <button
                type="button"
                className="btn btn-ink btn-sm"
                onClick={() => fileRef.current?.click()}
                disabled={posterBusy}
              >
                <ImagePlus size={14} /> {poster ? 'تغییر عکس' : 'انتخاب عکس'}
              </button>
              {poster && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPoster(null)} disabled={posterBusy}>
                  <Trash2 size={13} /> حذف عکس
                </button>
              )}
            </div>
          </div>

          <div className="form-fields">
            <label className="field">
              <span>اسم {type === 'series' ? 'سریال' : 'فیلم'}</span>
              <input
                ref={nameRef}
                className="input"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError('');
                }}
                placeholder={type === 'series' ? 'مثلاً: بازی تاج‌وتخت' : 'مثلاً: تلقین'}
                maxLength={120}
                autoComplete="off"
              />
            </label>

            <div className="field-row">
              <label className="field">
                <span>ژانر</span>
                <select className="input select" value={genre} onChange={(e) => setGenre(e.target.value)}>
                  {GENRES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>
                  سال انتشار <em>(اختیاری)</em>
                </span>
                <input
                  className="input"
                  value={year}
                  onChange={(e) => {
                    setYear(e.target.value);
                    setError('');
                  }}
                  inputMode="numeric"
                  placeholder="مثلاً ۲۰۲۴"
                  maxLength={4}
                  autoComplete="off"
                />
              </label>
            </div>

            <div className="field-row">
              <label className="field">
                <span>
                  برنامه برای تماشا <em>(اختیاری)</em>
                </span>
                <input
                  type="date"
                  className="input input-date"
                  value={planDay}
                  onChange={(e) => {
                    const v = e.target.value;
                    setPlanDay(v);
                    if (!v) setPlanTime('');
                  }}
                />
              </label>
              <label className="field">
                <span>
                  ساعت <em>(اختیاری)</em>
                </span>
                <input
                  type="time"
                  className="input input-date"
                  value={planTime}
                  disabled={!planDay}
                  onChange={(e) => setPlanTime(e.target.value)}
                />
              </label>
            </div>

            {planDay && (
              <p className="plan-preview form-plan-preview">
                <CalendarClock size={14} />
                <span>{planWhenLabel(planDay, planTime || null)}</span>
                <button
                  type="button"
                  className="plan-clear-inline"
                  onClick={() => {
                    setPlanDay('');
                    setPlanTime('');
                  }}
                  aria-label="حذف برنامه"
                >
                  <X size={13} /> حذف
                </button>
              </p>
            )}

            <div className="field">
              <span>رنگ کاور (وقتی عکس نداری)</span>
              <div className="swatches">
                {PALETTES.map(([c1, c2], i) => (
                  <button
                    key={i}
                    type="button"
                    className={`swatch ${color === i ? 'active' : ''}`}
                    style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}
                    onClick={() => setColor(i)}
                    aria-label={`رنگ ${faDigits(i + 1)}`}
                    aria-pressed={color === i}
                  >
                    {color === i && <Check size={15} strokeWidth={3} />}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {posterError && (
          <div className="form-error" role="alert">
            {posterError}
          </div>
        )}

        {!editing && type === 'series' && (
          <div className="season-setup">
            <div className="season-setup-head">
              <div>
                <strong>فصل‌ها و قسمت‌ها</strong>
                <span>هر فصل تعداد قسمت‌های خودش رو داره؛ مثلاً فصل ۱ ده قسمت و فصل ۲ نه قسمت.</span>
              </div>
              <div className="season-count">
                <span>تعداد فصل‌ها</span>
                <Stepper
                  value={seasonEpisodes.length}
                  min={1}
                  max={30}
                  onChange={setSeasonCount}
                  label="تعداد فصل‌ها"
                />
              </div>
            </div>
            <div className="season-setup-grid">
              {seasonEpisodes.map((count, i) => (
                <div className="season-row" key={i}>
                  <span className="season-row-label">فصل {faDigits(i + 1)}</span>
                  <Stepper
                    size="sm"
                    value={count}
                    min={1}
                    max={100}
                    onChange={(v) => setSeasonCountAt(i, v)}
                    label={`تعداد قسمت‌های فصل ${faDigits(i + 1)}`}
                  />
                  <span className="season-row-unit">قسمت</span>
                </div>
              ))}
            </div>
            <p className="season-total">
              <ListVideo size={15} /> جمع کل: {faDigits(seasonEpisodes.length)} فصل • {faNum(totalEpisodes)} قسمت
              <span className="season-total-hint">بعداً هم می‌تونی از صفحهٔ سریال، هر فصل رو ویرایش کنی.</span>
            </p>
          </div>
        )}

        {editing && editing.type === 'series' && (
          <p className="form-hint">
            <Tv size={14} /> برای کم یا زیاد کردن قسمت‌های هر فصل، از دکمهٔ «ویرایش فصل» در صفحهٔ سریال استفاده کن.
          </p>
        )}

        {!editing && type === 'movie' && (
          <label className="checkbox-row">
            <input type="checkbox" checked={watchedNow} onChange={(e) => setWatchedNow(e.target.checked)} />
            <span className="checkbox-ui">
              <Check size={14} strokeWidth={3} />
            </span>
            <span>
              همین الان دیدمش <b className="gold">+{faNum(POINTS_MOVIE)} امتیاز</b>
            </span>
          </label>
        )}

        <p className="form-hint">
          <span
            className="hint-dot"
            style={{ background: `linear-gradient(135deg, ${previewColor[0]}, ${previewColor[1]})` }}
            aria-hidden="true"
          />
          {poster ? 'عکس انتخاب‌شده روی کارت‌های کتابخانه و صفحهٔ جزئیات نمایش داده می‌شه.' : 'بدون عکس هم کاور رنگی با حرف اول اسم ساخته می‌شه؛ عکس رو می‌تونی بعداً هم اضافه کنی.'}
        </p>

        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}

        <div className="modal-actions">
          <button type="submit" className="btn btn-gold" disabled={!name.trim() || busy || posterBusy}>
            {editing ? 'ذخیرهٔ تغییرات' : 'افزودن به کتابخانه'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            انصراف
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function TitleFormModal() {
  const { addOpen, editId, closeAdd, closeEdit, snapshot } = useApp();
  const editing = editId != null ? (snapshot.titles.find((t) => t.id === editId) ?? null) : null;
  if (!addOpen && !editing) return null;
  return <TitleForm key={editing ? `edit-${editing.id}` : 'add'} editing={editing} onClose={editing ? closeEdit : closeAdd} />;
}
