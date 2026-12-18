import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Clapperboard, Tv } from 'lucide-react';
import { GENRES, PALETTES, paletteFor } from '../lib/constants';
import { faDigits, faNum, toLatinDigits } from '../lib/format';
import { POINTS_MOVIE } from '../lib/level';
import { useApp } from '../lib/state';
import type { Title, TitleType } from '../lib/types';
import { Modal, ModalHeader, Stepper } from './bits';

function TitleForm({ editing, onClose }: { editing: Title | null; onClose: () => void }) {
  const { actions, openTitle, setTab, toast } = useApp();
  const [type, setType] = useState<TitleType>(editing?.type ?? 'movie');
  const [name, setName] = useState(editing?.name ?? '');
  const [genre, setGenre] = useState(editing?.genre ?? 'درام');
  const [year, setYear] = useState(editing?.year ? String(editing.year) : '');
  const [color, setColor] = useState<number>(() => editing?.color ?? Math.floor(Math.random() * PALETTES.length));
  const [seasons, setSeasons] = useState(1);
  const [epsPerSeason, setEpsPerSeason] = useState(8);
  const [watchedNow, setWatchedNow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = window.setTimeout(() => nameRef.current?.focus(), 80);
    return () => window.clearTimeout(t);
  }, []);

  const switchType = (next: TitleType) => {
    setType(next);
    if (next === 'movie' && !GENRES.includes(genre)) setGenre('درام');
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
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
        setError('سال انتشار باید بین ۱۸۸۸ تا 2100 باشه.');
        return;
      }
      yearNum = parsed;
    }
    setBusy(true);
    try {
      if (editing) {
        await actions.updateTitle(editing.id, { name: trimmed, genre, year: yearNum, color });
        onClose();
        toast('اطلاعات ویرایش شد', 'success');
        return;
      }
      const id = await actions.addTitle({
        name: trimmed,
        type,
        genre,
        year: yearNum,
        color,
        seasons,
        episodesPerSeason: epsPerSeason,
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

  const previewColor = paletteFor(color);

  return (
    <Modal onClose={onClose} className="modal-form" labelledBy="title-form-heading">
      <ModalHeader
        title={editing ? 'ویرایش اطلاعات' : 'افزودن به کتابخانه'}
        onClose={onClose}
        id="title-form-heading"
      />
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

        <label className="field">
          <span>اسم {type === 'series' ? 'سریال' : 'فیلم'}</span>
          <div className="name-input-row">
            <span
              className="name-preview"
              style={{ background: `linear-gradient(135deg, ${previewColor[0]}, ${previewColor[1]})` }}
              aria-hidden="true"
            >
              {(name.trim()[0] || '؟').toUpperCase()}
            </span>
            <input
              ref={nameRef}
              className="input"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              placeholder={type === 'series' ? 'مثلاً: دارک' : 'مثلاً: تلقین'}
              maxLength={120}
              autoComplete="off"
            />
          </div>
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

        <div className="field">
          <span>رنگ کاور</span>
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
                {color === i && <Check size={16} />}
              </button>
            ))}
          </div>
        </div>

        {!editing && type === 'series' && (
          <div className="field-row two">
            <div className="field">
              <span>تعداد فصل‌ها</span>
              <Stepper value={seasons} min={1} max={30} onChange={setSeasons} label="تعداد فصل‌ها" />
            </div>
            <div className="field">
              <span>قسمت در هر فصل</span>
              <Stepper value={epsPerSeason} min={1} max={100} onChange={setEpsPerSeason} label="قسمت در هر فصل" />
            </div>
          </div>
        )}

        {!editing && type === 'series' && (
          <p className="form-hint">
            <Tv size={14} /> با این حساب {faDigits(seasons)} فصل و {faNum(seasons * epsPerSeason)} قسمت ساخته می‌شه؛ بعداً می‌تونی
            فصل و قسمت اضافه کنی.
          </p>
        )}

        {!editing && type === 'movie' && (
          <label className="checkbox-row">
            <input type="checkbox" checked={watchedNow} onChange={(e) => setWatchedNow(e.target.checked)} />
            <span className="checkbox-ui">
              <Check size={14} />
            </span>
            <span>
              همین الان دیدمش <b className="gold">+{faNum(POINTS_MOVIE)} امتیاز</b>
            </span>
          </label>
        )}

        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}

        <div className="modal-actions">
          <button type="submit" className="btn btn-gold" disabled={!name.trim() || busy}>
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
