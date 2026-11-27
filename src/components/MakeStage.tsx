import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Circle,
  Diamond,
  Heart,
  Shield,
  Spade,
  Star,
  Triangle,
  Volume2,
  Zap,
  Upload,
} from 'lucide-react';
import { ActionRule, ImageClass, PredictionResult } from '../types/ml';
import { imageEngine } from '../ml/imageEngine';
import { DrawPad } from './DrawPad';
import { WebcamCapture } from './WebcamCapture';

interface MakeStageProps {
  classes: ImageClass[];
  isTrained: boolean;
  rules: ActionRule[];
  onUpdateRule: (classId: string, patch: Partial<ActionRule>) => void;
  onGoToLearn: () => void;
}

const SYMBOL_ICONS: Record<ActionRule['symbol'], React.FC<{ className?: string }>> = {
  circle: Circle,
  triangle: Triangle,
  star: Star,
  heart: Heart,
  diamond: Diamond,
  spade: Spade,
  bolt: Zap,
  shield: Shield,
};

function playSynthChime(freq: number) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
    setTimeout(() => ctx.close().catch(() => {}), 350);
  } catch {
    // Ignore audio context restrictions
  }
}

export const MakeStage: React.FC<MakeStageProps> = ({
  classes,
  isTrained,
  rules,
  onUpdateRule,
  onGoToLearn,
}) => {
  const [inputMode, setInputMode] = useState<'draw' | 'webcam' | 'upload'>('draw');
  const [predictions, setPredictions] = useState<PredictionResult[]>([]);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const lastTriggeredClassRef = useRef<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const runLivePrediction = useCallback(
    (source: HTMLImageElement | HTMLCanvasElement | HTMLVideoElement) => {
      if (!imageEngine.isTrained()) return;
      const res = imageEngine.predict(source, classes);
      setPredictions(res);
    },
    [classes]
  );

  const top = predictions[0];
  const matchedRule = top ? rules.find((r) => r.classId === top.classId) : undefined;
  const isTriggered =
    Boolean(top && matchedRule && top.confidence * 100 >= matchedRule.minConfidence);

  useEffect(() => {
    if (isTriggered && top && matchedRule) {
      if (lastTriggeredClassRef.current !== top.classId) {
        lastTriggeredClassRef.current = top.classId;
        if (matchedRule.playTone) {
          playSynthChime(matchedRule.toneHz);
        }
      }
    } else {
      lastTriggeredClassRef.current = null;
    }
  }, [isTriggered, top, matchedRule]);

  if (!isTrained) {
    return (
      <section className="mx-auto max-w-2xl rounded-xl border border-[#27272F] bg-[#121216] p-8 text-center">
        <h2 className="font-display text-2xl font-semibold text-[#F4F4F5]">
          Train Your Model First
        </h2>
        <p className="mt-2 text-sm text-[#A1A1AA]">
          Before you can build interactive rules in Stage 3, train your neural network in Learn &amp; Test.
        </p>
        <button
          type="button"
          onClick={onGoToLearn}
          className="mt-5 inline-flex min-h-[42px] items-center rounded-lg bg-[#DC2626] px-5 py-2 text-sm font-semibold text-white hover:bg-[#B91C1C]"
        >
          Go to Learn &amp; Test
        </button>
      </section>
    );
  }

  const ActiveIcon = matchedRule ? SYMBOL_ICONS[matchedRule.symbol] : Zap;

  return (
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left Zone: Live AI Action Stage */}
      <div className="space-y-6 lg:col-span-7">
        <div className="rounded-xl border border-[#27272F] bg-[#121216] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#27272F] pb-4">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-[#F4F4F5]">
                03. Make With Your AI
              </h2>
              <p className="mt-1 text-sm text-[#A1A1AA]">
                Test your live rules. When confidence passes your threshold, the stage reacts automatically.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#27272F] bg-[#09090B] p-1">
              {(['draw', 'webcam', 'upload'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setInputMode(mode)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                    inputMode === mode
                      ? 'bg-[#DC2626] text-white'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              {inputMode === 'draw' && (
                <DrawPad
                  actionLabel="Run Rules"
                  autoClearOnCapture={false}
                  onLiveStroke={(canvas) => runLivePrediction(canvas)}
                  onCapture={(_, canvas) => runLivePrediction(canvas)}
                />
              )}
              {inputMode === 'webcam' && (
                <WebcamCapture
                  mode="live-predict"
                  onLiveFrame={(video) => runLivePrediction(video)}
                />
              )}
              {inputMode === 'upload' && (
                <div className="space-y-3">
                  <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-dashed border-[#27272F] bg-[#09090B]">
                    {uploadedUrl ? (
                      <img
                        src={uploadedUrl}
                        alt="Uploaded rule input"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div className="p-6 text-center">
                        <Upload className="mx-auto mb-2 h-7 w-7 text-[#A1A1AA]" />
                        <p className="text-xs text-[#A1A1AA]">Upload an image to trigger a rule</p>
                      </div>
                    )}
                  </div>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result !== 'string') return;
                        setUploadedUrl(reader.result);
                        const img = new Image();
                        img.onload = () => runLivePrediction(img);
                        img.src = reader.result;
                      };
                      reader.readAsDataURL(file);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="w-full min-h-[40px] rounded-lg bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white hover:bg-[#B91C1C]"
                  >
                    Choose Image
                  </button>
                </div>
              )}
            </div>

            {/* Live Stage Output Display */}
            <div
              className={`flex flex-col items-center justify-center rounded-xl border p-6 text-center transition-colors ${
                isTriggered
                  ? 'border-[#DC2626] bg-[#DC2626]/15'
                  : 'border-[#27272F] bg-[#09090B]'
              }`}
            >
              <div
                className={`flex h-20 w-20 items-center justify-center rounded-2xl border transition-transform duration-150 ${
                  isTriggered
                    ? 'scale-105 border-[#EF4444] bg-[#DC2626] text-white'
                    : 'border-[#27272F] bg-[#121216] text-[#A1A1AA]'
                }`}
              >
                <ActiveIcon className="h-10 w-10" />
              </div>

              {isTriggered && top && matchedRule ? (
                <>
                  <p className="mt-4 font-mono text-xs tabular-nums text-[#EF4444]">
                    {top.className} · {(top.confidence * 100).toFixed(1)}% confidence
                  </p>
                  <h3 className="mt-2 font-display text-2xl font-bold text-[#F4F4F5]">
                    {matchedRule.responseText}
                  </h3>
                </>
              ) : (
                <>
                  <p className="mt-4 font-mono text-xs tabular-nums text-[#A1A1AA]">
                    {top
                      ? `Top guess: ${top.className} (${(top.confidence * 100).toFixed(0)}%)`
                      : 'Waiting for input'}
                  </p>
                  <h3 className="mt-2 font-display text-lg font-semibold text-[#A1A1AA]">
                    No rule triggered yet
                  </h3>
                  <p className="mt-1 text-xs text-[#A1A1AA]">
                    Draw, upload, or show your camera until confidence crosses your rule threshold.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Right Zone: Rule Builder */}
      <aside className="space-y-4 lg:col-span-5">
        <div className="rounded-xl border border-[#27272F] bg-[#121216] p-5">
          <div className="border-b border-[#27272F] pb-3">
            <h3 className="font-display text-lg font-semibold text-[#F4F4F5]">
              If-Then Action Rules
            </h3>
            <p className="mt-1 text-xs text-[#A1A1AA]">
              Customize what happens when your model recognizes each class.
            </p>
          </div>

          <div className="mt-4 space-y-4">
            {classes
              .filter((c) => c.samples.length > 0)
              .map((cls) => {
                const rule = rules.find((r) => r.classId === cls.id);
                if (!rule) return null;

                return (
                  <div
                    key={cls.id}
                    className="space-y-3 rounded-lg border border-[#27272F] bg-[#09090B] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#F4F4F5]">
                        When AI sees {cls.name}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateRule(cls.id, { playTone: !rule.playTone })
                        }
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                          rule.playTone
                            ? 'border-[#DC2626] bg-[#DC2626]/15 text-[#F4F4F5]'
                            : 'border-[#27272F] text-[#A1A1AA]'
                        }`}
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        {rule.playTone ? 'Sound On' : 'Muted'}
                      </button>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-xs text-[#A1A1AA]">Stage Message</span>
                      <input
                        type="text"
                        value={rule.responseText}
                        onChange={(e) =>
                          onUpdateRule(cls.id, { responseText: e.target.value })
                        }
                        className="w-full rounded-md border border-[#27272F] bg-[#121216] px-3 py-1.5 text-sm text-[#F4F4F5] focus:border-[#DC2626] focus:outline-none"
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="block space-y-1">
                        <span className="flex items-center justify-between text-xs text-[#A1A1AA]">
                          <span>Min Confidence</span>
                          <span className="font-mono tabular-nums text-[#F4F4F5]">
                            {rule.minConfidence}%
                          </span>
                        </span>
                        <input
                          type="range"
                          min={40}
                          max={95}
                          step={5}
                          value={rule.minConfidence}
                          onChange={(e) =>
                            onUpdateRule(cls.id, {
                              minConfidence: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#DC2626]"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-xs text-[#A1A1AA]">Stage Icon</span>
                        <select
                          value={rule.symbol}
                          onChange={(e) =>
                            onUpdateRule(cls.id, {
                              symbol: e.target.value as ActionRule['symbol'],
                            })
                          }
                          className="w-full rounded-md border border-[#27272F] bg-[#121216] px-2.5 py-1.5 text-xs text-[#F4F4F5] focus:border-[#DC2626] focus:outline-none"
                        >
                          <option value="circle">Circle</option>
                          <option value="triangle">Triangle</option>
                          <option value="star">Star</option>
                          <option value="heart">Heart</option>
                          <option value="diamond">Diamond</option>
                          <option value="spade">Spade</option>
                          <option value="bolt">Bolt</option>
                          <option value="shield">Shield</option>
                        </select>
                      </label>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      </aside>
    </section>
  );
};
