import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { TMDBMediaItem } from '../services/tmdb';
import { MediaCard } from './MediaCard';

interface MediaRowProps {
  rowId: string;
  title: string;
  subtitle?: string;
  items: TMDBMediaItem[];
  onSelect: (item: TMDBMediaItem) => void;
  myListIds: Set<string>;
  onToggleMyList: (item: TMDBMediaItem, e: React.MouseEvent) => void;
  variant?: 'poster' | 'landscape';
}

export const MediaRow: React.FC<MediaRowProps> = ({
  rowId,
  title,
  subtitle,
  items,
  onSelect,
  myListIds,
  onToggleMyList,
  variant = 'poster',
}) => {
  const scrollerRef = useRef<HTMLDivElement>(null);

  if (!items || items.length === 0) return null;

  const scrollByAmount = (direction: 'left' | 'right') => {
    const el = scrollerRef.current;
    if (!el) return;
    const distance = Math.max(480, el.clientWidth * 0.78);
    el.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  return (
    <section className="relative py-3" aria-label={title}>
      {/* Row Header */}
      <div className="px-6 sm:px-10 lg:px-14 mb-3.5 flex items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl lg:text-[26px] font-bold text-white tracking-tight">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">{subtitle}</p>
          )}
        </div>

        {/* Scroll Buttons for Mouse / Touch / Remote */}
        <div className="hidden sm:flex items-center gap-2 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={() => scrollByAmount('left')}
            aria-label={`Scroll ${title} left`}
            className="w-10 h-10 rounded-lg bg-[#141414] hover:bg-white/15 border border-white/15 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={() => scrollByAmount('right')}
            aria-label={`Scroll ${title} right`}
            className="w-10 h-10 rounded-lg bg-[#141414] hover:bg-white/15 border border-white/15 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Horizontal Carousel with Padding for Scale-105 Focus Rings */}
      <div
        ref={scrollerRef}
        className="flex items-stretch gap-4 sm:gap-5 overflow-x-auto no-scrollbar px-6 sm:px-10 lg:px-14 py-3 scroll-smooth"
      >
        {items.map((item) => {
          const key = `${item.media_type || 'movie'}-${item.id}`;
          return (
            <MediaCard
              key={key}
              item={item}
              rowId={`row-${rowId}`}
              onSelect={onSelect}
              isInMyList={myListIds.has(key)}
              onToggleMyList={onToggleMyList}
              variant={variant}
            />
          );
        })}
      </div>
    </section>
  );
};
