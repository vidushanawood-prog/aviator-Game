import React, { useState } from 'react';
import { Film, Play, Check, Plus } from 'lucide-react';
import {
  TMDBMediaItem,
  getDisplayTitle,
  getPosterUrl,
  getBackdropUrl,
  getReleaseYear,
  getGenreNamesFromIds,
} from '../services/tmdb';

interface MediaCardProps {
  item: TMDBMediaItem;
  rowId: string;
  onSelect: (item: TMDBMediaItem) => void;
  onQuickPlay?: (item: TMDBMediaItem) => void;
  isInMyList?: boolean;
  onToggleMyList?: (item: TMDBMediaItem, e: React.MouseEvent) => void;
  variant?: 'poster' | 'landscape';
}

export const MediaCard: React.FC<MediaCardProps> = ({
  item,
  rowId,
  onSelect,
  isInMyList = false,
  onToggleMyList,
  variant = 'poster',
}) => {
  const [imgError, setImgError] = useState(false);

  const title = getDisplayTitle(item);
  const year = getReleaseYear(item);
  const rating = item.vote_average ? item.vote_average.toFixed(1) : 'NR';
  const mediaLabel = item.media_type === 'tv' ? 'Series' : 'Movie';
  const genres = getGenreNamesFromIds(item.genre_ids, 2);

  const imageUrl =
    variant === 'landscape'
      ? getBackdropUrl(item.backdrop_path || item.poster_path, 'w780')
      : getPosterUrl(item.poster_path || item.backdrop_path, 'w500');

  return (
    <div className="relative group shrink-0">
      <button
        type="button"
        tabIndex={0}
        data-tv-focusable="true"
        data-tv-row={rowId}
        onClick={() => onSelect(item)}
        aria-label={`${title} (${year || mediaLabel}) - Rating ${rating}`}
        className={`relative block text-left rounded-xl overflow-hidden bg-[#141414] border border-white/10 focus:outline-none focus:ring-4 focus:ring-red-600 focus:scale-105 focus:z-20 hover:scale-[1.03] hover:border-white/30 hover:z-10 transition-all duration-150 cursor-pointer ${
          variant === 'landscape'
            ? 'w-[280px] sm:w-[320px] lg:w-[350px]'
            : 'w-[175px] sm:w-[205px] lg:w-[225px]'
        }`}
      >
        {/* Artwork Aspect Container */}
        <div
          className={`relative w-full overflow-hidden bg-[#1a1a22] ${
            variant === 'landscape' ? 'aspect-video' : 'aspect-[2/3]'
          }`}
        >
          {imageUrl && !imgError ? (
            <img
              src={imageUrl}
              alt={title}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 group-focus-within:scale-105"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-gradient-to-br from-[#1c1c24] via-[#141418] to-[#0b0b0f] text-center">
              <Film className="w-10 h-10 text-red-600/80 mb-2 shrink-0" />
              <span className="font-display text-sm font-bold text-slate-200 line-clamp-2">
                {title}
              </span>
              <span className="text-xs text-slate-400 mt-1">{year || mediaLabel}</span>
            </div>
          )}

          {/* Measured Dark Contrast Scrim */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/30 to-transparent opacity-80 group-hover:opacity-95 group-focus:opacity-95 transition-opacity duration-150" />

          {/* Hover / TV Focus Center Play Prompt */}
          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 group-focus:opacity-100 transition-opacity duration-150">
            <div className="w-14 h-14 rounded-full bg-red-600/95 text-white flex items-center justify-center shadow-xl shadow-black/80">
              <Play className="w-7 h-7 fill-white ml-0.5" />
            </div>
          </div>

          {/* Bottom Card Typography Overlay */}
          <div className="absolute inset-x-0 bottom-0 p-3.5 flex flex-col justify-end">
            <h3 className="font-display text-base lg:text-lg font-bold text-white leading-snug line-clamp-1">
              {title}
            </h3>

            {/* Unboxed Clean Metadata with Typographic Separators */}
            <div className="mt-1 flex items-center flex-wrap gap-1.5 text-xs lg:text-sm font-medium text-slate-300 tabular-nums">
              <span className="text-emerald-400 font-bold">★ {rating}</span>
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
              <span className="text-slate-300">{mediaLabel}</span>
            </div>

            {genres.length > 0 && (
              <div className="mt-0.5 text-xs text-slate-400 truncate">
                {genres.join(' · ')}
              </div>
            )}
          </div>
        </div>
      </button>

      {/* Optional Quick My List Toggle in Top-Right Corner */}
      {onToggleMyList && (
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => onToggleMyList(item, e)}
          title={isInMyList ? 'Remove from My List' : 'Add to My List'}
          aria-label={isInMyList ? `Remove ${title} from My List` : `Add ${title} to My List`}
          className={`absolute top-2.5 right-2.5 z-10 w-9 h-9 rounded-full flex items-center justify-center border transition-all duration-150 cursor-pointer ${
            isInMyList
              ? 'bg-red-600 border-red-500 text-white opacity-100'
              : 'bg-black/75 border-white/25 text-slate-200 opacity-0 group-hover:opacity-100 hover:bg-red-600 hover:border-red-500'
          }`}
        >
          {isInMyList ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
        </button>
      )}
    </div>
  );
};
