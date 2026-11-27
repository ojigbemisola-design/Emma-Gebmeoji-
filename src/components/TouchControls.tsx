import React, { useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import { soundEngine } from '../game/sound';
import { Vec2 } from '../game/types';

interface TouchControlsProps {
  touchDirRef: React.MutableRefObject<Vec2>;
}

export const TouchControls: React.FC<TouchControlsProps> = ({ touchDirRef }) => {
  const [activeDir, setActiveDir] = useState<'up' | 'down' | 'left' | 'right' | null>(null);

  const setDirection = (dir: 'up' | 'down' | 'left' | 'right' | null) => {
    setActiveDir(dir);
    if (dir === 'up') touchDirRef.current = { x: 0, y: -1 };
    else if (dir === 'down') touchDirRef.current = { x: 0, y: 1 };
    else if (dir === 'left') touchDirRef.current = { x: -1, y: 0 };
    else if (dir === 'right') touchDirRef.current = { x: 1, y: 0 };
    else touchDirRef.current = { x: 0, y: 0 };
    if (dir !== null) soundEngine.unlock();
  };

  const makeHandlers = (dir: 'up' | 'down' | 'left' | 'right') => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setDirection(dir);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      setDirection(null);
    },
    onPointerCancel: () => {
      setDirection(null);
    },
  });

  const btnBase =
    'w-14 h-12 sm:w-16 sm:h-12 rounded-xl flex items-center justify-center border transition-transform select-none touch-none cursor-pointer';
  const btnStyle = (dir: 'up' | 'down' | 'left' | 'right') =>
    activeDir === dir
      ? `${btnBase} bg-amber-500 text-slate-950 border-amber-300 scale-95 shadow-[0_0_16px_rgba(245,158,11,0.5)]`
      : `${btnBase} bg-[#141824] text-slate-200 border-slate-700/80 active:scale-95`;

  return (
    <div
      className="w-full shrink-0 bg-[#0B0D14] border-t border-slate-800/80 py-2.5 px-4 flex items-center justify-center select-none touch-none"
      aria-label="Directional Touch Controls"
    >
      <div className="grid grid-cols-3 gap-1.5 items-center justify-items-center">
        <div />
        <button
          type="button"
          aria-label="Move Up"
          className={btnStyle('up')}
          {...makeHandlers('up')}
        >
          <ChevronUp className="w-6 h-6" />
        </button>
        <div />

        <button
          type="button"
          aria-label="Move Left"
          className={btnStyle('left')}
          {...makeHandlers('left')}
        >
          <ChevronLeft className="w-6 h-6" />
        </button>

        <button
          type="button"
          aria-label="Move Down"
          className={btnStyle('down')}
          {...makeHandlers('down')}
        >
          <ChevronDown className="w-6 h-6" />
        </button>

        <button
          type="button"
          aria-label="Move Right"
          className={btnStyle('right')}
          {...makeHandlers('right')}
        >
          <ChevronRight className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
};
