import initSqlJs from 'sql.js';
import type { Database, SqlJsStatic } from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import { idbLoad, idbSave } from './idb';
import { makeDemoPoster } from './demoPosters';
import { addDays, dayKey } from './format';
import { POINTS_EPISODE, POINTS_MOVIE, POINTS_REWATCH } from './level';
import type {
  EpisodeRow,
  LogRow,
  PlannedEpisode,
  SeasonRow,
  Snapshot,
  Title,
  TitleRow,
  TitleStatus,
  TitleType,
} from './types';

let db: Database | null = null;
let sqlPromise: Promise<SqlJsStatic> | null = null;

function sqlJs(): Promise<SqlJsStatic> {
  if (!sqlPromise) {
    sqlPromise = initSqlJs({ locateFile: () => wasmUrl });
  }
  return sqlPromise;
}

function d(): Database {
  if (!db) throw new Error('Database is not initialized');
  return db;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS titles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('movie', 'series')),
  genre TEXT NOT NULL DEFAULT 'سایر',
  year INTEGER,
  color INTEGER NOT NULL DEFAULT 0,
  poster TEXT,
  plan_day TEXT,
  plan_time TEXT,
  rating INTEGER NOT NULL DEFAULT 0,
  watched INTEGER NOT NULL DEFAULT 0,
  watched_at TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS seasons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title_id INTEGER NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  number INTEGER NOT NULL,
  UNIQUE (title_id, number)
);
CREATE TABLE IF NOT EXISTS episodes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  season_id INTEGER NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
  title_id INTEGER NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  number INTEGER NOT NULL,
  name TEXT,
  watched INTEGER NOT NULL DEFAULT 0,
  watched_at TEXT,
  plan_day TEXT,
  UNIQUE (season_id, number)
);
CREATE TABLE IF NOT EXISTS watch_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title_id INTEGER NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  episode_id INTEGER REFERENCES episodes(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('movie', 'episode', 'rewatch')),
  points INTEGER NOT NULL,
  day TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_watch_log_title ON watch_log(title_id);
CREATE INDEX IF NOT EXISTS idx_watch_log_day ON watch_log(day);
CREATE INDEX IF NOT EXISTS idx_episodes_title ON episodes(title_id);
CREATE INDEX IF NOT EXISTS idx_episodes_season ON episodes(season_id);
CREATE INDEX IF NOT EXISTS idx_seasons_title ON seasons(title_id);
`;

function tableColumns(database: Database, table: string): string[] {
  const res = database.exec(`PRAGMA table_info(${table})`);
  if (res.length === 0) return [];
  return res[0].values.map((row) => String(row[1]));
}

/** Creates missing tables/columns without touching existing rows (v1 backups keep working). */
function migrateDatabase(database: Database): void {
  database.run(SCHEMA);
  const cols = tableColumns(database, 'titles');
  if (!cols.includes('poster')) {
    database.run('ALTER TABLE titles ADD COLUMN poster TEXT');
  }
  if (!cols.includes('plan_day')) {
    database.run('ALTER TABLE titles ADD COLUMN plan_day TEXT');
  }
  if (!cols.includes('plan_time')) {
    database.run('ALTER TABLE titles ADD COLUMN plan_time TEXT');
  }
  const epCols = tableColumns(database, 'episodes');
  if (!epCols.includes('plan_day')) {
    database.run('ALTER TABLE episodes ADD COLUMN plan_day TEXT');
  }
  database.run('PRAGMA user_version = 4');
}

export async function initDb(): Promise<void> {
  const SQL = await sqlJs();
  let saved: Uint8Array | null = null;
  try {
    saved = await idbLoad();
  } catch {
    saved = null;
  }
  if (saved && saved.length > 0) {
    try {
      db = new SQL.Database(saved);
      db.run('PRAGMA foreign_keys = ON');
      // sanity check that the file is a real database with our tables
      all('SELECT id FROM titles LIMIT 1');
    } catch {
      db = null;
    }
  }
  if (!db) {
    db = new SQL.Database();
    db.run('PRAGMA foreign_keys = ON');
  }
  migrateDatabase(db);
  await persist();
}

export async function persist(): Promise<void> {
  await idbSave(d().export());
}

/* ------------------------------ helpers ------------------------------ */

function all<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T[] {
  const stmt = d().prepare(sql);
  try {
    if (params.length > 0) stmt.bind(params as never[]);
    const rows: T[] = [];
    while (stmt.step()) rows.push(stmt.getAsObject() as unknown as T);
    return rows;
  } finally {
    stmt.free();
  }
}

function one<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T | undefined {
  return all<T>(sql, params)[0];
}

function lastId(): number {
  const row = one<{ id: number }>('SELECT last_insert_rowid() AS id');
  return Number(row?.id ?? 0);
}

function tx<T>(fn: () => T): T {
  d().run('BEGIN');
  try {
    const result = fn();
    d().run('COMMIT');
    return result;
  } catch (err) {
    try {
      d().run('ROLLBACK');
    } catch {
      /* ignore */
    }
    throw err;
  }
}

function nowIso(): string {
  return new Date().toISOString();
}

function insertLog(
  titleId: number,
  episodeId: number | null,
  kind: 'movie' | 'episode' | 'rewatch',
  points: number,
  whenIso: string = nowIso(),
  dayOverride?: string,
) {
  d().run(
    'INSERT INTO watch_log (title_id, episode_id, kind, points, day, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [titleId, episodeId, kind, points, dayOverride ?? dayKey(new Date(whenIso)), whenIso],
  );
}

export function titleStatus(t: TitleRow): TitleStatus {
  if (t.type === 'movie') return t.watched ? 'watched' : 'planned';
  if (t.episode_count === 0 || t.watched_episodes === 0) return 'planned';
  if (t.watched_episodes >= t.episode_count) return 'completed';
  return 'watching';
}

/* ------------------------------ snapshot ------------------------------ */

export function loadSnapshot(): Snapshot {
  const rows = all<TitleRow>(`
    SELECT t.*,
      (SELECT COUNT(*) FROM seasons s WHERE s.title_id = t.id) AS season_count,
      (SELECT COUNT(*) FROM episodes e WHERE e.title_id = t.id) AS episode_count,
      (SELECT COUNT(*) FROM episodes e WHERE e.title_id = t.id AND e.watched = 1) AS watched_episodes,
      (SELECT MAX(e.watched_at) FROM episodes e WHERE e.title_id = t.id AND e.watched = 1) AS last_episode_at
    FROM titles t
    ORDER BY t.created_at DESC, t.id DESC
  `);
  const titles: Title[] = rows.map((r) => ({ ...r, status: titleStatus(r) }));

  const logs = all<LogRow>(`
    SELECT w.id, w.title_id, w.episode_id, w.kind, w.points, w.day, w.created_at,
      t.name AS title_name, t.color AS title_color, t.type AS title_type,
      s.number AS season_number, e.number AS episode_number, e.name AS episode_name
    FROM watch_log w
    JOIN titles t ON t.id = w.title_id
    LEFT JOIN episodes e ON e.id = w.episode_id
    LEFT JOIN seasons s ON s.id = e.season_id
    ORDER BY w.created_at DESC, w.id DESC
  `);

  const days = all<{ day: string }>('SELECT DISTINCT day FROM watch_log ORDER BY day DESC').map((r) => r.day);

  const xp = logs.reduce((sum, l) => sum + Number(l.points), 0);

  let dbSize = 0;
  try {
    const sizeRow = one<{ size: number }>(
      'SELECT page_count * page_size AS size FROM pragma_page_count(), pragma_page_size()',
    );
    dbSize = Number(sizeRow?.size ?? 0);
  } catch {
    dbSize = 0;
  }

  const plannedEpisodes = all<PlannedEpisode>(`
    SELECT e.id AS episode_id, e.title_id, s.number AS season_number, e.number AS episode_number,
      e.name AS episode_name, e.plan_day
    FROM episodes e
    JOIN seasons s ON s.id = e.season_id
    WHERE e.plan_day IS NOT NULL AND e.watched = 0
    ORDER BY e.plan_day, s.number, e.number
  `);

  return { titles, logs, days, xp, dbSize, plannedEpisodes };
}

/* ------------------------------ mutations ------------------------------ */

export interface NewTitleInput {
  name: string;
  type: TitleType;
  genre: string;
  year: number | null;
  color: number;
  poster: string | null;
  /** Scheduled watch day (local YYYY-MM-DD) and optional time (HH:mm). */
  planDay: string | null;
  planTime: string | null;
  /** One episode count per season, e.g. [10, 9, 10, 8]. */
  seasonEpisodes: number[];
  watchedNow: boolean;
}

/** Keeps only a real YYYY-MM-DD day and HH:mm time (or null). */
function cleanPlan(day: string | null | undefined, time: string | null | undefined): { day: string | null; time: string | null } {
  const d = day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
  const t = d && time && /^\d{2}:\d{2}$/.test(time) ? time : null;
  return { day: d, time: t };
}

export interface MutationResult {
  xp?: number;
  id?: number;
  removedWatched?: number;
}

export function addTitle(input: NewTitleInput): MutationResult {
  let newId = 0;
  let xp = 0;
  tx(() => {
    const now = nowIso();
    const poster = input.poster && input.poster.trim() ? input.poster : null;
    const watchedNow = input.type === 'movie' && input.watchedNow;
    const plan = cleanPlan(watchedNow ? null : input.planDay, watchedNow ? null : input.planTime);
    d().run(
      'INSERT INTO titles (name, type, genre, year, color, poster, plan_day, plan_time, rating, watched, watched_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, NULL, ?)',
      [input.name.trim(), input.type, input.genre, input.year, input.color, poster, plan.day, plan.time, now],
    );
    newId = lastId();
    if (input.type === 'series') {
      const counts = (input.seasonEpisodes.length > 0 ? input.seasonEpisodes : [8]).slice(0, 50);
      for (let s = 0; s < counts.length; s++) {
        const eps = Math.max(1, Math.min(300, Math.round(counts[s]) || 1));
        d().run('INSERT INTO seasons (title_id, number) VALUES (?, ?)', [newId, s + 1]);
        const seasonId = lastId();
        for (let e = 1; e <= eps; e++) {
          d().run('INSERT INTO episodes (season_id, title_id, number, name, watched) VALUES (?, ?, ?, NULL, 0)', [
            seasonId,
            newId,
            e,
          ]);
        }
      }
    } else if (input.watchedNow) {
      d().run('UPDATE titles SET watched = 1, watched_at = ? WHERE id = ?', [now, newId]);
      insertLog(newId, null, 'movie', POINTS_MOVIE, now);
      xp = POINTS_MOVIE;
    }
  });
  return { id: newId, xp };
}

export function updateTitle(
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
): MutationResult {
  const plan = cleanPlan(data.planDay, data.planTime);
  d().run('UPDATE titles SET name = ?, genre = ?, year = ?, color = ?, poster = ?, plan_day = ?, plan_time = ? WHERE id = ?', [
    data.name.trim(),
    data.genre,
    data.year,
    data.color,
    data.poster && data.poster.trim() ? data.poster : null,
    plan.day,
    plan.time,
    id,
  ]);
  return {};
}

/** Schedules (or clears) when the user wants to watch a title. */
export function setPlan(id: number, day: string | null, time: string | null): MutationResult {
  const plan = cleanPlan(day, time);
  d().run('UPDATE titles SET plan_day = ?, plan_time = ? WHERE id = ?', [plan.day, plan.time, id]);
  return {};
}

/** Schedules (or clears) the day a single episode is planned to be watched. */
export function setEpisodePlan(episodeId: number, day: string | null): MutationResult {
  const clean = day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
  d().run('UPDATE episodes SET plan_day = ? WHERE id = ?', [clean, episodeId]);
  return {};
}

/** Replaces only the poster image of a title. */
export function setPoster(id: number, poster: string | null): MutationResult {
  d().run('UPDATE titles SET poster = ? WHERE id = ?', [poster && poster.trim() ? poster : null, id]);
  return {};
}

/** Clears the plan of a series once every episode has been watched. */
function clearPlanIfDone(titleId: number): void {
  const row = one<{ total: number; done: number }>(
    'SELECT COUNT(*) AS total, COALESCE(SUM(watched), 0) AS done FROM episodes WHERE title_id = ?',
    [titleId],
  );
  if (row && Number(row.total) > 0 && Number(row.done) >= Number(row.total)) {
    d().run('UPDATE titles SET plan_day = NULL, plan_time = NULL WHERE id = ?', [titleId]);
  }
}

export function setRating(id: number, rating: number): MutationResult {
  d().run('UPDATE titles SET rating = ? WHERE id = ?', [Math.max(0, Math.min(10, Math.round(rating))), id]);
  return {};
}

export function deleteTitle(id: number): MutationResult {
  tx(() => {
    d().run('DELETE FROM watch_log WHERE title_id = ?', [id]);
    d().run('DELETE FROM episodes WHERE title_id = ?', [id]);
    d().run('DELETE FROM seasons WHERE title_id = ?', [id]);
    d().run('DELETE FROM titles WHERE id = ?', [id]);
  });
  return {};
}

export function setMovieWatched(titleId: number, watched: boolean): MutationResult {
  let xp = 0;
  tx(() => {
    const now = nowIso();
    if (watched) {
      d().run(
        "UPDATE titles SET watched = 1, watched_at = ?, plan_day = NULL, plan_time = NULL WHERE id = ? AND type = 'movie'",
        [now, titleId],
      );
      insertLog(titleId, null, 'movie', POINTS_MOVIE, now);
      xp = POINTS_MOVIE;
    } else {
      d().run('UPDATE titles SET watched = 0, watched_at = NULL WHERE id = ?', [titleId]);
      d().run("DELETE FROM watch_log WHERE title_id = ? AND kind IN ('movie', 'rewatch')", [titleId]);
      xp = 0;
    }
  });
  return { xp };
}

export function addRewatch(titleId: number): MutationResult {
  tx(() => {
    insertLog(titleId, null, 'rewatch', POINTS_REWATCH);
  });
  return { xp: POINTS_REWATCH };
}

export function setEpisodeWatched(episodeId: number, watched: boolean): MutationResult {
  let xp = 0;
  tx(() => {
    const row = one<{ id: number; title_id: number; watched: number }>(
      'SELECT id, title_id, watched FROM episodes WHERE id = ?',
      [episodeId],
    );
    if (!row) return;
    const now = nowIso();
    if (watched) {
      if (!row.watched) {
        // Watching an episode fulfils its own plan, so the scheduled day is cleared.
        d().run('UPDATE episodes SET watched = 1, watched_at = ?, plan_day = NULL WHERE id = ?', [now, episodeId]);
        insertLog(row.title_id, row.id, 'episode', POINTS_EPISODE, now);
        clearPlanIfDone(row.title_id);
        xp = POINTS_EPISODE;
      }
    } else {
      d().run('UPDATE episodes SET watched = 0, watched_at = NULL WHERE id = ?', [episodeId]);
      d().run("DELETE FROM watch_log WHERE kind = 'episode' AND episode_id = ?", [episodeId]);
    }
  });
  return { xp };
}

export function setSeasonWatched(seasonId: number, watched: boolean): MutationResult {
  let xp = 0;
  tx(() => {
    const eps = all<{ id: number; title_id: number; watched: number }>(
      'SELECT id, title_id, watched FROM episodes WHERE season_id = ? ORDER BY number',
      [seasonId],
    );
    const now = nowIso();
    if (watched) {
      for (const ep of eps) {
        if (!ep.watched) {
          d().run('UPDATE episodes SET watched = 1, watched_at = ?, plan_day = NULL WHERE id = ?', [now, ep.id]);
          insertLog(ep.title_id, ep.id, 'episode', POINTS_EPISODE, now);
          xp += POINTS_EPISODE;
        }
      }
      if (eps.length > 0) clearPlanIfDone(eps[0].title_id);
    } else {
      for (const ep of eps) {
        if (ep.watched) d().run('UPDATE episodes SET watched = 0, watched_at = NULL WHERE id = ?', [ep.id]);
      }
      d().run(
        "DELETE FROM watch_log WHERE kind = 'episode' AND episode_id IN (SELECT id FROM episodes WHERE season_id = ?)",
        [seasonId],
      );
    }
  });
  return { xp };
}

export function addSeason(titleId: number, episodesCount: number): MutationResult {
  let seasonId = 0;
  tx(() => {
    const row = one<{ mx: number | null }>('SELECT MAX(number) AS mx FROM seasons WHERE title_id = ?', [titleId]);
    const num = Number(row?.mx ?? 0) + 1;
    d().run('INSERT INTO seasons (title_id, number) VALUES (?, ?)', [titleId, num]);
    seasonId = lastId();
    const eps = Math.max(1, Math.min(300, Math.round(episodesCount) || 1));
    for (let e = 1; e <= eps; e++) {
      d().run('INSERT INTO episodes (season_id, title_id, number, name, watched) VALUES (?, ?, ?, NULL, 0)', [
        seasonId,
        titleId,
        e,
      ]);
    }
  });
  return { id: seasonId };
}

export function addEpisode(seasonId: number, titleId: number, name: string | null): MutationResult {
  let epId = 0;
  tx(() => {
    const row = one<{ mx: number | null }>('SELECT MAX(number) AS mx FROM episodes WHERE season_id = ?', [seasonId]);
    const num = Number(row?.mx ?? 0) + 1;
    d().run('INSERT INTO episodes (season_id, title_id, number, name, watched) VALUES (?, ?, ?, ?, 0)', [
      seasonId,
      titleId,
      num,
      name && name.trim() ? name.trim() : null,
    ]);
    epId = lastId();
  });
  return { id: epId };
}

/** Changes one season's episode count: appends new episodes or removes trailing ones (with their logs). */
export function setSeasonEpisodeCount(seasonId: number, count: number): MutationResult {
  let removedWatched = 0;
  const target = Math.max(1, Math.min(300, Math.round(count) || 1));
  tx(() => {
    const season = one<{ id: number; title_id: number }>('SELECT id, title_id FROM seasons WHERE id = ?', [seasonId]);
    if (!season) return;
    const eps = all<{ id: number; number: number; watched: number }>(
      'SELECT id, number, watched FROM episodes WHERE season_id = ? ORDER BY number',
      [seasonId],
    );
    if (eps.length < target) {
      let nextNumber = eps.length ? Math.max(...eps.map((e) => e.number)) + 1 : 1;
      for (let i = eps.length; i < target; i++) {
        d().run('INSERT INTO episodes (season_id, title_id, number, name, watched) VALUES (?, ?, ?, NULL, 0)', [
          seasonId,
          season.title_id,
          nextNumber++,
        ]);
      }
    } else if (eps.length > target) {
      for (const ep of eps.slice(target)) {
        if (ep.watched) removedWatched++;
        d().run("DELETE FROM watch_log WHERE kind = 'episode' AND episode_id = ?", [ep.id]);
        d().run('DELETE FROM episodes WHERE id = ?', [ep.id]);
      }
    }
  });
  return { removedWatched };
}

/** Removes a season, all of its episodes and their watch history/XP. */
export function deleteSeason(seasonId: number): MutationResult {
  tx(() => {
    const season = one<{ title_id: number }>('SELECT title_id FROM seasons WHERE id = ?', [seasonId]);
    if (!season) return;
    d().run(
      "DELETE FROM watch_log WHERE kind = 'episode' AND episode_id IN (SELECT id FROM episodes WHERE season_id = ?)",
      [seasonId],
    );
    d().run('DELETE FROM episodes WHERE season_id = ?', [seasonId]);
    d().run('DELETE FROM seasons WHERE id = ?', [seasonId]);
  });
  return {};
}

export function getSeasonsWithEpisodes(titleId: number): { seasons: SeasonRow[]; episodes: EpisodeRow[] } {
  const seasons = all<SeasonRow>(
    `SELECT s.id, s.title_id, s.number,
       (SELECT COUNT(*) FROM episodes e WHERE e.season_id = s.id) AS episode_count,
       (SELECT COUNT(*) FROM episodes e WHERE e.season_id = s.id AND e.watched = 1) AS watched_count
     FROM seasons s WHERE s.title_id = ? ORDER BY s.number`,
    [titleId],
  );
  const episodes = all<EpisodeRow>(
    `SELECT e.* FROM episodes e JOIN seasons s ON s.id = e.season_id
     WHERE e.title_id = ? ORDER BY s.number, e.number`,
    [titleId],
  );
  return { seasons, episodes };
}

export function getNextEpisode(titleId: number): (EpisodeRow & { season_number: number }) | null {
  return (
    one<EpisodeRow & { season_number: number }>(
      `SELECT e.*, s.number AS season_number FROM episodes e JOIN seasons s ON s.id = e.season_id
       WHERE e.title_id = ? AND e.watched = 0 ORDER BY s.number, e.number LIMIT 1`,
      [titleId],
    ) ?? null
  );
}

export function resetAll(): MutationResult {
  tx(() => {
    d().run('DELETE FROM watch_log');
    d().run('DELETE FROM episodes');
    d().run('DELETE FROM seasons');
    d().run('DELETE FROM titles');
    try {
      d().run("DELETE FROM sqlite_sequence WHERE name IN ('titles', 'seasons', 'episodes', 'watch_log')");
    } catch {
      /* sqlite_sequence may not exist yet */
    }
  });
  return {};
}

/* ------------------------------ backup ------------------------------ */

export function exportBytes(): Uint8Array {
  return d().export();
}

export async function importDbBytes(bytes: Uint8Array): Promise<void> {
  const SQL = await sqlJs();
  let candidate: Database | null = null;
  try {
    candidate = new SQL.Database(bytes);
    const res = candidate.exec(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('titles', 'seasons', 'episodes', 'watch_log')",
    );
    const names = res.length > 0 ? res[0].values.map((row) => String(row[0])) : [];
    if (names.length < 4) throw new Error('missing tables');
    candidate.run('PRAGMA foreign_keys = ON');
    migrateDatabase(candidate);
  } catch {
    try {
      candidate?.close();
    } catch {
      /* ignore */
    }
    throw new Error('این فایل یک پشتیبان معتبر سینما لِوِل نیست.');
  }
  const old = db;
  db = candidate;
  try {
    old?.close();
  } catch {
    /* ignore */
  }
  await persist();
}

/* ------------------------------ demo data ------------------------------ */

function isoDaysAgo(daysAgo: number, hour = 21, minute = 30): string {
  const dt = new Date();
  dt.setDate(dt.getDate() - daysAgo);
  dt.setHours(hour, minute, 0, 0);
  return dt.toISOString();
}

function dayDaysAgo(daysAgo: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() - daysAgo);
  dt.setHours(12, 0, 0, 0);
  return dayKey(dt);
}

interface DemoMovie {
  name: string;
  genre: string;
  year: number;
  color: number;
  rating: number;
  createdDaysAgo: number;
  watchedDaysAgo?: number;
  rewatchDaysAgo?: number;
  /** Scheduled for watching this many days from today (optional demo plan). */
  planInDays?: number;
  planTime?: string;
}

interface DemoSeries {
  name: string;
  genre: string;
  year: number;
  color: number;
  rating: number;
  /** Episode count for each season, e.g. [10, 9] — every season can differ. */
  episodeCounts: number[];
  watchedEpisodes: number;
  /** The most recent watched episode was this many days ago (episodes are one per day going back). */
  lastWatchedDaysAgo: number;
  createdDaysAgo: number;
  planInDays?: number;
  planTime?: string;
}

export function seedDemo(): MutationResult {
  tx(() => {
    const movies: DemoMovie[] = [
      { name: 'اوپنهایمر', genre: 'درام', year: 2023, color: 0, rating: 9, createdDaysAgo: 31, watchedDaysAgo: 12, rewatchDaysAgo: 4 },
      { name: 'تلقین', genre: 'علمی-تخیلی', year: 2010, color: 3, rating: 10, createdDaysAgo: 26, watchedDaysAgo: 2 },
      { name: 'پدرخوانده', genre: 'جنایی', year: 1972, color: 7, rating: 10, createdDaysAgo: 23, watchedDaysAgo: 7 },
      { name: 'جدایی نادر از سیمین', genre: 'درام', year: 2011, color: 5, rating: 9, createdDaysAgo: 21, watchedDaysAgo: 5 },
      { name: 'هالووین', genre: 'ترسناک', year: 2018, color: 6, rating: 0, createdDaysAgo: 9, planInDays: 1, planTime: '21:30' },
      { name: 'لالا لند', genre: 'عاشقانه', year: 2016, color: 8, rating: 0, createdDaysAgo: 3, planInDays: 4, planTime: '20:00' },
    ];
    for (const m of movies) {
      const poster = makeDemoPoster({ name: m.name, type: 'movie', genre: m.genre, year: m.year, color: m.color });
      const planDay = m.planInDays !== undefined ? dayKey(addDays(new Date(), m.planInDays)) : null;
      d().run(
        'INSERT INTO titles (name, type, genre, year, color, poster, plan_day, plan_time, rating, watched, watched_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          m.name,
          'movie',
          m.genre,
          m.year,
          m.color,
          poster,
          planDay,
          planDay ? (m.planTime ?? null) : null,
          m.rating,
          m.watchedDaysAgo !== undefined ? 1 : 0,
          m.watchedDaysAgo !== undefined ? isoDaysAgo(m.watchedDaysAgo) : null,
          isoDaysAgo(m.createdDaysAgo, 18, 0),
        ],
      );
      const id = lastId();
      if (m.watchedDaysAgo !== undefined) {
        insertLog(id, null, 'movie', POINTS_MOVIE, isoDaysAgo(m.watchedDaysAgo), dayDaysAgo(m.watchedDaysAgo));
      }
      if (m.rewatchDaysAgo !== undefined) {
        insertLog(id, null, 'rewatch', POINTS_REWATCH, isoDaysAgo(m.rewatchDaysAgo), dayDaysAgo(m.rewatchDaysAgo));
      }
    }

    const series: DemoSeries[] = [
      {
        name: 'شوگان',
        genre: 'درام',
        year: 2024,
        color: 1,
        rating: 9,
        episodeCounts: [10],
        watchedEpisodes: 10,
        lastWatchedDaysAgo: 20,
        createdDaysAgo: 33,
      },
      {
        name: 'دارک',
        genre: 'معمایی',
        year: 2017,
        color: 4,
        rating: 10,
        // Season 1 has 10 episodes, seasons 2 and 3 have 8 each.
        episodeCounts: [10, 8, 8],
        watchedEpisodes: 20,
        lastWatchedDaysAgo: 0,
        createdDaysAgo: 22,
      },
      {
        name: 'تاج',
        genre: 'بیوگرافی',
        year: 2016,
        color: 2,
        rating: 0,
        episodeCounts: [10, 10],
        watchedEpisodes: 0,
        lastWatchedDaysAgo: 0,
        createdDaysAgo: 2,
        planInDays: 2,
        planTime: '22:00',
      },
      {
        name: 'بازی تاج‌وتخت',
        genre: 'فانتزی',
        year: 2011,
        color: 7,
        rating: 0,
        // Eight seasons with different lengths: six 10-episode seasons, then 7 and 6.
        episodeCounts: [10, 10, 10, 10, 10, 10, 7, 6],
        watchedEpisodes: 0,
        lastWatchedDaysAgo: 0,
        createdDaysAgo: 1,
        planInDays: 6,
        planTime: '21:00',
      },
    ];
    for (const s of series) {
      const poster = makeDemoPoster({ name: s.name, type: 'series', genre: s.genre, year: s.year, color: s.color });
      const planDay = s.planInDays !== undefined ? dayKey(addDays(new Date(), s.planInDays)) : null;
      d().run(
        'INSERT INTO titles (name, type, genre, year, color, poster, plan_day, plan_time, rating, watched, watched_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?)',
        [
          s.name,
          'series',
          s.genre,
          s.year,
          s.color,
          poster,
          planDay,
          planDay ? (s.planTime ?? null) : null,
          s.rating,
          isoDaysAgo(s.createdDaysAgo, 18, 0),
        ],
      );
      const titleId = lastId();
      const episodeIds: number[] = [];
      for (let sn = 0; sn < s.episodeCounts.length; sn++) {
        d().run('INSERT INTO seasons (title_id, number) VALUES (?, ?)', [titleId, sn + 1]);
        const seasonId = lastId();
        for (let en = 1; en <= s.episodeCounts[sn]; en++) {
          d().run('INSERT INTO episodes (season_id, title_id, number, name, watched) VALUES (?, ?, ?, NULL, 0)', [
            seasonId,
            titleId,
            en,
          ]);
          episodeIds.push(lastId());
        }
      }
      // Watched episodes are the first N, one per day, ending at lastWatchedDaysAgo.
      const total = Math.min(s.watchedEpisodes, episodeIds.length);
      for (let k = 0; k < total; k++) {
        const epId = episodeIds[k];
        const daysAgo = s.lastWatchedDaysAgo + (total - 1 - k);
        const watchedAt = isoDaysAgo(daysAgo);
        d().run('UPDATE episodes SET watched = 1, watched_at = ? WHERE id = ?', [watchedAt, epId]);
        insertLog(titleId, epId, 'episode', POINTS_EPISODE, watchedAt, dayDaysAgo(daysAgo));
      }
    }
  });
  return {};
}
