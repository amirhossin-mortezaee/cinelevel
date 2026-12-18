export type TitleType = 'movie' | 'series';
export type TitleStatus = 'planned' | 'watching' | 'completed' | 'watched';

export interface TitleRow {
  id: number;
  name: string;
  type: TitleType;
  genre: string;
  year: number | null;
  color: number;
  poster: string | null;
  /** Scheduled watch day as local YYYY-MM-DD, or null when not planned. */
  plan_day: string | null;
  /** Optional local HH:mm for the planned day. */
  plan_time: string | null;
  rating: number;
  watched: number;
  watched_at: string | null;
  created_at: string;
  season_count: number;
  episode_count: number;
  watched_episodes: number;
  last_episode_at: string | null;
}

export interface Title extends TitleRow {
  status: TitleStatus;
}

export interface SeasonRow {
  id: number;
  title_id: number;
  number: number;
  episode_count: number;
  watched_count: number;
}

export interface EpisodeRow {
  id: number;
  season_id: number;
  title_id: number;
  number: number;
  name: string | null;
  watched: number;
  watched_at: string | null;
  /** Scheduled watch day for this episode (local YYYY-MM-DD), or null when not planned. */
  plan_day: string | null;
}

/** An unwatched episode that has its own scheduled day (for the Plan tab and dashboard). */
export interface PlannedEpisode {
  episode_id: number;
  title_id: number;
  season_number: number;
  episode_number: number;
  episode_name: string | null;
  plan_day: string;
}

export type LogKind = 'movie' | 'episode' | 'rewatch';

export interface LogRow {
  id: number;
  title_id: number;
  episode_id: number | null;
  kind: LogKind;
  points: number;
  day: string;
  created_at: string;
  title_name: string;
  title_color: number;
  title_type: TitleType;
  season_number: number | null;
  episode_number: number | null;
  episode_name: string | null;
}

export interface Snapshot {
  titles: Title[];
  logs: LogRow[];
  days: string[];
  xp: number;
  dbSize: number;
  /** Upcoming episode plans across all series, sorted by day. */
  plannedEpisodes: PlannedEpisode[];
}
