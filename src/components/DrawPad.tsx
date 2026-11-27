import React, { useEffect, useRef, useState } from 'react';
import { Eraser, Plus } from 'lucide-react';

interface DrawPadProps {
  actionLabel?: string;
  onCapture?: (dataUrl: string, canvas: HTMLCanvasElement) => void;
  onLiveStroke?: (canvas: HTMLCanvasElement) => void;
  autoClearOnCapture?: boolean;
}

export const DrawPad: React.FC<DrawPadProps> = ({
  actionLabel = 'Add Drawing',
  onCapture,
  onLiveStroke,
  autoClearOnCapture = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);

  const [brushColor, setBrushColor] = useState<'#EF4444' | '#F4F4F5'>('#EF4444');
  const [brushSize, setBrushSize] = useState<number>(12);
  const [hasInk, setHasInk] = useState<boolean>(false);

  const fillBlackBackground = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#09090B';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHasInk(false);
  };

  useEffect(() => {
    fillBlackBackground();
  }, []);

  const getCoordinates = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const pos = getCoordinates(e);
    lastPosRef.current = pos;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = brushColor;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, brushSize / 2, 0, Math.PI * 2);
    ctx.fill();
    setHasInk(true);
    onLiveStroke?.(canvas);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pos = getCoordinates(e);
    const last = lastPosRef.current ?? pos;

    ctx.strokeStyle = brushColor;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();

    lastPosRef.current = pos;
    setHasInk(true);
    onLiveStroke?.(canvas);
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
    lastPosRef.current = null;
    if (canvasRef.current && hasInk) {
      onLiveStroke?.(canvasRef.current);
    }
  };

  const handleCapture = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasInk) return;
    const dataUrl = canvas.toDataURL('image/png');
    onCapture?.(dataUrl, canvas);
    if (autoClearOnCapture) {
      fillBlackBackground();
    }
  };

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-lg border border-[#27272F] bg-[#09090B]">
        <canvas
          ref={canvasRef}
          width={224}
          height={224}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="aspect-square w-full cursor-crosshair touch-none block"
          aria-label="Drawing canvas for image sample"
        />
      </div>

      {/* Controls: Ink Color + Brush Size Slider */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg border border-[#27272F] bg-[#09090B] p-1">
          <button
            type="button"
            onClick={() => setBrushColor('#EF4444')}
            className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              brushColor === '#EF4444'
                ? 'bg-[#18181D] text-[#F4F4F5]'
                : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-sm bg-[#EF4444]" aria-hidden="true" />
            Red Ink
          </button>
          <button
            type="button"
            onClick={() => setBrushColor('#F4F4F5')}
            className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              brushColor === '#F4F4F5'
                ? 'bg-[#18181D] text-[#F4F4F5]'
                : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-sm bg-[#F4F4F5]" aria-hidden="true" />
            White Ink
          </button>
        </div>

        <label className="flex items-center gap-3 text-xs text-[#A1A1AA]">
          <span className="whitespace-nowrap">
            Stroke: <strong className="font-mono tabular-nums text-[#F4F4F5]">{brushSize}px</strong>
          </span>
          <input
            type="range"
            min={4}
            max={24}
            step={2}
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            className="w-24 accent-[#DC2626]"
          />
        </label>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            fillBlackBackground();
            if (canvasRef.current) onLiveStroke?.(canvasRef.current);
          }}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-[#27272F] bg-[#121216] px-4 py-2 text-sm font-medium text-[#F4F4F5] transition-colors hover:border-[#3F3F46] hover:bg-[#18181D] whitespace-nowrap"
        >
          <Eraser className="h-4 w-4 text-[#A1A1AA]" />
          Clear
        </button>

        {onCapture && (
          <button
            type="button"
            disabled={!hasInk}
            onClick={handleCapture}
            className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  );
};
