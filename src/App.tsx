import { useEffect, type CSSProperties } from 'react';
import {
  BarChart3,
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
import Stats from './components/Stats';
import TitleFormModal from './components/TitleFormModal';
import { Modal } from './components/bits';
import { faDigits, faNum } from './lib/format';
import { levelInfo, xpForLevel } from './lib/level';
import { AppProvider, useApp, type Tab } from './lib/state';

const NAV_ITEMS: { key: Tab; label: string; icon: typeof LayoutDashboard }[] = [
  { key: 'dashboard', label: 'داشبورد', icon: LayoutDashboard },
  { key: 'library', label: 'کتابخانه', icon: LibraryIcon },
  { key: 'stats', label: 'آمار', icon: BarChart3 },
];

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
      <div className="levelup-glow" aria-hidden="true" />
      <div className="levelup-emoji">{info.emoji}</div>
      <div className="levelup-kicker">
        <PartyPopper size={16} /> لِوِل شدی!
      </div>
      <h2 className="levelup-title">
        لِوِل {faDigits(level)} — {info.title}
      </h2>
      <p className="levelup-text">
        تبریک! با تماشای فیلم‌ها و سریال‌ها به لِوِل جدید رسیدی. {faNum(info.span)} امتیاز دیگه تا لِوِل {faDigits(level + 1)} باقی
        مونده؛ ادامه بده!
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
        <Clapperboard size={34} />
      </div>
      <div className="splash-name">سینما لِوِل</div>
      <div className="splash-sub">در حال باز کردن دیتابیس SQLite…</div>
      <div className="spinner" aria-hidden="true" />
    </div>
  );
}

function Shell() {
  const {
    ready,
    error,
    tab,
    setTab,
    detailId,
    openAdd,
    level,
    levelUp,
    dismissLevelUp,
  } = useApp();

  // Close the level-up overlay automatically if the user navigates away/detail changes.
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
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">
            <Clapperboard size={22} />
          </div>
          <div>
            <div className="brand-name">سینما لِوِل</div>
            <div className="brand-sub">دفترچهٔ تماشا</div>
          </div>
        </div>

        <nav className="side-nav" aria-label="ناوبری اصلی">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = detailId == null && tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                className={`nav-item ${active ? 'active' : ''}`}
                onClick={() => setTab(item.key)}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <button type="button" className="btn btn-gold btn-block side-add" onClick={openAdd}>
          <Plus size={18} /> افزودن فیلم / سریال
        </button>

        <div className="side-spacer" />

        <button type="button" className="side-level card" onClick={() => setTab('stats')} aria-label="مشاهدهٔ آمار لِوِل">
          <div className="side-level-top">
            <div className="side-level-orb" style={{ '--p': `${Math.round(level.progress * 360)}deg` } as CSSProperties}>
              <span className="side-level-emoji">{level.emoji}</span>
            </div>
            <div>
              <div className="side-level-name">لِوِل {faDigits(level.level)}</div>
              <div className="side-level-title">{level.title}</div>
            </div>
          </div>
          <div className="progress">
            <div className="progress-fill tone-gold" style={{ width: `${level.progress * 100}%` }} />
          </div>
          <div className="side-level-meta">
            <span>{faNum(level.xp)} امتیاز</span>
            <span>{faNum(level.remaining)} تا لِوِل بعد</span>
          </div>
        </button>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-brand">
            <div className="brand-logo small">
              <Clapperboard size={18} />
            </div>
            <span>سینما لِوِل</span>
          </div>
          <button type="button" className="topbar-level" onClick={() => setTab('stats')}>
            <span>{level.emoji}</span> لِوِل {faDigits(level.level)}
          </button>
        </header>
        <main className="content" key={detailId != null ? `detail-${detailId}` : tab}>
          {detailId != null ? (
            <Detail />
          ) : tab === 'dashboard' ? (
            <Dashboard />
          ) : tab === 'library' ? (
            <Library />
          ) : (
            <Stats />
          )}
        </main>
      </div>

      <nav className="bottom-nav" aria-label="ناوبری موبایل">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = detailId == null && tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              className={active ? 'active' : ''}
              onClick={() => setTab(item.key)}
              aria-current={active ? 'page' : undefined}
            >
              <Icon size={21} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {detailId == null && tab !== 'stats' && (
        <button type="button" className="fab" onClick={openAdd} aria-label="افزودن فیلم یا سریال">
          <Plus size={26} />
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
