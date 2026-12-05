import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  X,
  ArrowLeft,
  Film,
  RefreshCw,
  Tv,
  Bookmark,
} from 'lucide-react';
import {
  TMDBMediaItem,
  CatalogRowData,
  fetchNetStreamCatalog,
  searchTMDBMulti,
  getDisplayTitle,
} from './services/tmdb';
import { useTVRemoteNav, focusElementSmoothly } from './utils/useTVRemoteNav';
import { HeroSpotlight } from './components/HeroSpotlight';
import { MediaRow } from './components/MediaRow';
import { MediaCard } from './components/MediaCard';
import { MediaDetailModal } from './components/MediaDetailModal';

type NavCategory = 'all' | 'movies' | 'tv' | 'top_rated' | 'my_list';

const MY_LIST_STORAGE_KEY = 'netstream_my_list_v1';

const GENRE_FILTERS: Array<{ id: number | null; label: string }> = [
  { id: null, label: 'All Genres' },
  { id: 28, label: 'Action' },
  { id: 878, label: 'Sci-Fi' },
  { id: 80, label: 'Crime' },
  { id: 53, label: 'Thriller' },
  { id: 35, label: 'Comedy' },
  { id: 18, label: 'Drama' },
];

export function App() {
  const [rows, setRows] = useState<CatalogRowData[]>([]);
  const [heroCandidates, setHeroCandidates] = useState<TMDBMediaItem[]>([]);
  const [heroIndex, setHeroIndex] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Navigation & Filtering
  const [activeCategory, setActiveCategory] = useState<NavCategory>('all');
  const [selectedGenreId, setSelectedGenreId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<TMDBMediaItem[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);

  // Selected Media for Rich Detail & Multi-Server Player Modal
  const [selectedMedia, setSelectedMedia] = useState<TMDBMediaItem | null>(null);
  const [modalInitialMode, setModalInitialMode] = useState<'details' | 'player'>('details');

  // Personal Watchlist ("My List") persisted in localStorage
  const [myList, setMyList] = useState<TMDBMediaItem[]>(() => {
    try {
      const raw = localStorage.getItem(MY_LIST_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return [];
  });

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const lastFocusedElementRef = useRef<HTMLElement | null>(null);

  const loadCatalog = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchNetStreamCatalog();
      setRows(data.rows);
      setHeroCandidates(data.heroCandidates);
      setHeroIndex(0);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to connect to live TMDB catalog.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCatalog();
  }, []);

  // Persist My List changes
  useEffect(() => {
    try {
      localStorage.setItem(MY_LIST_STORAGE_KEY, JSON.stringify(myList));
    } catch {
      // Ignore quota errors
    }
  }, [myList]);

  // Live debounced TMDB multi-search
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);
    const timer = setTimeout(() => {
      searchTMDBMulti(trimmed)
        .then((results) => {
          if (cancelled) return;
          setSearchResults(results);
          setIsSearching(false);
        })
        .catch(() => {
          if (cancelled) return;
          setIsSearching(false);
        });
    }, 260);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const myListIds = useMemo(() => {
    const set = new Set<string>();
    myList.forEach((item) => {
      set.add(`${item.media_type || 'movie'}-${item.id}`);
    });
    return set;
  }, [myList]);

  const handleToggleMyList = (item: TMDBMediaItem, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    const key = `${item.media_type || 'movie'}-${item.id}`;
    setMyList((prev) => {
      const exists = prev.some(
        (i) => `${i.media_type || 'movie'}-${i.id}` === key
      );
      if (exists) {
        return prev.filter((i) => `${i.media_type || 'movie'}-${i.id}` !== key);
      }
      return [item, ...prev];
    });
  };

  const handleOpenDetails = (item: TMDBMediaItem) => {
    lastFocusedElementRef.current = document.activeElement as HTMLElement | null;
    setModalInitialMode('details');
    setSelectedMedia(item);
  };

  const handlePlayNow = (item: TMDBMediaItem) => {
    lastFocusedElementRef.current = document.activeElement as HTMLElement | null;
    setModalInitialMode('player');
    setSelectedMedia(item);
  };

  const handleCloseModal = () => {
    setSelectedMedia(null);
    setTimeout(() => {
      if (lastFocusedElementRef.current && lastFocusedElementRef.current.isConnected) {
        focusElementSmoothly(lastFocusedElementRef.current);
      }
    }, 60);
  };

  const handleBackToMainMovies = () => {
    setSelectedMedia(null);
    setSearchQuery('');
    setSelectedGenreId(null);
    setActiveCategory('all');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Enable Google TV D-Pad & Keyboard Spatial Navigation
  useTVRemoteNav({
    isModalOpen: Boolean(selectedMedia),
    onBack: () => {
      if (selectedMedia) {
        handleCloseModal();
      } else if (
        searchQuery.trim() !== '' ||
        activeCategory !== 'all' ||
        selectedGenreId !== null
      ) {
        handleBackToMainMovies();
      }
    },
  });

  // Deduplicated pool of all live catalog items for category/genre views
  const allCatalogItems = useMemo(() => {
    const map = new Map<string, TMDBMediaItem>();
    rows.forEach((row) => {
      row.items.forEach((item) => {
        const key = `${item.media_type || 'movie'}-${item.id}`;
        if (!map.has(key)) {
          map.set(key, item);
        }
      });
    });
    return Array.from(map.values());
  }, [rows]);

  // Filtered rows when on 'all' home view with optional genre filter
  const visibleRows = useMemo(() => {
    if (!selectedGenreId) return rows;
    return rows
      .map((row) => ({
        ...row,
        items: row.items.filter((item) =>
          item.genre_ids?.includes(selectedGenreId)
        ),
      }))
      .filter((row) => row.items.length > 0);
  }, [rows, selectedGenreId]);

  // Filtered grid items when viewing a specific category tab or search
  const categoryGridItems = useMemo(() => {
    let base: TMDBMediaItem[] = [];
    if (activeCategory === 'movies') {
      base = allCatalogItems.filter((i) => i.media_type === 'movie');
    } else if (activeCategory === 'tv') {
      base = allCatalogItems.filter((i) => i.media_type === 'tv');
    } else if (activeCategory === 'top_rated') {
      base = [...allCatalogItems].sort(
        (a, b) => (b.vote_average || 0) - (a.vote_average || 0)
      );
    } else if (activeCategory === 'my_list') {
      base = myList;
    }

    if (selectedGenreId) {
      base = base.filter((i) => i.genre_ids?.includes(selectedGenreId));
    }
    return base;
  }, [activeCategory, allCatalogItems, myList, selectedGenreId]);

  const currentHeroItem = heroCandidates[heroIndex] || heroCandidates[0];
  const isFilteredView =
    searchQuery.trim().length > 0 ||
    activeCategory !== 'all' ||
    selectedGenreId !== null;

  return (
    <div
      data-tv-scope="catalog"
      className="min-h-screen bg-[#0b0b0f] text-slate-100 flex flex-col selection:bg-red-600 selection:text-white"
    >
      {/* STRICT 3-ZONE TOP BAR CONTRACT */}
      <header className="sticky top-0 z-30 bg-[#0b0b0f]/95 backdrop-blur-md border-b border-white/10 px-6 sm:px-10 lg:px-14 py-4 flex items-center justify-between gap-8">
        {/* Zone 1: Single Text Element Brand Wordmark */}
        <button
          type="button"
          tabIndex={0}
          data-tv-focusable="true"
          data-tv-row="topbar"
          onClick={handleBackToMainMovies}
          className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-red-600 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 rounded-lg px-2 py-0.5 transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
        >
          NETSTREAM
        </button>

        {/* Zone 2: 5 Concise Single-Line Navigation Links */}
        <nav
          aria-label="Primary Catalog Navigation"
          className="flex items-center gap-3 sm:gap-6 overflow-x-auto no-scrollbar py-1"
        >
          {(
            [
              { id: 'all', label: 'Home' },
              { id: 'movies', label: 'Movies' },
              { id: 'tv', label: 'TV Series' },
              { id: 'top_rated', label: 'Top Rated' },
              { id: 'my_list', label: `My List (${myList.length})` },
            ] as Array<{ id: NavCategory; label: string }>
          ).map((nav) => {
            const isActive = activeCategory === nav.id && searchQuery.trim() === '';
            return (
              <button
                key={nav.id}
                type="button"
                tabIndex={0}
                data-tv-focusable="true"
                data-tv-row="topbar"
                onClick={() => {
                  setSearchQuery('');
                  setActiveCategory(nav.id);
                }}
                className={`px-3 py-1.5 rounded-lg font-display text-sm sm:text-base lg:text-lg font-bold transition-all duration-150 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-white underline decoration-red-600 decoration-2 underline-offset-8'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {nav.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary Action (Back to Movies when filtered, or Focus Search) */}
        <div className="shrink-0">
          {isFilteredView ? (
            <button
              type="button"
              tabIndex={0}
              data-tv-focusable="true"
              data-tv-row="topbar"
              onClick={handleBackToMainMovies}
              className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-display text-sm sm:text-base font-extrabold flex items-center gap-2 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Back to Movies</span>
            </button>
          ) : (
            <button
              type="button"
              tabIndex={0}
              data-tv-focusable="true"
              data-tv-row="topbar"
              onClick={() => {
                if (searchInputRef.current) {
                  focusElementSmoothly(searchInputRef.current);
                }
              }}
              className="px-4 py-2.5 rounded-xl bg-[#141414] hover:bg-white/15 border border-white/20 text-white font-display text-sm sm:text-base font-bold flex items-center gap-2 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="w-4 h-4 text-red-500 shrink-0" />
              <span>Search Catalog</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col">
        {/* Show Hero Spotlight on Main Catalog Home */}
        {activeCategory === 'all' && searchQuery.trim() === '' && currentHeroItem && (
          <HeroSpotlight
            candidates={heroCandidates}
            activeIndex={heroIndex}
            onChangeIndex={setHeroIndex}
            onPlayNow={handlePlayNow}
            onOpenDetails={handleOpenDetails}
            isInMyList={myListIds.has(
              `${currentHeroItem.media_type || 'movie'}-${currentHeroItem.id}`
            )}
            onToggleMyList={handleToggleMyList}
            isModalOpen={Boolean(selectedMedia)}
          />
        )}

        {/* Workspace Toolbar: Search Bar, Genre Filter Controls & Back to Movies Button */}
        <section
          aria-label="Search and Genre Filters"
          className="px-6 sm:px-10 lg:px-14 py-5 bg-[#101016] border-b border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          {/* Live TMDB Search Bar */}
          <div className="relative flex-1 max-w-xl">
            <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              tabIndex={0}
              data-tv-focusable="true"
              data-tv-row="toolbar"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search live TMDB movies, TV shows, actors..."
              aria-label="Search live TMDB movies and TV shows"
              className="w-full pl-12 pr-12 py-3 rounded-xl bg-[#141414] border border-white/20 text-white placeholder-slate-400 text-sm sm:text-base font-medium focus:outline-none focus:ring-4 focus:ring-red-600 focus:border-red-500 transition-all duration-150"
            />
            {searchQuery && (
              <button
                type="button"
                tabIndex={0}
                data-tv-focusable="true"
                data-tv-row="toolbar"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search query"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-white/10 hover:bg-red-600 text-white flex items-center justify-center focus:outline-none focus:ring-4 focus:ring-red-600 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Interactive Genre Filter Tabs & Back to Movies Escape Action */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
            {GENRE_FILTERS.map((g) => {
              const isSelected = selectedGenreId === g.id;
              return (
                <button
                  key={String(g.id)}
                  type="button"
                  tabIndex={0}
                  data-tv-focusable="true"
                  data-tv-row="toolbar"
                  onClick={() => setSelectedGenreId(g.id)}
                  className={`px-4 py-2.5 rounded-xl font-display text-xs sm:text-sm font-bold border focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-red-600 text-white border-red-500'
                      : 'bg-[#141414] hover:bg-white/15 text-slate-300 border-white/15'
                  }`}
                >
                  {g.label}
                </button>
              );
            })}

            {isFilteredView && (
              <button
                type="button"
                tabIndex={0}
                data-tv-focusable="true"
                data-tv-row="toolbar"
                onClick={handleBackToMainMovies}
                className="px-4 py-2.5 rounded-xl bg-white text-slate-950 hover:bg-slate-200 font-display text-xs sm:text-sm font-extrabold flex items-center gap-1.5 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>Back to All Movies</span>
              </button>
            )}
          </div>
        </section>

        {/* Catalog Loading State */}
        {loading && (
          <div className="px-6 sm:px-10 lg:px-14 py-12">
            <div className="flex items-center gap-3 text-slate-300 mb-6">
              <div className="w-6 h-6 rounded-full border-2 border-red-600 border-t-transparent animate-spin" />
              <span className="font-display text-lg font-bold">
                Loading live TMDB v3 catalog for Google TV...
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-5">
              {Array.from({ length: 12 }).map((_, i) => (
                <div
                  key={i}
                  className="aspect-[2/3] rounded-xl bg-[#141414] border border-white/10 animate-pulse"
                />
              ))}
            </div>
          </div>
        )}

        {/* Catalog Error State */}
        {!loading && error && (
          <div className="px-6 sm:px-10 lg:px-14 py-16 flex flex-col items-center justify-center text-center">
            <Film className="w-14 h-14 text-red-600 mb-3" />
            <h2 className="font-display text-2xl font-bold text-white">
              Unable to Reach Live TMDB Catalog
            </h2>
            <p className="text-sm sm:text-base text-slate-400 mt-1 max-w-md">
              {error}
            </p>
            <button
              type="button"
              tabIndex={0}
              data-tv-focusable="true"
              onClick={loadCatalog}
              className="mt-5 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-display text-base font-bold flex items-center gap-2 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 transition-all cursor-pointer"
            >
              <RefreshCw className="w-5 h-5" />
              <span>Retry Live Connection</span>
            </button>
          </div>
        )}

        {/* VIEW 1: LIVE SEARCH RESULTS GRID */}
        {!loading && !error && searchQuery.trim().length > 0 && (
          <section className="px-6 sm:px-10 lg:px-14 py-8">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                  Search Results for “{searchQuery.trim()}”
                </h2>
                <p className="text-sm text-slate-400 mt-0.5">
                  {isSearching
                    ? 'Searching live TMDB catalog...'
                    : `Found ${searchResults.length} matching movies and TV series`}
                </p>
              </div>

              <button
                type="button"
                tabIndex={0}
                data-tv-focusable="true"
                data-tv-row="search-header"
                onClick={handleBackToMainMovies}
                className="px-5 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-display text-sm sm:text-base font-extrabold flex items-center gap-2 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 transition-all cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
                <span>Back to Movies</span>
              </button>
            </div>

            {searchResults.length === 0 && !isSearching ? (
              <div className="p-12 rounded-2xl bg-[#141414] border border-white/10 text-center">
                <p className="text-lg font-semibold text-slate-200">
                  No titles matched “{searchQuery}”.
                </p>
                <p className="text-sm text-slate-400 mt-1">
                  Try another movie title, TV series, or return to the full catalog.
                </p>
                <button
                  type="button"
                  tabIndex={0}
                  data-tv-focusable="true"
                  onClick={handleBackToMainMovies}
                  className="mt-5 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-display text-sm font-bold inline-flex items-center gap-2 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 transition-all cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Movies</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-5">
                {searchResults.map((item) => {
                  const key = `${item.media_type || 'movie'}-${item.id}`;
                  return (
                    <MediaCard
                      key={key}
                      item={item}
                      rowId="search-grid"
                      onSelect={handleOpenDetails}
                      isInMyList={myListIds.has(key)}
                      onToggleMyList={handleToggleMyList}
                    />
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* VIEW 2: CATEGORY GRID VIEW (Movies / TV Series / Top Rated / My List) */}
        {!loading &&
          !error &&
          searchQuery.trim().length === 0 &&
          activeCategory !== 'all' && (
            <section className="px-6 sm:px-10 lg:px-14 py-8">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white flex items-center gap-3">
                    {activeCategory === 'movies' && <Film className="w-8 h-8 text-red-500" />}
                    {activeCategory === 'tv' && <Tv className="w-8 h-8 text-red-500" />}
                    {activeCategory === 'my_list' && (
                      <Bookmark className="w-8 h-8 text-red-500" />
                    )}
                    <span>
                      {activeCategory === 'movies' && 'Feature Movies Catalog'}
                      {activeCategory === 'tv' && 'TV Series & Shows'}
                      {activeCategory === 'top_rated' && 'Highest Rated on TMDB'}
                      {activeCategory === 'my_list' && 'My Saved Watchlist'}
                    </span>
                  </h1>
                  <p className="text-sm sm:text-base text-slate-400 mt-1">
                    Use Google TV D-pad arrows and Enter to open any title, or press Back to return to Home
                  </p>
                </div>

                <button
                  type="button"
                  tabIndex={0}
                  data-tv-focusable="true"
                  data-tv-row="category-header"
                  onClick={handleBackToMainMovies}
                  className="px-5 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-display text-sm sm:text-base font-extrabold flex items-center gap-2 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 transition-all cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                  <span>Back to Movies</span>
                </button>
              </div>

              {categoryGridItems.length === 0 ? (
                <div className="p-12 rounded-2xl bg-[#141414] border border-white/10 text-center">
                  <p className="text-lg font-bold text-white">
                    {activeCategory === 'my_list'
                      ? 'Your Watchlist is Empty'
                      : 'No Titles Match This Genre Filter'}
                  </p>
                  <p className="text-sm text-slate-400 mt-1">
                    {activeCategory === 'my_list'
                      ? 'Select any movie or TV show and press "+ My List" to save it here.'
                      : 'Reset the genre filter or return to the main movies catalog.'}
                  </p>
                  <button
                    type="button"
                    tabIndex={0}
                    data-tv-focusable="true"
                    onClick={handleBackToMainMovies}
                    className="mt-5 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-display text-sm font-bold inline-flex items-center gap-2 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 transition-all cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to Movies</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-5">
                  {categoryGridItems.map((item) => {
                    const key = `${item.media_type || 'movie'}-${item.id}`;
                    return (
                      <MediaCard
                        key={key}
                        item={item}
                        rowId="category-grid"
                        onSelect={handleOpenDetails}
                        isInMyList={myListIds.has(key)}
                        onToggleMyList={handleToggleMyList}
                      />
                    );
                  })}
                </div>
              )}
            </section>
          )}

        {/* VIEW 3: MAIN HOME CATALOG HORIZONTAL CAROUSEL ROWS */}
        {!loading &&
          !error &&
          searchQuery.trim().length === 0 &&
          activeCategory === 'all' && (
            <div className="py-4 flex flex-col gap-2 pb-16">
              {myList.length > 0 && !selectedGenreId && (
                <MediaRow
                  rowId="my_list_row"
                  title="My List"
                  subtitle="Your saved movies and series for instant access"
                  items={myList}
                  onSelect={handleOpenDetails}
                  myListIds={myListIds}
                  onToggleMyList={handleToggleMyList}
                />
              )}

              {visibleRows.map((row, idx) => (
                <MediaRow
                  key={row.id}
                  rowId={row.id}
                  title={row.title}
                  subtitle={row.subtitle}
                  items={row.items}
                  onSelect={handleOpenDetails}
                  myListIds={myListIds}
                  onToggleMyList={handleToggleMyList}
                  variant={idx === 1 ? 'landscape' : 'poster'}
                />
              ))}
            </div>
          )}
      </main>

      {/* Clean Editorial Footer (No Fake Telemetry) */}
      <footer className="border-t border-white/10 bg-[#0b0b0f] px-6 sm:px-10 lg:px-14 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm text-slate-400">
        <div>
          <span className="font-display font-bold text-white">NETSTREAM</span> · Google TV &amp; Web Streaming Experience · Live TMDB v3 Catalog
        </div>
        <div>
          Remote Navigation: Use D-Pad / Arrow Keys to focus · Enter to select · Back / Escape to return to Movies
        </div>
      </footer>

      {/* Rich Netflix-Style Detail & Multi-Server Player Modal */}
      {selectedMedia && (
        <MediaDetailModal
          item={selectedMedia}
          initialMode={modalInitialMode}
          onClose={handleCloseModal}
          onSelectSimilar={(sim) => {
            setModalInitialMode('details');
            setSelectedMedia({
              ...sim,
              media_type:
                sim.media_type || selectedMedia.media_type || 'movie',
            });
          }}
          isInMyList={myListIds.has(
            `${selectedMedia.media_type || 'movie'}-${selectedMedia.id}`
          )}
          onToggleMyList={handleToggleMyList}
        />
      )}
    </div>
  );
}

export default App;
