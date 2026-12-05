export type MediaType = 'movie' | 'tv';

export interface TMDBMediaItem {
  id: number;
  media_type?: MediaType;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  overview: string;
  vote_average: number;
  vote_count?: number;
  release_date?: string;
  first_air_date?: string;
  genre_ids?: number[];
  popularity?: number;
  original_language?: string;
}

export interface TMDBVideo {
  id: string;
  key: string;
  name: string;
  site: string;
  size: number;
  type: string;
  official?: boolean;
  published_at?: string;
}

export interface TMDBCastMember {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
  order: number;
}

export interface TMDBCrewMember {
  id: number;
  name: string;
  job: string;
  department: string;
  profile_path: string | null;
}

export interface TMDBGenre {
  id: number;
  name: string;
}

export interface TMDBSeasonSummary {
  id: number;
  name: string;
  season_number: number;
  episode_count: number;
  air_date?: string;
  poster_path: string | null;
  overview?: string;
}

export interface TMDBEpisode {
  id: number;
  name: string;
  overview: string;
  episode_number: number;
  season_number: number;
  still_path: string | null;
  air_date?: string;
  runtime?: number | null;
  vote_average?: number;
}

export interface TMDBSeasonDetails {
  _id: string;
  id: number;
  name: string;
  overview: string;
  season_number: number;
  episodes: TMDBEpisode[];
}

export interface TMDBDetailedMedia extends TMDBMediaItem {
  media_type: MediaType;
  tagline?: string;
  runtime?: number;
  episode_run_time?: number[];
  number_of_seasons?: number;
  number_of_episodes?: number;
  status?: string;
  imdb_id?: string | null;
  genres: TMDBGenre[];
  seasons?: TMDBSeasonSummary[];
  created_by?: Array<{ id: number; name: string }>;
  external_ids?: {
    imdb_id?: string | null;
    tvdb_id?: number | null;
  };
  videos?: {
    results: TMDBVideo[];
  };
  credits?: {
    cast: TMDBCastMember[];
    crew: TMDBCrewMember[];
  };
  similar?: {
    results: TMDBMediaItem[];
  };
  release_dates?: {
    results: Array<{
      iso_3166_1: string;
      release_dates: Array<{
        certification: string;
        type: number;
      }>;
    }>;
  };
  content_ratings?: {
    results: Array<{
      iso_3166_1: string;
      rating: string;
    }>;
  };
}

export interface CatalogRowData {
  id: string;
  title: string;
  subtitle?: string;
  items: TMDBMediaItem[];
}

export type StreamServerId = 'trailer' | 'vidsrc' | 'twoembed' | 'vidsrc_backup';

export interface StreamServerOption {
  id: StreamServerId;
  label: string;
  shortLabel: string;
  badge: string;
  description: string;
  embedUrl: string;
  externalUrl: string;
  isTrailer: boolean;
}

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';

export const TMDB_API_KEY: string =
  import.meta.env.VITE_TMDB_API_KEY || '5fd8b818f77104da1ec5e4675d391230';

export const TMDB_ACCESS_TOKEN: string =
  import.meta.env.VITE_TMDB_ACCESS_TOKEN ||
  'eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiI1ZmQ4YjgxOGY3NzEwNGRhMWVjNWU0Njc1ZDM5MTIzMCIsIm5iZiI6MTc5NTc5MzY4OC44NDA5OTk4LCJzdWIiOiI2YjA5YTMxOGU2NGY0MmVkMjc3NThhM2EiLCJzY29wZXMiOlsiYXBpX3JlYWQiXSwidmVyc2lvbiI6MX0.ekNr4-SEsH8dqKSut8UpPXxtfstoQOEggvMx0MXKz9I';

const GENRE_LOOKUP: Record<number, string> = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
  10759: 'Action & Adventure',
  10762: 'Kids',
  10763: 'News',
  10764: 'Reality',
  10765: 'Sci-Fi & Fantasy',
  10766: 'Soap',
  10767: 'Talk',
  10768: 'War & Politics',
};

export function getGenreNamesFromIds(ids?: number[], max = 3): string[] {
  if (!ids || !ids.length) return [];
  return ids
    .map((id) => GENRE_LOOKUP[id])
    .filter(Boolean)
    .slice(0, max);
}

/**
 * Resilient live TMDB v3 fetch that supports both v3 API Key and v4 Read Access Bearer Token.
 */
async function tmdbFetch<T>(
  path: string,
  params: Record<string, string | number | undefined> = {}
): Promise<T> {
  const buildUrl = (includeApiKey: boolean) => {
    const url = new URL(`${TMDB_BASE_URL}${path}`);
    if (includeApiKey && TMDB_API_KEY) {
      url.searchParams.set('api_key', TMDB_API_KEY);
    }
    url.searchParams.set('language', 'en-US');
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') {
        url.searchParams.set(k, String(v));
      }
    });
    return url.toString();
  };

  // Attempt 1: Standard v3 API key query parameter (immune to JWT nbf clock drift)
  const urlWithKey = buildUrl(true);
  const resKey = await fetch(urlWithKey, {
    headers: {
      Accept: 'application/json',
    },
  });

  if (resKey.ok) {
    return (await resKey.json()) as T;
  }

  // Attempt 2: Bearer token header
  const urlBearer = buildUrl(false);
  const resBearer = await fetch(urlBearer, {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${TMDB_ACCESS_TOKEN}`,
    },
  });

  if (resBearer.ok) {
    return (await resBearer.json()) as T;
  }

  throw new Error(`TMDB API Error (${resKey.status}): Failed to load ${path}`);
}

function normalizeItems(items: TMDBMediaItem[], fallbackType: MediaType): TMDBMediaItem[] {
  return (items || [])
    .filter((item) => item && (item.poster_path || item.backdrop_path))
    .map((item) => ({
      ...item,
      media_type:
        item.media_type === 'movie' || item.media_type === 'tv'
          ? item.media_type
          : item.first_air_date && !item.release_date
            ? 'tv'
            : fallbackType,
    }));
}

export async function fetchNetStreamCatalog(): Promise<{
  rows: CatalogRowData[];
  heroCandidates: TMDBMediaItem[];
}> {
  const [
    trendingRes,
    popularMoviesRes,
    topRatedMoviesRes,
    popularTVRes,
    nowPlayingRes,
    actionSciFiRes,
    crimeMysteryTVRes,
  ] = await Promise.all([
    tmdbFetch<{ results: TMDBMediaItem[] }>('/trending/all/week'),
    tmdbFetch<{ results: TMDBMediaItem[] }>('/movie/popular'),
    tmdbFetch<{ results: TMDBMediaItem[] }>('/movie/top_rated'),
    tmdbFetch<{ results: TMDBMediaItem[] }>('/tv/popular'),
    tmdbFetch<{ results: TMDBMediaItem[] }>('/movie/now_playing'),
    tmdbFetch<{ results: TMDBMediaItem[] }>('/discover/movie', {
      with_genres: '28,878',
      sort_by: 'popularity.desc',
    }),
    tmdbFetch<{ results: TMDBMediaItem[] }>('/discover/tv', {
      with_genres: '80,9648',
      sort_by: 'popularity.desc',
    }),
  ]);

  const trending = normalizeItems(
    (trendingRes.results || []).filter(
      (i) => i.media_type !== ('person' as unknown as MediaType)
    ),
    'movie'
  );
  const popularMovies = normalizeItems(popularMoviesRes.results, 'movie');
  const topRatedMovies = normalizeItems(topRatedMoviesRes.results, 'movie');
  const popularTV = normalizeItems(popularTVRes.results, 'tv');
  const nowPlaying = normalizeItems(nowPlayingRes.results, 'movie');
  const actionSciFi = normalizeItems(actionSciFiRes.results, 'movie');
  const crimeMysteryTV = normalizeItems(crimeMysteryTVRes.results, 'tv');

  const heroCandidates = trending
    .filter((item) => Boolean(item.backdrop_path) && Boolean(item.overview))
    .slice(0, 8);

  const rows: CatalogRowData[] = [
    {
      id: 'trending',
      title: 'Trending Now on NetStream',
      subtitle: 'Top movies and series across global screens this week',
      items: trending,
    },
    {
      id: 'now_playing',
      title: 'Now Playing in Cinemas',
      subtitle: 'Latest theatrical releases available for instant streaming',
      items: nowPlaying,
    },
    {
      id: 'popular_movies',
      title: 'Popular Movies',
      subtitle: 'Blockbuster feature films most watched today',
      items: popularMovies,
    },
    {
      id: 'popular_tv',
      title: 'Binge-Worthy TV Series',
      subtitle: 'Critically acclaimed shows with full season & episode playback',
      items: popularTV,
    },
    {
      id: 'top_rated',
      title: 'Critics’ Choice & Top Rated',
      subtitle: 'All-time highest-rated masterpieces on TMDB',
      items: topRatedMovies,
    },
    {
      id: 'action_scifi',
      title: 'High-Octane Action & Sci-Fi',
      subtitle: 'Adrenaline-fueled cinema and futuristic worlds',
      items: actionSciFi,
    },
    {
      id: 'crime_mystery_tv',
      title: 'Crime, Thriller & Mystery Series',
      subtitle: 'Gripping investigations and dark psychological dramas',
      items: crimeMysteryTV,
    },
  ];

  return { rows, heroCandidates };
}

export async function searchTMDBMulti(query: string): Promise<TMDBMediaItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const data = await tmdbFetch<{ results: Array<TMDBMediaItem & { media_type?: string }> }>(
    '/search/multi',
    {
      query: trimmed,
      include_adult: 'false',
    }
  );
  return (data.results || [])
    .filter(
      (item) =>
        (item.media_type === 'movie' || item.media_type === 'tv') &&
        (item.poster_path || item.backdrop_path)
    )
    .map((item) => ({
      ...item,
      media_type: (item.media_type as MediaType) || 'movie',
    }));
}

export async function fetchMediaDetails(
  id: number,
  mediaType: MediaType
): Promise<TMDBDetailedMedia> {
  const append =
    mediaType === 'movie'
      ? 'videos,credits,similar,release_dates,external_ids'
      : 'videos,credits,similar,content_ratings,external_ids';

  const data = await tmdbFetch<TMDBDetailedMedia>(`/${mediaType}/${id}`, {
    append_to_response: append,
  });

  const normalizedSimilar = normalizeItems(data.similar?.results || [], mediaType);

  return {
    ...data,
    media_type: mediaType,
    imdb_id: data.imdb_id || data.external_ids?.imdb_id || null,
    similar: {
      results: normalizedSimilar,
    },
  };
}

export async function fetchTVSeasonDetails(
  tvId: number,
  seasonNumber: number
): Promise<TMDBSeasonDetails> {
  return tmdbFetch<TMDBSeasonDetails>(`/tv/${tvId}/season/${seasonNumber}`);
}

export function getDisplayTitle(item?: TMDBMediaItem | null): string {
  if (!item) return 'Untitled';
  return item.title || item.name || item.original_title || item.original_name || 'Untitled';
}

export function getReleaseYear(item?: TMDBMediaItem | null): string {
  if (!item) return '';
  const raw = item.release_date || item.first_air_date || '';
  return raw ? raw.slice(0, 4) : '';
}

export function getPosterUrl(
  path: string | null | undefined,
  size: 'w342' | 'w500' | 'w780' | 'original' = 'w500'
): string | null {
  if (!path) return null;
  return `https://image.tmdb.org/t/p/${size}${path}`;
}

export function getBackdropUrl(
  path: string | null | undefined,
  size: 'w780' | 'w1280' | 'original' = 'w1280'
): string | null {
  if (!path) return null;
  return `https://image.tmdb.org/t/p/${size}${path}`;
}

export function extractCertification(detail: TMDBDetailedMedia | null): string {
  if (!detail) return 'NR';

  if (detail.media_type === 'movie' && detail.release_dates?.results) {
    const us = detail.release_dates.results.find((r) => r.iso_3166_1 === 'US');
    const cert =
      us?.release_dates?.find((d) => d.certification && d.certification.trim() !== '')
        ?.certification ||
      detail.release_dates.results
        .flatMap((r) => r.release_dates)
        .find((d) => d.certification && d.certification.trim() !== '')?.certification;
    if (cert) return cert;
  }

  if (detail.media_type === 'tv' && detail.content_ratings?.results) {
    const us = detail.content_ratings.results.find((r) => r.iso_3166_1 === 'US');
    const rating =
      us?.rating ||
      detail.content_ratings.results.find((r) => r.rating && r.rating.trim() !== '')?.rating;
    if (rating) return rating;
  }

  return detail.media_type === 'tv' ? 'TV-14' : 'PG-13';
}

export function formatRuntime(detail: TMDBDetailedMedia | null): string {
  if (!detail) return '';
  if (detail.media_type === 'movie' && detail.runtime && detail.runtime > 0) {
    const hrs = Math.floor(detail.runtime / 60);
    const mins = detail.runtime % 60;
    return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
  }
  if (detail.media_type === 'tv') {
    const seasons = detail.number_of_seasons || 1;
    const episodes = detail.number_of_episodes || 0;
    const seasonLabel = `${seasons} ${seasons === 1 ? 'Season' : 'Seasons'}`;
    return episodes > 0 ? `${seasonLabel} · ${episodes} Episodes` : seasonLabel;
  }
  return '';
}

export function pickBestYouTubeTrailer(videos?: TMDBVideo[]): TMDBVideo | null {
  if (!videos || videos.length === 0) return null;
  const ytVideos = videos.filter((v) => v.site === 'YouTube' && v.key);
  if (ytVideos.length === 0) return null;

  const officialTrailer = ytVideos.find(
    (v) => v.type === 'Trailer' && v.official === true
  );
  if (officialTrailer) return officialTrailer;

  const anyTrailer = ytVideos.find((v) => v.type === 'Trailer');
  if (anyTrailer) return anyTrailer;

  const teaser = ytVideos.find((v) => v.type === 'Teaser');
  if (teaser) return teaser;

  return ytVideos[0];
}

export function buildYouTubeEmbedUrl(
  videoKey: string,
  options: { autoplay?: boolean; muted?: boolean; loop?: boolean } = {}
): string {
  const { autoplay = true, muted = false, loop = false } = options;
  const params = new URLSearchParams({
    autoplay: autoplay ? '1' : '0',
    mute: muted ? '1' : '0',
    controls: '1',
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
    enablejsapi: '1',
  });
  if (loop) {
    params.set('loop', '1');
    params.set('playlist', videoKey);
  }
  return `https://www.youtube.com/embed/${videoKey}?${params.toString()}`;
}

export function buildStreamingServers(
  detail: TMDBDetailedMedia,
  season = 1,
  episode = 1,
  soundMuted = false
): StreamServerOption[] {
  const tmdbId = detail.id;
  const isTV = detail.media_type === 'tv';
  const imdbId = detail.imdb_id || detail.external_ids?.imdb_id || '';
  const trailer = pickBestYouTubeTrailer(detail.videos?.results);

  const vidsrcUrl = isTV
    ? `https://vidsrc.xyz/embed/tv/${tmdbId}/${season}/${episode}`
    : `https://vidsrc.xyz/embed/movie/${tmdbId}`;

  const twoEmbedIdentifier = imdbId || String(tmdbId);
  const twoEmbedUrl = isTV
    ? `https://www.2embed.cc/embedtv/${twoEmbedIdentifier}&s=${season}&e=${episode}`
    : `https://www.2embed.cc/embed/${twoEmbedIdentifier}`;

  const vidsrcBackupUrl = isTV
    ? `https://vidsrc.to/embed/tv/${tmdbId}/${season}/${episode}`
    : `https://vidsrc.to/embed/movie/${tmdbId}`;

  const trailerEmbedUrl = trailer
    ? buildYouTubeEmbedUrl(trailer.key, { autoplay: true, muted: soundMuted })
    : '';

  const trailerExternalUrl = trailer
    ? `https://www.youtube.com/watch?v=${trailer.key}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(
        `${getDisplayTitle(detail)} ${getReleaseYear(detail)} official trailer`
      )}`;

  return [
    {
      id: 'trailer',
      label: 'Official Trailer & Preview (With Sound)',
      shortLabel: 'Official Trailer',
      badge: 'Instant HD · Audio Ready',
      description: trailer
        ? `Official YouTube stream: "${trailer.name}" with instant audio & TV remote playback.`
        : 'Official YouTube trailer lookup for this title.',
      embedUrl: trailerEmbedUrl,
      externalUrl: trailerExternalUrl,
      isTrailer: true,
    },
    {
      id: 'vidsrc',
      label: isTV
        ? `Server 1 · VidSrc (S${season}:E${episode})`
        : 'Server 1 · VidSrc Embed (TMDB ID)',
      shortLabel: 'Server 1 · VidSrc',
      badge: `TMDB #${tmdbId}`,
      description: isTV
        ? `Primary full-episode stream via VidSrc using TMDB ID ${tmdbId} (Season ${season}, Episode ${episode}).`
        : `Primary full-length movie stream via VidSrc using TMDB ID ${tmdbId}.`,
      embedUrl: vidsrcUrl,
      externalUrl: vidsrcUrl,
      isTrailer: false,
    },
    {
      id: 'twoembed',
      label: isTV
        ? `Server 2 · 2Embed (S${season}:E${episode})`
        : `Server 2 · 2Embed (${imdbId ? `IMDB ${imdbId}` : `TMDB #${tmdbId}`})`,
      shortLabel: 'Server 2 · 2Embed',
      badge: imdbId ? `IMDB ${imdbId}` : `TMDB #${tmdbId}`,
      description: isTV
        ? `Secondary mirror via 2Embed for Season ${season}, Episode ${episode}.`
        : `Secondary multi-mirror server via 2Embed (${imdbId || `TMDB ${tmdbId}`}).`,
      embedUrl: twoEmbedUrl,
      externalUrl: twoEmbedUrl,
      isTrailer: false,
    },
    {
      id: 'vidsrc_backup',
      label: isTV
        ? `Server 3 · VidSrc.to Backup (S${season}:E${episode})`
        : 'Server 3 · VidSrc.to Backup Mirror',
      shortLabel: 'Server 3 · Backup',
      badge: 'Mirror HD',
      description: isTV
        ? `Backup cloud stream via VidSrc.to for Season ${season}, Episode ${episode}.`
        : `High-availability backup stream via VidSrc.to using TMDB ID ${tmdbId}.`,
      embedUrl: vidsrcBackupUrl,
      externalUrl: vidsrcBackupUrl,
      isTrailer: false,
    },
  ];
}
