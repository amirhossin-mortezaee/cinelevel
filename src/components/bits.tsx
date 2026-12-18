import { memo, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, Clapperboard, Minus, Plus, Star, Tv, X } from 'lucide-react';
import { paletteFor } from '../lib/constants';
import { faDigits } from '../lib/format';
import type { TitleType } from '../lib/types';

/* ------------------------------- Cover ------------------------------- */

export const Cover = memo(function Cover({
  name,
  color,
  type,
  poster,
  className = '',
  style,
  showLetter = true,
  eager = false,
}: {
  name: string;
  color: number;
  type: TitleType;
  poster?: string | null;
  className?: string;
  style?: CSSProperties;
  showLetter?: boolean;
  eager?: boolean;
}) {
  const [c1, c2] = paletteFor(color);
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);
  const showPoster = !!poster && brokenSrc !== poster;
  const letter = (name.trim()[0] || '؟').toUpperCase();

  return (
    <div
      className={`cover ${showPoster ? 'has-poster' : ''} ${className}`}
      style={{ background: `linear-gradient(140deg, ${c1} 0%, ${c2} 100%)`, ...style }}
      aria-hidden="true"
    >
      {showPoster ? (
        <img
          className="cover-img"
          src={poster ?? undefined}
          alt=""
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          onError={() => setBrokenSrc(poster ?? null)}
        />
      ) : (
        <>
          <span className="cover-art" />
          {showLetter && <span className="cover-letter">{letter}</span>}
          <span className="cover-kind">{type === 'movie' ? <Clapperboard size={15} /> : <Tv size={15} />}</span>
        </>
      )}
    </div>
  );
});

/* ------------------------------ Progress ------------------------------ */

export type ProgressTone = 'gold' | 'red' | 'teal' | 'violet' | 'blue';

export function ProgressBar({
  value,
  className = '',
  tone = 'gold',
}: {
  value: number;
  className?: string;
  tone?: ProgressTone;
}) {
  const pct = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0)) * 100;
  return (
    <div
      className={`progress ${className}`}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className={`progress-fill tone-${tone}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/* -------------------------------- Stars ------------------------------- */

export function Stars({
  value,
  onChange,
  size = 24,
  readOnly = false,
}: {
  value: number;
  onChange?: (v: number) => void;
  size?: number;
  readOnly?: boolean;
}) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className={`stars ${readOnly ? 'readonly' : ''}`} onMouseLeave={() => setHover(0)}>
      {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
        const filled = n <= shown;
        return (
          <button
            key={n}
            type="button"
            className={`star-btn ${filled ? 'filled' : ''}`}
            disabled={readOnly}
            aria-label={`امتیاز ${faDigits(n)} از ۱۰`}
            title={`${faDigits(n)} از ۱۰`}
            onMouseEnter={() => !readOnly && setHover(n)}
            onClick={() => {
              if (readOnly || !onChange) return;
              onChange(n === value ? 0 : n);
            }}
          >
            <Star size={size} strokeWidth={2} fill={filled ? 'currentColor' : 'none'} />
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------- Modal ------------------------------- */

export function Modal({
  onClose,
  children,
  className = '',
  labelledBy,
}: {
  onClose: () => void;
  children: ReactNode;
  className?: string;
  labelledBy?: string;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`modal-card ${className}`} role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function ModalHeader({ title, onClose, id }: { title: string; onClose: () => void; id?: string }) {
  return (
    <div className="modal-head">
      <h3 id={id}>{title}</h3>
      <button type="button" className="icon-btn" onClick={onClose} aria-label="بستن">
        <X size={19} />
      </button>
    </div>
  );
}

/* ------------------------------ Confirm ------------------------------- */

export function ConfirmDialog({
  title,
  message,
  confirmLabel = 'تأیید',
  cancelLabel = 'انصراف',
  danger = false,
  onConfirm,
  onClose,
}: {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal onClose={onClose} className="modal-sm">
      <ModalHeader title={title} onClose={onClose} />
      <div className="confirm-body">{message}</div>
      <div className="modal-actions modal-actions-end">
        <button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-gold'}`} onClick={onConfirm}>
          {confirmLabel}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          {cancelLabel}
        </button>
      </div>
    </Modal>
  );
}

/* ------------------------------- Stepper ------------------------------ */

export function Stepper({
  value,
  min = 1,
  max = 100,
  onChange,
  label,
  size = 'md',
}: {
  value: number;
  min?: number;
  max?: number;
  onChange: (v: number) => void;
  label?: string;
  size?: 'md' | 'sm';
}) {
  const clamp = (v: number) => Math.max(min, Math.min(max, Math.round(v) || min));
  return (
    <div className={`stepper ${size === 'sm' ? 'stepper-sm' : ''}`} role="group" aria-label={label}>
      <button
        type="button"
        className="step-btn"
        onClick={() => onChange(clamp(value + 1))}
        disabled={value >= max}
        aria-label="افزایش"
      >
        <Plus size={size === 'sm' ? 14 : 16} strokeWidth={2.6} />
      </button>
      <span className="step-value" aria-live="polite">
        {faDigits(value)}
      </span>
      <button
        type="button"
        className="step-btn"
        onClick={() => onChange(clamp(value - 1))}
        disabled={value <= min}
        aria-label="کاهش"
      >
        <Minus size={size === 'sm' ? 14 : 16} strokeWidth={2.6} />
      </button>
    </div>
  );
}

/* ------------------------------ EmptyState ---------------------------- */

export function EmptyState({
  icon,
  title,
  text,
  children,
}: {
  icon: ReactNode;
  title: string;
  text?: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {children && <div className="empty-actions">{children}</div>}
    </div>
  );
}

/* --------------------------- Section header --------------------------- */

export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="section-head">
      <h2>{title}</h2>
      {action}
    </div>
  );
}

export { Check };
