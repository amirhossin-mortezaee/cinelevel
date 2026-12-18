import { useEffect } from 'react';
import {
  BarChart3,
  CalendarClock,
  Check,
  Clapperboard,
  Info,
  LayoutDashboard,
  Library as LibraryIcon,
  PartyPopper,
  Plus,
  Sparkles,
  TriangleAlert,
} from 'lucide-react';
import Dashboard from './components/Dashboard';
import Detail from './components/Detail';
import Library from './components/Library';
import Plan from './components/Plan';
import Stats from './components/Stats';
import TitleFormModal from './components/TitleFormModal';
import { Modal } from './components/bits';
import { faDigits, faNum } from './lib/format';
import { levelInfo, xpForLevel } from './lib/level';
import { AppProvider, useApp, type Tab } from './lib/state';

const NAV_ITEMS: { key: Tab; label: string; icon: typeof LayoutDashboard }[] = [
  { key: 'dashboard', label: 'داشبورد', icon: LayoutDashboard },
  { key: 'plan', label: 'برنامه', icon: CalendarClock },
  { key: 'library', label: 'کتابخانه', icon: LibraryIcon },
  { key: 'stats', label: 'آمار', icon: BarChart3 },
];

const MARQUEE_PHRASES = 8;

function Marquee() {
  const group = (
    <div className="marquee-group">
      {Array.from({ length: MARQUEE_PHRASES }, (_, i) => (
        <span key={i}>
          فیلم ببین <i>★</i> امتیاز بده <i>★</i> لِوِل بگیر <i>★</i> پوستر بذار <i>★</i> برنامه بریز <i>★</i>
        </span>
      ))}
    </div>
  );
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee-track">
        {group}
        {group}
      </div>
    </div>
  );
}

function Toasts() {
  const { toasts } = useApp();
  if (toasts.length === 0) return null;
  return (
    <div className="toasts" aria-live="polite" aria-atomic="false">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.kind}`}>
          {t.kind === 'xp' ? (
            <Sparkles size={16} />
          ) : t.kind === 'success' ? (
            <Check size={16} />
          ) : t.kind === 'warn' ? (
            <TriangleAlert size={16} />
          ) : (
            <Info size={16} />
          )}
          <span>{t.text}</span>
        </div>
      ))}
    </div>
  );
}

function LevelUpOverlay({ level, onClose }: { level: number; onClose: () => void }) {
  const info = levelInfo(xpForLevel(level));
  return (
    <Modal onClose={onClose} className="levelup-card">
      <div className="levelup-emoji" aria-hidden="true">
        {info.emoji}
      </div>
      <div className="levelup-kicker">
        <PartyPopper size={15} /> لِوِل شدی!
      </div>
      <h2 className="levelup-title">
        لِوِل {faDigits(level)} — {info.title}
      </h2>
      <p className="levelup-text">
        تبریک! با تماشای فیلم‌ها و سریال‌ها به لِوِل جدید رسیدی. {faNum(info.span)} امتیاز دیگه تا لِوِل {faDigits(level + 1)}{' '}
        باقی مونده؛ ادامه بده!
      </p>
      <button type="button" className="btn btn-gold btn-lg" onClick={onClose}>
        عالیه، ادامه می‌دیم!
      </button>
    </Modal>
  );
}

function LoadingScreen() {
  return (
    <div className="splash">
      <div className="splash-logo">
        <Clapperboard size={32} />
      </div>
      <div className="splash-name">سینما لِوِل</div>
      <div className="splash-sub">در حال باز کردن دیتابیس SQLite…</div>
      <div className="spinner" aria-hidden="true" />
    </div>
  );
}

function Shell() {
  const { ready, error, tab, setTab, detailId, openAdd, level, levelUp, dismissLevelUp } = useApp();

  // Close the level-up overlay automatically if the user leaves it hanging.
  useEffect(() => {
    if (levelUp == null) return;
    const t = window.setTimeout(() => dismissLevelUp(), 12000);
    return () => window.clearTimeout(t);
  }, [levelUp, dismissLevelUp]);

  if (error) {
    return (
      <div className="splash">
        <div className="splash-logo error">
          <TriangleAlert size={30} />
        </div>
        <div className="splash-name">خطا</div>
        <div className="splash-sub">{error}</div>
      </div>
    );
  }
  if (!ready) return <LoadingScreen />;

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <button
            type="button"
            className="brand"
            onClick={() => setTab('dashboard')}
            aria-label="سینما لِوِل — داشبورد"
          >
            <span className="brand-mark">
              <Clapperboard size={22} />
            </span>
            <span className="brand-text">
              <span className="brand-name">سینما لِوِل</span>
              <span className="brand-sub">دفترچهٔ تماشا</span>
            </span>
          </button>

          <nav className="top-nav" aria-label="ناوبری اصلی">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = detailId == null && tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  className={`top-tab ${active ? 'active' : ''}`}
                  onClick={() => setTab(item.key)}
                  aria-current={active ? 'page' : undefined}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="topbar-end">
            <button
              type="button"
              className="level-chip"
              onClick={() => setTab('stats')}
              aria-label={`لِوِل ${faDigits(level.level)} — مشاهدهٔ آمار`}
            >
              <span className="level-chip-emoji" aria-hidden="true">
                {level.emoji}
              </span>
              <span className="level-chip-text">
                <b>لِوِل {faDigits(level.level)}</b>
                <small>{level.title}</small>
              </span>
            </button>
            <button type="button" className="btn btn-gold top-add" onClick={openAdd}>
              <Plus size={17} /> افزودن
            </button>
          </div>
        </div>
        <Marquee />
      </header>

      <main className="content" key={detailId != null ? `detail-${detailId}` : tab}>
        {detailId != null ? (
          <Detail />
        ) : tab === 'dashboard' ? (
          <Dashboard />
        ) : tab === 'plan' ? (
          <Plan />
        ) : tab === 'library' ? (
          <Library />
        ) : (
          <Stats />
        )}
      </main>

      <nav className="bottom-nav" aria-label="ناوبری موبایل">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = detailId == null && tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              className={`bottom-tab ${active ? 'active' : ''}`}
              onClick={() => setTab(item.key)}
              aria-current={active ? 'page' : undefined}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {detailId == null && tab !== 'stats' && (
        <button type="button" className="fab" onClick={openAdd} aria-label="افزودن فیلم یا سریال">
          <Plus size={25} strokeWidth={2.6} />
        </button>
      )}

      <TitleFormModal />

      {levelUp != null && <LevelUpOverlay level={levelUp} onClose={dismissLevelUp} />}

      <Toasts />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
