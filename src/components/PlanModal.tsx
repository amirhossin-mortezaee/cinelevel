import { useState } from 'react';
import { CalendarClock, CalendarX2, Check } from 'lucide-react';
import { dayIso, dayKey, faDigits, faFullDate, faTime, shiftDayKey } from '../lib/format';
import { useApp } from '../lib/state';
import type { Title } from '../lib/types';
import { Cover, Modal, ModalHeader } from './bits';

/** Schedules (or reschedules / clears) when the user wants to watch a title. */
export default function PlanModal({ title, onClose }: { title: Title; onClose: () => void }) {
  const { actions, toast } = useApp();
  const today = dayKey();
  const tomorrow = shiftDayKey(today, 1);
  const friday = shiftDayKey(today, (5 - new Date().getDay() + 7) % 7);
  const nextWeek = shiftDayKey(today, 7);

  const [day, setDay] = useState(title.plan_day ?? today);
  const [time, setTime] = useState(title.plan_time ?? '');
  const [busy, setBusy] = useState(false);

  const quick: { label: string; value: string }[] = [
    { label: 'امروز', value: today },
    { label: 'فردا', value: tomorrow },
    { label: 'جمعه', value: friday },
    { label: 'هفتهٔ بعد', value: nextWeek },
  ];

  const preview = day
    ? `${faFullDate(dayIso(day))}${time ? `، ساعت ${faTime(time)}` : ''}`
    : 'اول یه روز رو انتخاب کن.';

  const save = async () => {
    if (!day || busy) return;
    setBusy(true);
    try {
      await actions.setPlan(title.id, day, time || null);
      toast(`برنامهٔ «${title.name}» ذخیره شد`, 'success');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await actions.setPlan(title.id, null, null);
      toast('برنامه حذف شد', 'info');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal onClose={onClose} className="modal-sm plan-modal" labelledBy="plan-modal-title">
      <ModalHeader
        title={title.plan_day ? 'تغییر برنامهٔ تماشا' : 'برنامه‌ریزی برای تماشا'}
        onClose={onClose}
        id="plan-modal-title"
      />
      <div className="plan-modal-body">
        <div className="plan-title-row">
          <Cover name={title.name} color={title.color} type={title.type} poster={title.poster} className="plan-modal-poster" />
          <div className="plan-title-text">
            <strong>{title.name}</strong>
            <span>
              {title.type === 'movie' ? 'فیلم' : 'سریال'} • {title.genre}
              {title.year ? ` • ${faDigits(title.year)}` : ''}
            </span>
          </div>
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

        <div className="field-row">
          <label className="field">
            <span>تاریخ</span>
            <input
              type="date"
              className="input input-date"
              value={day}
              onChange={(e) => setDay(e.target.value)}
            />
          </label>
          <label className="field">
            <span>
              ساعت <em>(اختیاری)</em>
            </span>
            <input
              type="time"
              className="input input-date"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </label>
        </div>

        <p className="plan-preview">
          <CalendarClock size={15} /> {preview}
        </p>
        <p className="plan-hint">تاریخ را میلادی انتخاب کن؛ معادل شمسی‌اش همین بالا نمایش داده می‌شه.</p>
      </div>

      <div className="modal-actions">
        <button type="button" className="btn btn-gold" onClick={save} disabled={!day || busy}>
          <Check size={16} /> ذخیرهٔ برنامه
        </button>
        {title.plan_day && (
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
