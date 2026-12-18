import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import * as db from './db';
import type { MutationResult, NewTitleInput } from './db';
import { dayKey, faNum } from './format';
import { levelInfo, type LevelInfo } from './level';
import type { Snapshot } from './types';

export type Tab = 'dashboard' | 'plan' | 'library' | 'stats';

export interface Toast {
  id: number;
  text: string;
  kind: 'xp' | 'info' | 'warn' | 'success';
}

interface Actions {
  addTitle: (input: NewTitleInput) => Promise<number | undefined>;
  updateTitle: (
    id: number,
    data: {
      name: string;
      genre: string;
      year: number | null;
      color: number;
      poster: string | null;
      planDay: string | null;
      planTime: string | null;
    },
  ) => Promise<void>;
  setPlan: (id: number, day: string | null, time: string | null) => Promise<void>;
  setEpisodePlan: (episodeId: number, day: string | null) => Promise<void>;
  setPoster: (id: number, poster: string | null) => Promise<void>;
  deleteTitle: (id: number) => Promise<void>;
  rate: (id: number, rating: number) => Promise<void>;
  setMovieWatched: (id: number, watched: boolean) => Promise<void>;
  rewatch: (id: number) => Promise<void>;
  toggleEpisode: (id: number, watched: boolean) => Promise<void>;
  setSeasonWatched: (id: number, watched: boolean) => Promise<void>;
  watchNext: (titleId: number) => Promise<void>;
  addSeason: (titleId: number, episodes: number) => Promise<void>;
  setSeasonEpisodes: (seasonId: number, count: number) => Promise<number>;
  deleteSeason: (seasonId: number) => Promise<void>;
  addEpisode: (seasonId: number, titleId: number, name: string | null) => Promise<void>;
  seedDemo: () => Promise<void>;
  clearAll: () => Promise<void>;
  exportDb: () => void;
  importDb: (bytes: Uint8Array) => Promise<void>;
}

interface AppContextValue {
  ready: boolean;
  error: string | null;
  snapshot: Snapshot;
  level: LevelInfo;
  tab: Tab;
  detailId: number | null;
  editId: number | null;
  addOpen: boolean;
  toasts: Toast[];
  levelUp: number | null;
  setTab: (t: Tab) => void;
  openTitle: (id: number) => void;
  closeTitle: () => void;
  openAdd: () => void;
  closeAdd: () => void;
  openEdit: (id: number) => void;
  closeEdit: () => void;
  dismissLevelUp: () => void;
  toast: (text: string, kind?: Toast['kind']) => void;
  actions: Actions;
}

const EMPTY_SNAPSHOT: Snapshot = { titles: [], logs: [], days: [], xp: 0, dbSize: 0, plannedEpisodes: [] };

const AppContext = createContext<AppContextValue | null>(null);

function downloadBytes(bytes: Uint8Array, filename: string) {
  // Android WebView shell: hand the backup to the native side so it lands in Downloads.
  const androidBridge = window.CineLevelAndroid;
  if (androidBridge) {
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    androidBridge.saveBackup(filename, btoa(binary));
    return;
  }
  const blob = new Blob([bytes.slice().buffer], { type: 'application/x-sqlite3' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot>(EMPTY_SNAPSHOT);
  const [tab, setTabState] = useState<Tab>('dashboard');
  const [detailId, setDetailId] = useState<number | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [levelUp, setLevelUp] = useState<number | null>(null);

  const xpRef = useRef(0);
  const toastSeq = useRef(0);
  const startedRef = useRef(false);

  const toast = useCallback((text: string, kind: Toast['kind'] = 'info') => {
    const id = ++toastSeq.current;
    setToasts((t) => [...t.slice(-3), { id, text, kind }]);
    window.setTimeout(() => {
      setToasts((t) => t.filter((x) => x.id !== id));
    }, 3000);
  }, []);

  const reload = useCallback(() => {
    const snap = db.loadSnapshot();
    xpRef.current = snap.xp;
    setSnapshot(snap);
    return snap;
  }, []);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    (async () => {
      try {
        await db.initDb();
        reload();
        setReady(true);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'خطا در بارگذاری پایگاه داده');
      }
    })();
  }, [reload]);

  const applyMutation = useCallback(
    async (fn: () => MutationResult): Promise<MutationResult> => {
      const before = levelInfo(xpRef.current).level;
      const res = fn();
      await db.persist();
      const snap = reload();
      if (res.xp && res.xp > 0) toast(`+${faNum(res.xp)} امتیاز`, 'xp');
      const after = levelInfo(snap.xp).level;
      if (after > before) setLevelUp(after);
      return res;
    },
    [reload, toast],
  );

  const setTab = useCallback((t: Tab) => {
    setTabState(t);
    setDetailId(null);
  }, []);

  const openTitle = useCallback((id: number) => setDetailId(id), []);
  const closeTitle = useCallback(() => setDetailId(null), []);
  const openAdd = useCallback(() => setAddOpen(true), []);
  const closeAdd = useCallback(() => setAddOpen(false), []);
  const openEdit = useCallback((id: number) => setEditId(id), []);
  const closeEdit = useCallback(() => setEditId(null), []);
  const dismissLevelUp = useCallback(() => setLevelUp(null), []);

  const actions: Actions = {
    addTitle: async (input) => {
      const res = await applyMutation(() => db.addTitle(input));
      return res.id;
    },
    updateTitle: async (id, data) => {
      await applyMutation(() => db.updateTitle(id, data));
    },
    setPlan: async (id, day, time) => {
      await applyMutation(() => db.setPlan(id, day, time));
    },
    setEpisodePlan: async (episodeId, day) => {
      await applyMutation(() => db.setEpisodePlan(episodeId, day));
    },
    setPoster: async (id, poster) => {
      await applyMutation(() => db.setPoster(id, poster));
    },
    deleteTitle: async (id) => {
      await applyMutation(() => db.deleteTitle(id));
    },
    rate: async (id, rating) => {
      await applyMutation(() => db.setRating(id, rating));
    },
    setMovieWatched: async (id, watched) => {
      await applyMutation(() => db.setMovieWatched(id, watched));
    },
    rewatch: async (id) => {
      await applyMutation(() => db.addRewatch(id));
    },
    toggleEpisode: async (id, watched) => {
      await applyMutation(() => db.setEpisodeWatched(id, watched));
    },
    setSeasonWatched: async (id, watched) => {
      await applyMutation(() => db.setSeasonWatched(id, watched));
    },
    watchNext: async (titleId) => {
      const next = db.getNextEpisode(titleId);
      if (!next) return;
      await applyMutation(() => db.setEpisodeWatched(next.id, true));
    },
    addSeason: async (titleId, eps) => {
      await applyMutation(() => db.addSeason(titleId, eps));
    },
    setSeasonEpisodes: async (seasonId, count) => {
      const res = await applyMutation(() => db.setSeasonEpisodeCount(seasonId, count));
      return res.removedWatched ?? 0;
    },
    deleteSeason: async (seasonId) => {
      await applyMutation(() => db.deleteSeason(seasonId));
    },
    addEpisode: async (seasonId, titleId, name) => {
      await applyMutation(() => db.addEpisode(seasonId, titleId, name));
    },
    seedDemo: async () => {
      await applyMutation(() => db.seedDemo());
      toast('دادهٔ نمونه بارگذاری شد', 'success');
    },
    clearAll: async () => {
      await applyMutation(() => db.resetAll());
      setDetailId(null);
      toast('همهٔ داده‌ها پاک شد', 'info');
    },
    exportDb: () => {
      const bytes = db.exportBytes();
      downloadBytes(bytes, `cinelevel-backup-${dayKey()}.sqlite`);
      toast('فایل پشتیبان SQLite دانلود شد', 'success');
    },
    importDb: async (bytes) => {
      try {
        await db.importDbBytes(bytes);
        reload();
        setDetailId(null);
        toast('پشتیبان با موفقیت بازیابی شد', 'success');
      } catch (e) {
        toast(e instanceof Error ? e.message : 'خطا در بازیابی پشتیبان', 'warn');
      }
    },
  };

  const value: AppContextValue = {
    ready,
    error,
    snapshot,
    level: levelInfo(snapshot.xp),
    tab,
    detailId,
    editId,
    addOpen,
    toasts,
    levelUp,
    setTab,
    openTitle,
    closeTitle,
    openAdd,
    closeAdd,
    openEdit,
    closeEdit,
    dismissLevelUp,
    toast,
    actions,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
