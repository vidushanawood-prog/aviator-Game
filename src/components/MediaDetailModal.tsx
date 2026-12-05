import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Play,
  Volume2,
  VolumeX,
  Plus,
  Check,
  ExternalLink,
  Server,
  Film,
  Tv,
  RefreshCw,
  Sparkles,
  User,
  AlertCircle,
} from 'lucide-react';
import {
  TMDBMediaItem,
  TMDBDetailedMedia,
  TMDBSeasonDetails,
  StreamServerId,
  fetchMediaDetails,
  fetchTVSeasonDetails,
  getDisplayTitle,
  getReleaseYear,
  getBackdropUrl,
  getPosterUrl,
  extractCertification,
  formatRuntime,
  pickBestYouTubeTrailer,
  buildStreamingServers,
} from '../services/tmdb';
import { focusElementSmoothly } from '../utils/useTVRemoteNav';

interface MediaDetailModalProps {
  item: TMDBMediaItem;
  initialMode: 'details' | 'player';
  onClose: () => void;
  onSelectSimilar: (item: TMDBMediaItem) => void;
  isInMyList: boolean;
  onToggleMyList: (item: TMDBMediaItem) => void;
}

export const MediaDetailModal: React.FC<MediaDetailModalProps> = ({
  item,
  initialMode,
  onClose,
  onSelectSimilar,
  isInMyList,
  onToggleMyList,
}) => {
  const [detail, setDetail] = useState<TMDBDetailedMedia | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Player & Preview state
  const [isPlayerVisible, setIsPlayerVisible] = useState<boolean>(initialMode === 'player');
  const [activeServerId, setActiveServerId] = useState<StreamServerId>(
    initialMode === 'player' ? 'vidsrc' : 'trailer'
  );
  const [soundMuted, setSoundMuted] = useState<boolean>(false);
  const [iframeLoading, setIframeLoading] = useState<boolean>(true);
  const [iframeKey, setIframeKey] = useState<number>(0);

  // TV Season & Episode selector state
  const [selectedSeason, setSelectedSeason] = useState<number>(1);
  const [selectedEpisode, setSelectedEpisode] = useState<number>(1);
  const [seasonDetails, setSeasonDetails] = useState<TMDBSeasonDetails | null>(null);
  const [loadingSeason, setLoadingSeason] = useState<boolean>(false);

  const modalScrollRef = useRef<HTMLDivElement | null>(null);
  const playerSectionRef = useRef<HTMLDivElement | null>(null);
  const playerIframeRef = useRef<HTMLIFrameElement | null>(null);
  const primaryFocusRef = useRef<HTMLButtonElement | null>(null);

  const mediaType = item.media_type === 'tv' ? 'tv' : 'movie';

  // Fetch full live TMDB details (videos, credits, similar, release_dates / content_ratings, external_ids)
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setSelectedSeason(1);
    setSelectedEpisode(1);
    setSeasonDetails(null);
    setIsPlayerVisible(initialMode === 'player');
    setActiveServerId(initialMode === 'player' ? 'vidsrc' : 'trailer');
    setIframeLoading(true);

    if (modalScrollRef.current) {
      modalScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }

    fetchMediaDetails(item.id, mediaType)
      .then((data) => {
        if (cancelled) return;
        setDetail(data);
        setLoading(false);

        // If user clicked Play Now and no VidSrc preference is needed, or if they want Trailer, ensure valid default
        if (initialMode === 'player') {
          setActiveServerId('vidsrc');
        } else {
          setActiveServerId('trailer');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Unable to load title details from TMDB.');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [item.id, mediaType, initialMode]);

  // Auto-focus primary button for Google TV remote when modal opens
  useEffect(() => {
    const timer = setTimeout(() => {
      if (primaryFocusRef.current) {
        focusElementSmoothly(primaryFocusRef.current);
      }
    }, 80);
    return () => clearTimeout(timer);
  }, [item.id]);

  // Fetch TV season episodes when mediaType is TV
  useEffect(() => {
    if (!detail || detail.media_type !== 'tv') return;
    let cancelled = false;
    setLoadingSeason(true);

    fetchTVSeasonDetails(detail.id, selectedSeason)
      .then((data) => {
        if (cancelled) return;
        setSeasonDetails(data);
        setLoadingSeason(false);
      })
      .catch(() => {
        if (cancelled) return;
        setLoadingSeason(false);
      });

    return () => {
      cancelled = true;
    };
  }, [detail?.id, detail?.media_type, selectedSeason]);

  const title = getDisplayTitle(detail || item);
  const year = getReleaseYear(detail || item);
  const rating = (detail?.vote_average || item.vote_average || 0).toFixed(1);
  const voteCount = detail?.vote_count || item.vote_count || 0;
  const certification = extractCertification(detail);
  const runtimeText = formatRuntime(detail);
  const backdropUrl = getBackdropUrl((detail || item).backdrop_path, 'original');
  const posterUrl = getPosterUrl((detail || item).poster_path, 'w500');
  const trailer = pickBestYouTubeTrailer(detail?.videos?.results);

  const servers = detail
    ? buildStreamingServers(detail, selectedSeason, selectedEpisode, soundMuted)
    : [];

  const activeServer =
    servers.find((s) => s.id === activeServerId) || servers[0] || null;

  const handleOpenPlayerWithServer = (serverId: StreamServerId, unmute = false) => {
    if (unmute) {
      setSoundMuted(false);
    }
    setActiveServerId(serverId);
    setIsPlayerVisible(true);
    setIframeLoading(true);
    setTimeout(() => {
      playerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleToggleSound = () => {
    const nextMuted = !soundMuted;
    setSoundMuted(nextMuted);

    // If YouTube trailer is currently playing, send instant postMessage command
    const win = playerIframeRef.current?.contentWindow;
    if (win && activeServer?.isTrailer) {
      const cmd = nextMuted ? 'mute' : 'unMute';
      win.postMessage(JSON.stringify({ event: 'command', func: cmd, args: [] }), '*');
      if (!nextMuted) {
        win.postMessage(
          JSON.stringify({ event: 'command', func: 'setVolume', args: [100] }),
          '*'
        );
      }
    } else if (!isPlayerVisible) {
      // Open trailer preview with sound if player wasn't open yet
      handleOpenPlayerWithServer('trailer', true);
    }
  };

  const handleTryNextServer = () => {
    if (!servers.length) return;
    const currentIndex = servers.findIndex((s) => s.id === activeServerId);
    const nextServer = servers[(currentIndex + 1) % servers.length];
    setActiveServerId(nextServer.id);
    setIframeLoading(true);
    setIframeKey((k) => k + 1);
  };

  const directors =
    detail?.credits?.crew?.filter((c) => c.job === 'Director').slice(0, 2) || [];
  const creators = detail?.created_by?.slice(0, 2) || [];
  const topCast = detail?.credits?.cast?.slice(0, 10) || [];
  const similarItems = detail?.similar?.results?.slice(0, 12) || [];
  const availableSeasons =
    detail?.seasons?.filter((s) => s.season_number > 0) || [];

  return (
    <div
      data-tv-scope="modal"
      role="dialog"
      aria-modal="true"
      aria-label={`${title} Details and Streaming Player`}
      className="fixed inset-0 z-50 bg-[#0b0b0f]/95 backdrop-blur-md overflow-y-auto"
      ref={modalScrollRef}
    >
      {/* Persistent Sticky Google TV Top Navigation Bar inside Modal */}
      <div className="sticky top-0 z-40 bg-[#0b0b0f]/95 backdrop-blur-md border-b border-white/15 px-6 sm:px-10 lg:px-14 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            ref={primaryFocusRef}
            type="button"
            tabIndex={0}
            data-tv-focusable="true"
            data-tv-autofocus="true"
            data-tv-row="modal-topbar"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-display text-sm sm:text-base font-extrabold flex items-center gap-2 shadow-lg shadow-red-950/50 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-5 h-5 shrink-0" />
            <span>Back to Movies</span>
          </button>

          <span className="hidden md:inline-block text-sm font-medium text-slate-400 truncate max-w-md">
            {title} {year ? `(${year})` : ''}
          </span>
        </div>

        {/* Quick Mode & Sound Controls in Sticky Header */}
        <div className="flex items-center flex-wrap gap-2.5">
          <button
            type="button"
            tabIndex={0}
            data-tv-focusable="true"
            data-tv-row="modal-topbar"
            onClick={() => handleOpenPlayerWithServer('vidsrc')}
            className={`px-4 py-2.5 rounded-xl font-display text-xs sm:text-sm font-bold flex items-center gap-2 border focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
              isPlayerVisible && activeServerId !== 'trailer'
                ? 'bg-white text-slate-950 border-white'
                : 'bg-[#141414] hover:bg-white/15 text-slate-200 border-white/20'
            }`}
          >
            <Server className="w-4 h-4 shrink-0" />
            <span>Multi-Server Player</span>
          </button>

          <button
            type="button"
            tabIndex={0}
            data-tv-focusable="true"
            data-tv-row="modal-topbar"
            onClick={() => handleOpenPlayerWithServer('trailer', true)}
            className={`px-4 py-2.5 rounded-xl font-display text-xs sm:text-sm font-bold flex items-center gap-2 border focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
              isPlayerVisible && activeServerId === 'trailer'
                ? 'bg-emerald-600 text-white border-emerald-400'
                : 'bg-[#141414] hover:bg-white/15 text-slate-200 border-white/20'
            }`}
          >
            <Volume2 className="w-4 h-4 shrink-0" />
            <span>Trailer &amp; Preview (Sound)</span>
          </button>

          {activeServer && (
            <a
              href={activeServer.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              tabIndex={0}
              data-tv-focusable="true"
              data-tv-row="modal-topbar"
              className="px-4 py-2.5 rounded-xl bg-[#141414] hover:bg-white/15 border border-white/20 text-slate-200 font-display text-xs sm:text-sm font-bold flex items-center gap-1.5 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 whitespace-nowrap shrink-0"
            >
              <span>Open Stream in New Tab</span>
              <ExternalLink className="w-4 h-4 shrink-0" />
            </a>
          )}
        </div>
      </div>

      {/* Main Content Container */}
      <div className="max-w-[1440px] mx-auto pb-20">
        {/* MULTI-SOURCE / MULTI-SERVER STREAMING PLAYER SECTION */}
        {isPlayerVisible && detail && (
          <section
            ref={playerSectionRef}
            aria-label="Multi-Server Streaming Player"
            className="px-6 sm:px-10 lg:px-14 pt-6 pb-8 bg-[#0e0e14] border-b border-white/10"
          >
            {/* Server Selection Header */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-red-500">
                  Multi-Source Streaming Stage · {detail.media_type === 'tv' ? `Season ${selectedSeason} · Episode ${selectedEpisode}` : 'Full Movie & Official Trailer'}
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white mt-0.5">
                  Select Server or Official Trailer Preview
                </h2>
              </div>

              {/* Quick Player Controls: Sound Toggle, Reload, Open in New Tab, Back to Movies */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  tabIndex={0}
                  data-tv-focusable="true"
                  data-tv-row="player-utility"
                  onClick={handleToggleSound}
                  className={`px-4 py-2.5 rounded-xl border font-display text-xs sm:text-sm font-bold flex items-center gap-2 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                    !soundMuted
                      ? 'bg-emerald-600/90 border-emerald-400 text-white'
                      : 'bg-[#141414] border-white/20 text-slate-200'
                  }`}
                >
                  {soundMuted ? (
                    <>
                      <VolumeX className="w-4 h-4 shrink-0" />
                      <span>Preview Sound: Muted (Click to Unmute)</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-4 h-4 shrink-0" />
                      <span>Preview Sound: Active</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  tabIndex={0}
                  data-tv-focusable="true"
                  data-tv-row="player-utility"
                  onClick={handleTryNextServer}
                  className="px-4 py-2.5 rounded-xl bg-[#141414] hover:bg-white/15 border border-white/20 text-white font-display text-xs sm:text-sm font-bold flex items-center gap-2 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="w-4 h-4 shrink-0" />
                  <span>Switch to Next Server</span>
                </button>

                {activeServer && (
                  <a
                    href={activeServer.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    tabIndex={0}
                    data-tv-focusable="true"
                    data-tv-row="player-utility"
                    className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-display text-xs sm:text-sm font-extrabold flex items-center gap-2 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 whitespace-nowrap shrink-0"
                  >
                    <span>Open Stream in New Tab</span>
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </a>
                )}

                <button
                  type="button"
                  tabIndex={0}
                  data-tv-focusable="true"
                  data-tv-row="player-utility"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-display text-xs sm:text-sm font-bold flex items-center gap-1.5 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                  <span>Back to Movies</span>
                </button>
              </div>
            </div>

            {/* 4 Remote-Selectable Server / Source Tabs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
              {servers.map((srv) => {
                const isSelected = srv.id === activeServerId;
                return (
                  <button
                    key={srv.id}
                    type="button"
                    tabIndex={0}
                    data-tv-focusable="true"
                    data-tv-row="server-tabs"
                    onClick={() => {
                      setActiveServerId(srv.id);
                      setIframeLoading(true);
                      setIframeKey((k) => k + 1);
                    }}
                    className={`p-3.5 rounded-xl border text-left flex flex-col justify-between gap-1.5 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 cursor-pointer ${
                      isSelected
                        ? 'bg-red-600/20 border-red-500 text-white shadow-lg shadow-red-950/40'
                        : 'bg-[#141414] hover:bg-white/10 border-white/15 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm sm:text-base font-extrabold text-white truncate">
                        {srv.shortLabel}
                      </span>
                      <span className="text-xs font-mono font-semibold text-red-400 shrink-0">
                        {srv.badge}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 line-clamp-1">
                      {srv.description}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* 16:9 Video Player Viewport (Never a Dead Pitch-Black Box) */}
            <div className="relative w-full aspect-video max-h-[72vh] rounded-2xl overflow-hidden bg-[#141414] border border-white/20 shadow-2xl">
              {activeServer && activeServer.embedUrl ? (
                <>
                  {/* Informative Status Backdrop behind/during iframe load */}
                  {iframeLoading && (
                    <div className="absolute inset-0 z-10 bg-[#101016]/90 flex flex-col items-center justify-center p-6 text-center">
                      <div className="w-12 h-12 rounded-full border-4 border-red-600 border-t-transparent animate-spin mb-4" />
                      <h3 className="font-display text-lg sm:text-xl font-bold text-white">
                        Connecting to {activeServer.label}...
                      </h3>
                      <p className="text-xs sm:text-sm font-mono text-slate-400 mt-1 max-w-xl break-all">
                        Source: {activeServer.embedUrl}
                      </p>
                      <p className="text-xs sm:text-sm text-slate-300 mt-3 max-w-lg">
                        If your TV browser or network blocks third-party embeds, switch to{' '}
                        <strong className="text-white">Official Trailer</strong> or click{' '}
                        <strong className="text-white">Open Stream in New Tab</strong> below.
                      </p>
                    </div>
                  )}

                  {/* Embed Iframe: allowFullScreen and NO sandbox attribute */}
                  <iframe
                    key={`${activeServer.id}-${selectedSeason}-${selectedEpisode}-${iframeKey}`}
                    ref={playerIframeRef}
                    src={activeServer.embedUrl}
                    title={`${title} - ${activeServer.label}`}
                    allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                    allowFullScreen
                    onLoad={() => setIframeLoading(false)}
                    className="relative z-0 w-full h-full border-0"
                  />
                </>
              ) : (
                /* Fallback Panel if no YouTube trailer key exists on TMDB for this item */
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-b from-[#1a1418] to-[#0b0b0f]">
                  <AlertCircle className="w-12 h-12 text-red-500 mb-3" />
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
                    Direct Embed Not Available on This Tab
                  </h3>
                  <p className="text-sm sm:text-base text-slate-300 mt-2 max-w-lg">
                    Switch to <strong className="text-white">Server 1 · VidSrc</strong> or{' '}
                    <strong className="text-white">Server 2 · 2Embed</strong> above, or open the
                    external stream directly in a new tab.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      tabIndex={0}
                      data-tv-focusable="true"
                      data-tv-row="player-fallback"
                      onClick={() => setActiveServerId('vidsrc')}
                      className="px-5 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-display text-sm font-extrabold focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 transition-all cursor-pointer"
                    >
                      Switch to Server 1 (VidSrc)
                    </button>
                    {activeServer && (
                      <a
                        href={activeServer.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        tabIndex={0}
                        data-tv-focusable="true"
                        data-tv-row="player-fallback"
                        className="px-5 py-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-display text-sm font-bold flex items-center gap-2 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 transition-all"
                      >
                        <span>Open in New Tab</span>
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Persistent Anti-Black-Screen Guidance & Active Source URL Footer */}
            <div className="mt-3.5 p-3.5 rounded-xl bg-[#141414] border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-semibold text-slate-200 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-red-500 shrink-0" />
                  <span>Active Source: {activeServer?.label}</span>
                </div>
                <div className="text-xs font-mono text-slate-400 truncate mt-0.5">
                  {activeServer?.embedUrl || activeServer?.externalUrl}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {activeServerId !== 'trailer' && (
                  <button
                    type="button"
                    tabIndex={0}
                    data-tv-focusable="true"
                    data-tv-row="player-footer"
                    onClick={() => handleOpenPlayerWithServer('trailer', true)}
                    className="px-3.5 py-2 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-emerald-200 text-xs font-bold focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 transition-all cursor-pointer whitespace-nowrap"
                  >
                    Switch to Official Trailer (Instant Audio)
                  </button>
                )}
                <button
                  type="button"
                  tabIndex={0}
                  data-tv-focusable="true"
                  data-tv-row="player-footer"
                  onClick={handleTryNextServer}
                  className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-slate-200 text-xs font-bold focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 transition-all cursor-pointer whitespace-nowrap"
                >
                  Try Another Server
                </button>
                {activeServer && (
                  <a
                    href={activeServer.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    tabIndex={0}
                    data-tv-focusable="true"
                    data-tv-row="player-footer"
                    className="px-3.5 py-2 rounded-lg bg-red-600/25 hover:bg-red-600/40 border border-red-500/40 text-red-200 text-xs font-bold flex items-center gap-1.5 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 transition-all whitespace-nowrap"
                  >
                    <span>Open External Stream</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          </section>
        )}

        {/* RICH NETFLIX-STYLE MOVIE / TV DETAILS HEADER */}
        <section className="relative overflow-hidden border-b border-white/10">
          {/* Backdrop Image with Measured Contrast Scrim */}
          <div className="absolute inset-0">
            {backdropUrl && (
              <img
                src={backdropUrl}
                alt={title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover opacity-35"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0b0b0f] via-[#0b0b0f]/85 to-[#0b0b0f]/60" />
          </div>

          <div className="relative z-10 px-6 sm:px-10 lg:px-14 py-8 sm:py-10 flex flex-col md:flex-row items-start gap-7 lg:gap-10">
            {/* High-Resolution Poster */}
            <div className="w-44 sm:w-56 lg:w-64 shrink-0 rounded-2xl overflow-hidden bg-[#141414] border border-white/15 shadow-2xl">
              {posterUrl ? (
                <img
                  src={posterUrl}
                  alt={title}
                  referrerPolicy="no-referrer"
                  className="w-full aspect-[2/3] object-cover"
                />
              ) : (
                <div className="w-full aspect-[2/3] flex flex-col items-center justify-center p-4 text-center bg-[#181820]">
                  <Film className="w-12 h-12 text-red-600 mb-2" />
                  <span className="font-display text-sm font-bold text-white">{title}</span>
                </div>
              )}
            </div>

            {/* Primary Details, Metadata, Synopsis & Action Buttons */}
            <div className="flex-1 min-w-0">
              <div className="text-xs sm:text-sm font-bold uppercase tracking-wider text-red-500">
                {mediaType === 'tv' ? 'NetStream Series Spotlight' : 'NetStream Feature Film'}
                {detail?.status ? ` · ${detail.status}` : ''}
              </div>

              <h1
                className="font-display text-2xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight mt-1"
                style={{ textWrap: 'balance' }}
              >
                {title}
              </h1>

              {detail?.tagline && (
                <p className="text-base sm:text-lg italic text-slate-300 mt-2">
                  “{detail.tagline}”
                </p>
              )}

              {/* Clean Unboxed Metadata Line (Zero-Pill Discipline) */}
              <div className="mt-4 flex flex-wrap items-center gap-2 sm:gap-2.5 text-sm sm:text-base lg:text-lg font-semibold text-slate-200 tabular-nums">
                <span className="text-amber-400 font-extrabold">
                  ★ {rating}
                </span>
                {voteCount > 0 && (
                  <span className="text-slate-400 text-sm">
                    ({voteCount.toLocaleString()} votes)
                  </span>
                )}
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
                <span className="text-slate-100 font-bold">{certification}</span>
                {runtimeText && (
                  <>
                    <span aria-hidden="true" className="text-slate-500">
                      ·
                    </span>
                    <span>{runtimeText}</span>
                  </>
                )}
                {detail?.genres && detail.genres.length > 0 && (
                  <>
                    <span aria-hidden="true" className="text-slate-500">
                      ·
                    </span>
                    <span className="text-red-400">
                      {detail.genres.map((g) => g.name).join(' / ')}
                    </span>
                  </>
                )}
              </div>

              {/* Full Plot Synopsis */}
              <p className="mt-5 text-base sm:text-lg text-slate-200 leading-relaxed max-w-3xl">
                {detail?.overview ||
                  item.overview ||
                  'No synopsis available for this title.'}
              </p>

              {/* Director / Creators & Key Credits Summary */}
              <div className="mt-5 pt-4 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-slate-300">
                {directors.length > 0 && (
                  <div>
                    <span className="text-slate-400">Directed by: </span>
                    <span className="font-semibold text-white">
                      {directors.map((d) => d.name).join(', ')}
                    </span>
                  </div>
                )}
                {creators.length > 0 && (
                  <div>
                    <span className="text-slate-400">Created by: </span>
                    <span className="font-semibold text-white">
                      {creators.map((c) => c.name).join(', ')}
                    </span>
                  </div>
                )}
                {detail?.imdb_id && (
                  <div>
                    <span className="text-slate-400">IMDb Reference: </span>
                    <span className="font-mono font-semibold text-slate-200">
                      {detail.imdb_id} · TMDB #{detail.id}
                    </span>
                  </div>
                )}
                {trailer && (
                  <div>
                    <span className="text-slate-400">Official Video: </span>
                    <span className="font-semibold text-emerald-400">
                      {trailer.name} (YouTube HD)
                    </span>
                  </div>
                )}
              </div>

              {/* Detail View Primary Action Buttons (Google TV Remote Focusable) */}
              <div className="mt-6 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  tabIndex={0}
                  data-tv-focusable="true"
                  data-tv-row="detail-actions"
                  onClick={() => handleOpenPlayerWithServer('vidsrc')}
                  className="px-6 py-3.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-display text-base sm:text-lg font-extrabold flex items-center gap-2.5 shadow-lg shadow-red-950/60 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Play className="w-5 h-5 fill-white shrink-0" />
                  <span>Play / Watch (Multi-Server)</span>
                </button>

                <button
                  type="button"
                  tabIndex={0}
                  data-tv-focusable="true"
                  data-tv-row="detail-actions"
                  onClick={() => handleOpenPlayerWithServer('trailer', true)}
                  className="px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-display text-base sm:text-lg font-bold flex items-center gap-2.5 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Volume2 className="w-5 h-5 shrink-0" />
                  <span>Trailer &amp; Preview (With Sound)</span>
                </button>

                <button
                  type="button"
                  tabIndex={0}
                  data-tv-focusable="true"
                  data-tv-row="detail-actions"
                  onClick={() => onToggleMyList(detail || item)}
                  className={`px-5 py-3.5 rounded-xl border font-display text-base sm:text-lg font-bold flex items-center gap-2 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                    isInMyList
                      ? 'bg-white text-slate-950 border-white'
                      : 'bg-[#141414] hover:bg-white/15 border-white/20 text-white'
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

                <button
                  type="button"
                  tabIndex={0}
                  data-tv-focusable="true"
                  data-tv-row="detail-actions"
                  onClick={onClose}
                  className="px-5 py-3.5 rounded-xl bg-[#141414] hover:bg-white/15 border border-white/25 text-slate-100 font-display text-base sm:text-lg font-bold flex items-center gap-2 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="w-5 h-5 shrink-0" />
                  <span>Back to Movies</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Loading / Error State Indicator */}
        {loading && (
          <div className="px-6 sm:px-10 lg:px-14 py-12 flex items-center gap-3 text-slate-300">
            <div className="w-6 h-6 rounded-full border-2 border-red-600 border-t-transparent animate-spin" />
            <span className="text-base font-medium">
              Loading live TMDB credits, video streams, and recommendations...
            </span>
          </div>
        )}

        {error && (
          <div className="mx-6 sm:mx-10 lg:mx-14 my-6 p-4 rounded-xl bg-red-950/50 border border-red-500/40 text-red-200 text-sm">
            {error}
          </div>
        )}

        {/* TV SERIES SEASON & EPISODE SELECTOR */}
        {detail && detail.media_type === 'tv' && availableSeasons.length > 0 && (
          <section
            aria-label="Seasons and Episodes"
            className="px-6 sm:px-10 lg:px-14 py-8 border-b border-white/10"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
              <div>
                <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
                  <Tv className="w-6 h-6 text-red-500" />
                  <span>Seasons &amp; Episodes</span>
                </h2>
                <p className="text-sm text-slate-400 mt-0.5">
                  Select any season and episode below to launch immediate streaming
                </p>
              </div>

              {/* Season Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
                {availableSeasons.map((season) => {
                  const isActive = season.season_number === selectedSeason;
                  return (
                    <button
                      key={season.id}
                      type="button"
                      tabIndex={0}
                      data-tv-focusable="true"
                      data-tv-row="tv-seasons"
                      onClick={() => {
                        setSelectedSeason(season.season_number);
                        setSelectedEpisode(1);
                      }}
                      className={`px-4 py-2 rounded-xl font-display text-sm font-bold border focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-red-600 text-white border-red-500'
                          : 'bg-[#141414] hover:bg-white/15 text-slate-300 border-white/15'
                      }`}
                    >
                      Season {season.season_number} ({season.episode_count} eps)
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Episodes Grid */}
            {loadingSeason ? (
              <div className="py-6 text-sm text-slate-400">
                Loading Season {selectedSeason} episodes...
              </div>
            ) : seasonDetails && seasonDetails.episodes?.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {seasonDetails.episodes.map((ep) => {
                  const isCurrentEp = ep.episode_number === selectedEpisode;
                  const stillUrl = getBackdropUrl(ep.still_path, 'w780');
                  return (
                    <button
                      key={ep.id}
                      type="button"
                      tabIndex={0}
                      data-tv-focusable="true"
                      data-tv-row="tv-episodes"
                      onClick={() => {
                        setSelectedEpisode(ep.episode_number);
                        handleOpenPlayerWithServer(
                          activeServerId === 'trailer' ? 'vidsrc' : activeServerId
                        );
                      }}
                      className={`p-3.5 rounded-xl border text-left flex gap-3.5 items-start focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 cursor-pointer ${
                        isCurrentEp
                          ? 'bg-red-600/20 border-red-500 text-white'
                          : 'bg-[#141414] hover:bg-white/10 border-white/10 text-slate-200'
                      }`}
                    >
                      <div className="w-28 aspect-video rounded-lg overflow-hidden bg-[#1e1e26] shrink-0 relative">
                        {stillUrl ? (
                          <img
                            src={stillUrl}
                            alt={ep.name}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-500">
                            <Play className="w-6 h-6" />
                          </div>
                        )}
                        <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-[11px] font-mono font-bold text-white">
                          S{selectedSeason}:E{ep.episode_number}
                        </div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-display text-sm sm:text-base font-bold text-white line-clamp-1">
                          {ep.episode_number}. {ep.name}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
                          {ep.runtime ? `${ep.runtime}m` : 'Full Episode'}
                          {ep.air_date ? ` · ${ep.air_date.slice(0, 4)}` : ''}
                        </div>
                        <p className="text-xs text-slate-300 mt-1 line-clamp-2">
                          {ep.overview || 'Stream this episode across multiple servers.'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </section>
        )}

        {/* CAST & CREW HIGHLIGHTS */}
        {topCast.length > 0 && (
          <section
            aria-label="Cast and Crew"
            className="px-6 sm:px-10 lg:px-14 py-8 border-b border-white/10"
          >
            <h2 className="font-display text-2xl font-bold text-white mb-4">
              Featured Cast &amp; Stars
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
              {topCast.map((actor) => {
                const profileUrl = getPosterUrl(actor.profile_path, 'w342');
                return (
                  <div
                    key={actor.id}
                    className="p-3 rounded-xl bg-[#141414] border border-white/10 flex items-center gap-3"
                  >
                    <div className="w-14 h-14 rounded-full overflow-hidden bg-[#1e1e26] shrink-0 flex items-center justify-center">
                      {profileUrl ? (
                        <img
                          src={profileUrl}
                          alt={actor.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-6 h-6 text-slate-500" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-sm font-bold text-white truncate">
                        {actor.name}
                      </div>
                      <div className="text-xs text-slate-400 truncate mt-0.5">
                        {actor.character || 'Cast'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* MORE LIKE THIS (SIMILAR TITLES FROM LIVE TMDB) */}
        {similarItems.length > 0 && (
          <section aria-label="More Like This" className="px-6 sm:px-10 lg:px-14 py-8">
            <div className="flex items-center justify-between gap-4 mb-5">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">
                  More Like This
                </h2>
                <p className="text-sm text-slate-400 mt-0.5">
                  Select any recommendation with your remote or mouse to view full details &amp; stream
                </p>
              </div>

              <button
                type="button"
                tabIndex={0}
                data-tv-focusable="true"
                data-tv-row="similar-header"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-display text-sm font-bold flex items-center gap-2 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Movies</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {similarItems.map((sim) => {
                const simTitle = getDisplayTitle(sim);
                const simYear = getReleaseYear(sim);
                const simRating = sim.vote_average ? sim.vote_average.toFixed(1) : 'NR';
                const simPoster = getPosterUrl(sim.poster_path || sim.backdrop_path, 'w342');

                return (
                  <button
                    key={`${sim.media_type}-${sim.id}`}
                    type="button"
                    tabIndex={0}
                    data-tv-focusable="true"
                    data-tv-row="similar-grid"
                    onClick={() => onSelectSimilar(sim)}
                    className="group text-left rounded-xl overflow-hidden bg-[#141414] border border-white/10 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 hover:border-white/30 transition-all duration-150 cursor-pointer"
                  >
                    <div className="aspect-[2/3] w-full bg-[#1a1a22] relative overflow-hidden">
                      {simPoster ? (
                        <img
                          src={simPoster}
                          alt={simTitle}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center p-3 text-center">
                          <Film className="w-8 h-8 text-red-600/60" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent" />
                      <div className="absolute bottom-2 left-2.5 right-2.5">
                        <div className="font-display text-sm font-bold text-white line-clamp-1">
                          {simTitle}
                        </div>
                        <div className="text-xs text-slate-300 mt-0.5 tabular-nums">
                          <span className="text-emerald-400 font-bold">★ {simRating}</span>
                          {simYear ? ` · ${simYear}` : ''}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
