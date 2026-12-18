import { useState } from 'react';
import { CalendarClock, CalendarX2, Check } from 'lucide-react';
import { dayIso, dayKey, faDigits, faFullDate, shiftDayKey } from '../lib/format';
import { useApp } from '../lib/state';
import { Modal, ModalHeader } from './bits';

export interface EpisodePlanTarget {
  id: number;
  number: number;
  name: string | null;
  plan_day: string | null;
}

/** Schedules (or reschedules / clears) the day a single episode is planned to be watched. */
export default function EpisodePlanModal({
  episode,
  titleName,
  seasonNumber,
  onClose,
}: {
  episode: EpisodePlanTarget;
  titleName: string;
  seasonNumber: number;
  onClose: () => void;
}) {
  const { actions, toast } = useApp();
  const today = dayKey();
  const quick: { label: string; value: string }[] = [
    { label: 'امروز', value: today },
    { label: 'فردا', value: shiftDayKey(today, 1) },
    { label: '۲ روز بعد', value: shiftDayKey(today, 2) },
    { label: 'هفتهٔ بعد', value: shiftDayKey(today, 7) },
  ];

  const [day, setDay] = useState(episode.plan_day ?? today);
  const [busy, setBusy] = useState(false);

  const episodeLabel = `فصل ${faDigits(seasonNumber)} • قسمت ${faDigits(episode.number)}`;
  const preview = day ? faFullDate(dayIso(day)) : 'اول یه روز رو انتخاب کن.';

  const save = async () => {
    if (!day || busy) return;
    setBusy(true);
    try {
      await actions.setEpisodePlan(episode.id, day);
      toast(`برنامهٔ ${episodeLabel} ذخیره شد`, 'success');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await actions.setEpisodePlan(episode.id, null);
      toast('برنامهٔ قسمت حذف شد', 'info');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal onClose={onClose} className="modal-sm plan-modal" labelledBy="ep-plan-modal-title">
      <ModalHeader
        title={episode.plan_day ? 'تغییر برنامهٔ قسمت' : 'برنامه‌ریزی برای قسمت'}
        onClose={onClose}
        id="ep-plan-modal-title"
      />
      <div className="plan-modal-body">
        <div className="plan-title-text">
          <strong>{titleName}</strong>
          <span>
            {episodeLabel}
            {episode.name ? ` — ${episode.name}` : ''}
          </span>
        </div>

        <div className="plan-quick" role="group" aria-label="انتخاب سریع روز">
          {quick.map((q) => (
            <button
              key={q.label}
              type="button"
              className={`filter-chip ${day === q.value ? 'active' : ''}`}
              aria-pressed={day === q.value}
              onClick={() => setDay(q.value)}
            >
              {q.label}
            </button>
          ))}
        </div>

        <label className="field">
          <span>تاریخ</span>
          <input type="date" className="input input-date" value={day} onChange={(e) => setDay(e.target.value)} />
        </label>

        <p className="plan-preview">
          <CalendarClock size={15} /> {preview}
        </p>
        <p className="plan-hint">تاریخ را میلادی انتخاب کن؛ معادل شمسی‌اش همین بالا نمایش داده می‌شه.</p>
      </div>

      <div className="modal-actions">
        <button type="button" className="btn btn-gold" onClick={save} disabled={!day || busy}>
          <Check size={16} /> ذخیرهٔ برنامه
        </button>
        {episode.plan_day && (
          <button type="button" className="btn btn-ghost" onClick={clear} disabled={busy}>
            <CalendarX2 size={15} /> حذف برنامه
          </button>
        )}
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          انصراف
        </button>
      </div>
    </Modal>
  );
}
