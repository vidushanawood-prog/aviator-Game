import { useState } from 'react';
import { ChevronDown, ChevronUp, History } from 'lucide-react';
import { CrashRoundRecord, formatMultiplier, getMultiplierTier } from '../utils/crashMath';

interface HistoryBarProps {
  history: CrashRoundRecord[];
}

export function HistoryBar({ history }: HistoryBarProps) {
  const [expanded, setExpanded] = useState(false);

  const getTileStyle = (crashPoint: number) => {
    const tier = getMultiplierTier(crashPoint);
    if (tier === 'high') {
      return 'bg-amber-500/12 text-amber-300 border-amber-500/35 hover:bg-amber-500/20';
    }
    if (tier === 'mid') {
      return 'bg-rose-500/14 text-rose-300 border-rose-500/35 hover:bg-rose-500/22';
    }
    return 'bg-slate-800/80 text-slate-300 border-slate-700/70 hover:bg-slate-800';
  };

  return (
    <section aria-label="Recent crash multipliers" className="relative bg-[#121722] border border-white/[0.08] rounded-xl">
      <div className="flex items-center gap-2 px-3 py-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400 shrink-0 pr-1 border-r border-white/[0.08]">
          <History className="w-3.5 h-3.5 text-rose-500" aria-hidden="true" />
          <span className="hidden sm:inline whitespace-nowrap">History</span>
        </div>

        <div className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          {history.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              title={`Round #${item.id}: Crashed at ${formatMultiplier(item.crashPoint)}`}
              className={`px-2.5 py-1 rounded-md border text-xs font-mono font-bold tabular-nums whitespace-nowrap shrink-0 transition-colors cursor-pointer ${getTileStyle(item.crashPoint)} ${
                idx === 0 ? 'ring-1 ring-white/20' : ''
              }`}
            >
              {formatMultiplier(item.crashPoint)}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          aria-label={expanded ? 'Collapse round history' : 'Expand round history'}
          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors shrink-0 cursor-pointer"
        >
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {expanded && (
        <div className="px-3 pb-3 pt-2 border-t border-white/[0.07] bg-[#0F141D] rounded-b-xl">
          <div className="flex items-center justify-between mb-2 text-xs text-slate-400">
            <span>Last {history.length} rounds</span>
            <div className="flex items-center gap-3 tabular-nums">
              <span className="text-slate-300">&lt;2.00x</span>
              <span aria-hidden="true">·</span>
              <span className="text-rose-300">2.00x–9.99x</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-300">10.00x+</span>
            </div>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-1.5">
            {history.map((item) => (
              <div
                key={item.id}
                className={`px-2 py-1.5 rounded-md border text-center text-xs font-mono font-bold tabular-nums ${getTileStyle(item.crashPoint)}`}
              >
                {formatMultiplier(item.crashPoint)}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
