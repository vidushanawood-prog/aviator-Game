import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Info,
  Plus,
  Check,
  Volume2,
  VolumeX,
  Film,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  TMDBMediaItem,
  fetchMediaDetails,
  getBackdropUrl,
  getDisplayTitle,
  getReleaseYear,
  getGenreNamesFromIds,
  pickBestYouTubeTrailer,
  buildYouTubeEmbedUrl,
} from '../services/tmdb';

interface HeroSpotlightProps {
  candidates: TMDBMediaItem[];
  activeIndex: number;
  onChangeIndex: (index: number) => void;
  onPlayNow: (item: TMDBMediaItem) => void;
  onOpenDetails: (item: TMDBMediaItem) => void;
  isInMyList: boolean;
  onToggleMyList: (item: TMDBMediaItem) => void;
  isModalOpen: boolean;
}

export const HeroSpotlight: React.FC<HeroSpotlightProps> = ({
  candidates,
  activeIndex,
  onChangeIndex,
  onPlayNow,
  onOpenDetails,
  isInMyList,
  onToggleMyList,
  isModalOpen,
}) => {
  const item = candidates[activeIndex] || candidates[0];
  const [trailerKey, setTrailerKey] = useState<string | null>(null);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [backdropError, setBackdropError] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    setBackdropError(false);
    setIsPreviewPlaying(false);
    setTrailerKey(null);

    if (!item) return;
    let cancelled = false;
    const mediaType = item.media_type === 'tv' ? 'tv' : 'movie';

    fetchMediaDetails(item.id, mediaType)
      .then((detail) => {
        if (cancelled) return;
        const bestTrailer = pickBestYouTubeTrailer(detail.videos?.results);
        if (bestTrailer) {
          setTrailerKey(bestTrailer.key);
        }
      })
      .catch(() => {
        // Ignore background trailer prefetch failure
      });

    return () => {
      cancelled = true;
    };
  }, [item?.id, item?.media_type]);

  // Pause hero preview automatically when Detail or Watch modal opens
  useEffect(() => {
    if (isModalOpen && isPreviewPlaying) {
      setIsPreviewPlaying(false);
    }
  }, [isModalOpen, isPreviewPlaying]);

  if (!item) return null;

  const title = getDisplayTitle(item);
  const year = getReleaseYear(item);
  const rating = item.vote_average ? item.vote_average.toFixed(1) : '8.2';
  const matchScore = Math.min(99, Math.max(84, Math.round((item.vote_average || 7.8) * 11)));
  const mediaLabel = item.media_type === 'tv' ? 'TV Series' : 'Feature Film';
  const genres = getGenreNamesFromIds(item.genre_ids, 3);
  const backdropUrl = getBackdropUrl(item.backdrop_path || item.poster_path, 'original');

  const sendYouTubeAudioCommand = (muteState: boolean) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const cmd = muteState ? 'mute' : 'unMute';
    win.postMessage(JSON.stringify({ event: 'command', func: cmd, args: [] }), '*');
    if (!muteState) {
      win.postMessage(
        JSON.stringify({ event: 'command', func: 'setVolume', args: [100] }),
        '*'
      );
    }
  };

  const handleTogglePreviewSound = () => {
    if (!trailerKey) {
      onOpenDetails(item);
      return;
    }
    if (!isPreviewPlaying) {
      setIsMuted(false);
      setIsPreviewPlaying(true);
      return;
    }
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    sendYouTubeAudioCommand(nextMuted);
  };

  const handlePrevSpotlight = () => {
    if (candidates.length <= 1) return;
    onChangeIndex((activeIndex - 1 + candidates.length) % candidates.length);
  };

  const handleNextSpotlight = () => {
    if (candidates.length <= 1) return;
    onChangeIndex((activeIndex + 1) % candidates.length);
  };

  return (
    <section
      aria-label="Featured Spotlight"
      className="relative w-full min-h-[520px] sm:min-h-[580px] lg:min-h-[640px] flex items-end overflow-hidden bg-[#0b0b0f] border-b border-white/10"
    >
      {/* Background Visual Layer: Backdrop or Live YouTube Trailer with Sound */}
      <div className="absolute inset-0 overflow-hidden">
        {isPreviewPlaying && trailerKey && !isModalOpen ? (
          <iframe
            ref={iframeRef}
            src={buildYouTubeEmbedUrl(trailerKey, {
              autoplay: true,
              muted: isMuted,
              loop: true,
            })}
            title={`${title} Official Preview`}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            className="w-full h-full object-cover scale-110 pointer-events-none"
          />
        ) : backdropUrl && !backdropError ? (
          <img
            src={backdropUrl}
            alt={title}
            referrerPolicy="no-referrer"
            onError={() => setBackdropError(true)}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#1f1216] via-[#12131a] to-[#0b0b0f] flex items-center justify-center">
            <Film className="w-24 h-24 text-red-600/25" />
          </div>
        )}

        {/* Measured Contrast Scrims for 10-foot Living Room Readability */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#0b0b0f] via-[#0b0b0f]/80 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0b0b0f] via-[#0b0b0f]/45 to-black/30" />
      </div>

      {/* Spotlight Foreground Content */}
      <div className="relative z-10 w-full px-6 sm:px-10 lg:px-14 pt-24 pb-10 sm:pb-12 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
        <div className="max-w-3xl">
          {/* Editorial Kicker */}
          <div className="text-xs sm:text-sm font-semibold tracking-wider uppercase text-red-500 mb-2">
            NetStream Spotlight · #{activeIndex + 1} Trending Today
          </div>

          {/* 10-Foot Display Headline */}
          <h1
            className="font-display text-3xl sm:text-5xl lg:text-6xl font-extrabold text-white tracking-tight leading-[1.08]"
            style={{ textWrap: 'balance' }}
          >
            {title}
          </h1>

          {/* Clean Unboxed Metadata Line (Zero-Pill Discipline) */}
          <div className="mt-3.5 flex flex-wrap items-center gap-2 sm:gap-2.5 text-sm sm:text-base lg:text-lg font-semibold text-slate-200 tabular-nums">
            <span className="text-emerald-400 font-extrabold">{matchScore}% Match</span>
            <span aria-hidden="true" className="text-slate-500">
              ·
            </span>
            <span className="text-amber-400 font-bold">★ {rating}</span>
            {year && (
              <>
                <span aria-hidden="true" className="text-slate-500">
                  ·
                </span>
                <span>{year}</span>
              </>
            )}
            <span aria-hidden="true" className="text-slate-500">
              ·
            </span>
            <span>{mediaLabel}</span>
            <span aria-hidden="true" className="text-slate-500">
              ·
            </span>
            <span>4K Ultra HD</span>
            {genres.length > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-500">
                  ·
                </span>
                <span className="text-slate-300">{genres.join(' / ')}</span>
              </>
            )}
          </div>

          {/* Synopsis */}
          <p className="mt-4 text-sm sm:text-base lg:text-lg text-slate-200/95 leading-relaxed line-clamp-3 max-w-2xl">
            {item.overview ||
              'Stream this acclaimed release in full high definition with multi-server playback and official trailer preview.'}
          </p>

          {/* Google TV Remote Action Bar */}
          <div className="mt-6 flex flex-wrap items-center gap-3.5 sm:gap-4">
            <button
              type="button"
              tabIndex={0}
              data-tv-focusable="true"
              data-tv-autofocus="true"
              data-tv-row="hero-actions"
              onClick={() => onPlayNow(item)}
              className="px-6 py-3.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-display text-base sm:text-lg font-extrabold flex items-center gap-2.5 shadow-lg shadow-red-950/60 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Play className="w-5 h-5 fill-white shrink-0" />
              <span>Play / Watch Now</span>
            </button>

            <button
              type="button"
              tabIndex={0}
              data-tv-focusable="true"
              data-tv-row="hero-actions"
              onClick={() => onOpenDetails(item)}
              className="px-6 py-3.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 text-white font-display text-base sm:text-lg font-bold flex items-center gap-2.5 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Info className="w-5 h-5 shrink-0" />
              <span>Details &amp; Full Info</span>
            </button>

            <button
              type="button"
              tabIndex={0}
              data-tv-focusable="true"
              data-tv-row="hero-actions"
              onClick={handleTogglePreviewSound}
              className={`px-5 py-3.5 rounded-xl border font-display text-base sm:text-lg font-bold flex items-center gap-2.5 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                isPreviewPlaying && !isMuted
                  ? 'bg-emerald-600/90 border-emerald-400 text-white'
                  : 'bg-[#141414]/90 hover:bg-white/20 border-white/25 text-slate-100'
              }`}
            >
              {isPreviewPlaying && !isMuted ? (
                <>
                  <Volume2 className="w-5 h-5 shrink-0" />
                  <span>Preview Sound: ON</span>
                </>
              ) : isPreviewPlaying && isMuted ? (
                <>
                  <VolumeX className="w-5 h-5 shrink-0" />
                  <span>Unmute Preview</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-5 h-5 shrink-0" />
                  <span>Trailer Preview (Sound)</span>
                </>
              )}
            </button>

            <button
              type="button"
              tabIndex={0}
              data-tv-focusable="true"
              data-tv-row="hero-actions"
              onClick={() => onToggleMyList(item)}
              className={`px-5 py-3.5 rounded-xl border font-display text-base sm:text-lg font-bold flex items-center gap-2 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                isInMyList
                  ? 'bg-white text-slate-950 border-white'
                  : 'bg-[#141414]/85 hover:bg-white/15 border-white/20 text-white'
              }`}
            >
              {isInMyList ? (
                <>
                  <Check className="w-5 h-5 shrink-0" />
                  <span>In My List</span>
                </>
              ) : (
                <>
                  <Plus className="w-5 h-5 shrink-0" />
                  <span>+ My List</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Side: Spotlight Switcher Controls for TV Remote */}
        {candidates.length > 1 && (
          <div className="flex items-center gap-2.5 self-start lg:self-end shrink-0">
            <button
              type="button"
              tabIndex={0}
              data-tv-focusable="true"
              data-tv-row="hero-actions"
              onClick={handlePrevSpotlight}
              aria-label="Previous Featured Title"
              className="w-12 h-12 rounded-xl bg-[#141414]/90 hover:bg-white/20 border border-white/20 text-white flex items-center justify-center focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <div className="px-3 py-2 rounded-lg bg-black/60 border border-white/10 text-xs sm:text-sm font-mono font-bold text-slate-300 tabular-nums">
              {activeIndex + 1} / {candidates.length}
            </div>
            <button
              type="button"
              tabIndex={0}
              data-tv-focusable="true"
              data-tv-row="hero-actions"
              onClick={handleNextSpotlight}
              aria-label="Next Featured Title"
              className="w-12 h-12 rounded-xl bg-[#141414]/90 hover:bg-white/20 border border-white/20 text-white flex items-center justify-center focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 cursor-pointer"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
