import React, { useCallback, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, CheckCircle2, Eye, Play, RotateCcw, Upload, AlertTriangle } from 'lucide-react';
import {
  EpochMetric,
  ImageClass,
  PredictionResult,
  TrainingParams,
} from '../types/ml';
import { imageEngine, PixelCell } from '../ml/imageEngine';
import { DrawPad } from './DrawPad';
import { WebcamCapture } from './WebcamCapture';

export interface TrainingProgressState {
  phase: 'idle' | 'loading' | 'extracting' | 'training' | 'done';
  current: number;
  total: number;
}

interface LearnTestStageProps {
  classes: ImageClass[];
  params: TrainingParams;
  onChangeParams: (params: TrainingParams) => void;
  isTrained: boolean;
  isTraining: boolean;
  trainingProgress: TrainingProgressState;
  metrics: EpochMetric[];
  trainingError: string | null;
  onStartTraining: () => void;
  onProceedToMake: () => void;
  onBackToTrain: () => void;
}

export const LearnTestStage: React.FC<LearnTestStageProps> = ({
  classes,
  params,
  onChangeParams,
  isTrained,
  isTraining,
  trainingProgress,
  metrics,
  trainingError,
  onStartTraining,
  onProceedToMake,
  onBackToTrain,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [testInputMode, setTestInputMode] = useState<'draw' | 'webcam' | 'upload'>('draw');
  const [predictions, setPredictions] = useState<PredictionResult[]>([]);
  const [pixelGrid, setPixelGrid] = useState<PixelCell[]>([]);
  const [hoveredPixel, setHoveredPixel] = useState<number | null>(null);
  const [uploadedTestUrl, setUploadedTestUrl] = useState<string | null>(null);
  const testFileRef = useRef<HTMLInputElement | null>(null);

  const activeClasses = classes.filter((c) => c.samples.length > 0);
  const totalSamples = activeClasses.reduce((sum, c) => sum + c.samples.length, 0);
  const maxSamples = Math.max(1, ...activeClasses.map((c) => c.samples.length));
  const minSamples = activeClasses.length > 0 ? Math.min(...activeClasses.map((c) => c.samples.length)) : 0;
  const hasImbalance = activeClasses.length >= 2 && maxSamples >= minSamples * 2.5;

  const runPredictionOnSource = useCallback(
    (source: HTMLImageElement | HTMLCanvasElement | HTMLVideoElement) => {
      if (!imageEngine.isTrained()) return;
      const preds = imageEngine.predict(source, classes);
      const grid = imageEngine.extractPixelGrid(source);
      setPredictions(preds);
      setPixelGrid(grid);
    },
    [classes]
  );

  const handleUploadTest = (files: FileList | null) => {
    const file = files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const dataUrl = reader.result;
      setUploadedTestUrl(dataUrl);
      const img = new Image();
      img.onload = () => runPredictionOnSource(img);
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const latestMetric = metrics[metrics.length - 1];
  const topPrediction = predictions[0];

  let progressPct = 0;
  let progressLabel = 'Ready to train';
  if (trainingProgress.phase === 'loading') {
    progressPct = 8;
    progressLabel = 'Initializing image vision engine...';
  } else if (trainingProgress.phase === 'extracting') {
    const ratio = trainingProgress.current / Math.max(1, trainingProgress.total);
    progressPct = Math.round(8 + ratio * 16);
    progressLabel = `Scanning image examples (${trainingProgress.current}/${trainingProgress.total})`;
  } else if (trainingProgress.phase === 'training') {
    const ratio = trainingProgress.current / Math.max(1, trainingProgress.total);
    progressPct = Math.round(24 + ratio * 76);
    progressLabel = `Training Epoch ${trainingProgress.current} of ${trainingProgress.total}`;
  } else if (trainingProgress.phase === 'done' || isTrained) {
    progressPct = 100;
    progressLabel = 'Model trained and ready to test';
  }

  // SVG chart dimensions
  const chartW = 520;
  const chartH = 180;
  const padL = 38;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const maxEpoch = Math.max(params.epochs, metrics.length, 2);
  const maxLoss = Math.max(1.2, ...metrics.map((m) => m.loss));

  const accPoints = metrics
    .map((m) => {
      const x = padL + ((m.epoch - 1) / Math.max(1, maxEpoch - 1)) * innerW;
      const y = padT + (1 - Math.min(1, Math.max(0, m.accuracy))) * innerH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const lossPoints = metrics
    .map((m) => {
      const x = padL + ((m.epoch - 1) / Math.max(1, maxEpoch - 1)) * innerW;
      const normalizedLoss = Math.min(1, Math.max(0, m.loss / maxLoss));
      const y = padT + (1 - normalizedLoss) * innerH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left Zone: Training Curve + Live Testing Stage */}
      <div className="space-y-6 lg:col-span-7">
        {/* Training Control & Curve Card */}
        <div className="rounded-xl border border-[#27272F] bg-[#121216] p-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#27272F] pb-4">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-[#F4F4F5]">
                02. Train &amp; Test Your Model
              </h2>
              <p className="mt-1 text-sm text-[#A1A1AA]">
                Watch accuracy rise and error (loss) drop as the neural network practices on your examples.
              </p>
            </div>

            <button
              type="button"
              disabled={isTraining || activeClasses.length < 2}
              onClick={onStartTraining}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#DC2626] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              {isTrained ? <RotateCcw className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {isTraining ? 'Training...' : isTrained ? 'Retrain Model' : 'Train Model'}
            </button>
          </div>

          {trainingError && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-[#DC2626]/50 bg-[#DC2626]/10 px-4 py-3 text-sm text-[#F4F4F5]">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#EF4444]" />
              <span>{trainingError}</span>
            </div>
          )}

          {/* Hyperparameter Sliders */}
          <div className="mt-4 grid grid-cols-1 gap-4 border-b border-[#27272F] pb-5 sm:grid-cols-3">
            <label className="block space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#A1A1AA]">Practice Rounds (Epochs)</span>
                <span className="font-mono font-semibold tabular-nums text-[#F4F4F5]">
                  {params.epochs} rounds
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={50}
                step={5}
                disabled={isTraining}
                value={params.epochs}
                onChange={(e) =>
                  onChangeParams({ ...params, epochs: Number(e.target.value) })
                }
                className="w-full accent-[#DC2626]"
              />
            </label>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#A1A1AA]">Learning Speed</span>
                <span className="font-mono font-semibold tabular-nums text-[#F4F4F5]">
                  {params.learningRate}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#27272F] bg-[#09090B] p-1">
                {[0.001, 0.003, 0.008].map((lr) => (
                  <button
                    key={lr}
                    type="button"
                    disabled={isTraining}
                    onClick={() => onChangeParams({ ...params, learningRate: lr })}
                    className={`rounded py-1 font-mono text-xs tabular-nums transition-colors ${
                      params.learningRate === lr
                        ? 'bg-[#DC2626] text-white'
                        : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    {lr}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#A1A1AA]">Batch Size</span>
                <span className="font-mono font-semibold tabular-nums text-[#F4F4F5]">
                  {params.batchSize} imgs
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#27272F] bg-[#09090B] p-1">
                {[8, 16, 32].map((bs) => (
                  <button
                    key={bs}
                    type="button"
                    disabled={isTraining}
                    onClick={() => onChangeParams({ ...params, batchSize: bs })}
                    className={`rounded py-1 font-mono text-xs tabular-nums transition-colors ${
                      params.batchSize === bs
                        ? 'bg-[#DC2626] text-white'
                        : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    {bs}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Smooth Training Progress Bar */}
          {(isTraining || isTrained || trainingProgress.phase !== 'idle') && (
            <div className="mt-4 space-y-2 border-b border-[#27272F] pb-5">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="flex items-center gap-2 font-medium text-[#F4F4F5]">
                  {isTrained && !isTraining && (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#EF4444]" />
                  )}
                  <span>{progressLabel}</span>
                </span>
                <span className="font-mono font-semibold tabular-nums text-[#EF4444]">
                  {progressPct}%
                </span>
              </div>

              <div
                role="progressbar"
                aria-label="Model training progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progressPct}
                className="relative h-2.5 w-full overflow-hidden rounded-full border border-[#27272F] bg-[#09090B]"
              >
                <motion.div
                  className="relative h-full w-full origin-left rounded-full bg-gradient-to-r from-[#B91C1C] via-[#DC2626] to-[#EF4444]"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: progressPct / 100 }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { duration: 0.28, ease: [0.16, 1, 0.3, 1] }
                  }
                >
                  {isTraining && !prefersReducedMotion && (
                    <motion.div
                      className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent"
                      animate={{ x: ['-100%', '350%'] }}
                      transition={{
                        duration: 1.25,
                        repeat: Infinity,
                        ease: 'linear',
                      }}
                    />
                  )}
                </motion.div>
              </div>
            </div>
          )}

          {/* Live Training Curve SVG */}
          <div className="mt-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-5">
                <span className="flex items-center gap-2 text-[#F4F4F5]">
                  <span className="h-0.5 w-4 bg-[#EF4444]" aria-hidden="true" />
                  Accuracy
                </span>
                <span className="flex items-center gap-2 text-[#A1A1AA]">
                  <span className="h-0.5 w-4 bg-[#E4E4E7]" aria-hidden="true" />
                  Error (Loss)
                </span>
              </div>
              <div className="font-mono tabular-nums text-[#A1A1AA]">
                {latestMetric ? (
                  <>
                    Epoch {latestMetric.epoch}/{params.epochs} · Accuracy{' '}
                    <span className="text-[#EF4444]">
                      {(latestMetric.accuracy * 100).toFixed(0)}%
                    </span>{' '}
                    · Loss <span className="text-[#F4F4F5]">{latestMetric.loss.toFixed(2)}</span>
                  </>
                ) : (
                  <span>Press Train Model to begin</span>
                )}
              </div>
            </div>

            <div className="overflow-hidden rounded-lg border border-[#27272F] bg-[#09090B] p-3">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="h-44 w-full"
                role="img"
                aria-label="Training accuracy and loss chart"
              >
                {/* Horizontal gridlines */}
                {[0, 0.5, 1].map((tick) => {
                  const y = padT + (1 - tick) * innerH;
                  return (
                    <g key={tick}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={chartW - padR}
                        y2={y}
                        stroke="#27272F"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={padL - 8}
                        y={y + 4}
                        textAnchor="end"
                        fill="#A1A1AA"
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {Math.round(tick * 100)}%
                      </text>
                    </g>
                  );
                })}

                {/* X-axis label */}
                <text
                  x={padL}
                  y={chartH - 6}
                  fill="#A1A1AA"
                  fontSize="10"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  Epoch 1
                </text>
                <text
                  x={chartW - padR}
                  y={chartH - 6}
                  textAnchor="end"
                  fill="#A1A1AA"
                  fontSize="10"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  Epoch {maxEpoch}
                </text>

                {/* Loss polyline */}
                {metrics.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#E4E4E7"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={0.7}
                    points={lossPoints}
                  />
                )}

                {/* Accuracy polyline */}
                {metrics.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#EF4444"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={accPoints}
                  />
                )}
              </svg>
            </div>
          </div>
        </div>

        {/* Live Test Bench */}
        <div className="rounded-xl border border-[#27272F] bg-[#121216] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#27272F] pb-4">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#F4F4F5]">
                Live Model Test Bench
              </h3>
              <p className="text-xs text-[#A1A1AA]">
                {isTrained
                  ? 'Draw, show your camera, or upload an image to test what your model predicts.'
                  : 'Train your model above to unlock live predictions.'}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#27272F] bg-[#09090B] p-1">
              {(['draw', 'webcam', 'upload'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTestInputMode(mode)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                    testInputMode === mode
                      ? 'bg-[#DC2626] text-white'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className={`mt-4 grid grid-cols-1 gap-5 md:grid-cols-2 ${!isTrained ? 'opacity-50 pointer-events-none' : ''}`}>
            <div>
              {testInputMode === 'draw' && (
                <DrawPad
                  actionLabel="Test Drawing"
                  autoClearOnCapture={false}
                  onLiveStroke={(canvas) => runPredictionOnSource(canvas)}
                  onCapture={(_, canvas) => runPredictionOnSource(canvas)}
                />
              )}

              {testInputMode === 'webcam' && (
                <WebcamCapture
                  mode="live-predict"
                  onLiveFrame={(video) => runPredictionOnSource(video)}
                />
              )}

              {testInputMode === 'upload' && (
                <div className="space-y-3">
                  <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-dashed border-[#27272F] bg-[#09090B]">
                    {uploadedTestUrl ? (
                      <img
                        src={uploadedTestUrl}
                        alt="Test upload preview"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div className="p-6 text-center">
                        <Upload className="mx-auto mb-2 h-7 w-7 text-[#A1A1AA]" />
                        <p className="text-xs text-[#A1A1AA]">
                          Upload a picture to test your model
                        </p>
                      </div>
                    )}
                  </div>
                  <input
                    ref={testFileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      handleUploadTest(e.target.files);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => testFileRef.current?.click()}
                    className="w-full min-h-[40px] rounded-lg bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white hover:bg-[#B91C1C]"
                  >
                    Choose Test Image
                  </button>
                </div>
              )}
            </div>

            {/* Confidence Output + Pixel Inspector */}
            <div className="flex flex-col justify-between space-y-5">
              <div>
                <p className="text-xs text-[#A1A1AA]">Prediction Result</p>
                {topPrediction ? (
                  <div className="mt-2 flex items-center gap-2 rounded-lg border border-[#DC2626]/60 bg-[#DC2626]/10 px-4 py-3">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[#EF4444]" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-lg font-semibold text-[#F4F4F5]">
                        {topPrediction.className}
                      </p>
                    </div>
                    <span className="font-mono text-sm font-semibold tabular-nums text-[#EF4444]">
                      {(topPrediction.confidence * 100).toFixed(1)}%
                    </span>
                  </div>
                ) : (
                  <div className="mt-2 rounded-lg border border-[#27272F] bg-[#09090B] px-4 py-3 text-sm text-[#A1A1AA]">
                    Waiting for test input...
                  </div>
                )}

                {/* Confidence Bars */}
                <div className="mt-4 space-y-3">
                  {(predictions.length > 0
                    ? predictions
                    : activeClasses.map((c) => ({
                        classId: c.id,
                        className: c.name,
                        confidence: 0,
                      }))
                  ).map((pred, idx) => {
                    const pct = Math.round(pred.confidence * 100);
                    const isLeader = idx === 0 && pred.confidence > 0;
                    return (
                      <div key={pred.classId} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className={isLeader ? 'font-semibold text-[#F4F4F5]' : 'text-[#A1A1AA]'}>
                            {pred.className}
                          </span>
                          <span className="font-mono tabular-nums text-[#F4F4F5]">
                            {(pred.confidence * 100).toFixed(1)}%
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#09090B]">
                          <div
                            className={`h-full transition-all duration-150 ${
                              isLeader ? 'bg-[#DC2626]' : 'bg-[#3F3F46]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Interactive "What the AI Sees" 8x8 Pixel Matrix */}
              <div className="border-t border-[#27272F] pt-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-[#F4F4F5]">
                    <Eye className="h-3.5 w-3.5 text-[#EF4444]" />
                    What the AI Sees (8×8 Grid)
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[#A1A1AA]">
                    {hoveredPixel !== null && pixelGrid[hoveredPixel]
                      ? `R:${pixelGrid[hoveredPixel].r} G:${pixelGrid[hoveredPixel].g} B:${pixelGrid[hoveredPixel].b}`
                      : 'Hover square'}
                  </span>
                </div>

                <div className="mt-2 grid grid-cols-8 gap-1 rounded-lg border border-[#27272F] bg-[#09090B] p-2">
                  {(pixelGrid.length === 64
                    ? pixelGrid
                    : Array.from({ length: 64 }, () => ({ r: 12, g: 12, b: 14, luminance: 12 }))
                  ).map((cell, i) => (
                    <div
                      key={i}
                      onMouseEnter={() => setHoveredPixel(i)}
                      onMouseLeave={() => setHoveredPixel(null)}
                      className="aspect-square rounded-[2px] border border-white/5 transition-transform hover:scale-110"
                      style={{
                        backgroundColor: `rgb(${cell.r}, ${cell.g}, ${cell.b})`,
                      }}
                      title={`Pixel ${i + 1}: Brightness ${cell.luminance}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Zone: Dataset Readiness & Educational Insights */}
      <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-5">
        <div className="rounded-xl border border-[#27272F] bg-[#121216] p-5">
          <div className="flex items-center justify-between border-b border-[#27272F] pb-3">
            <h3 className="font-display text-lg font-semibold text-[#F4F4F5]">
              Dataset Balance Check
            </h3>
            <span className="font-mono text-xs tabular-nums text-[#A1A1AA]">
              {totalSamples} total samples
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {classes.map((cls) => {
              const widthPct = Math.round((cls.samples.length / maxSamples) * 100);
              return (
                <div key={cls.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#F4F4F5]">{cls.name}</span>
                    <span className="font-mono tabular-nums text-[#A1A1AA]">
                      {cls.samples.length} images
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#09090B]">
                    <div
                      className="h-full bg-[#DC2626]"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {hasImbalance && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#DC2626]/40 bg-[#DC2626]/10 p-3 text-xs text-[#F4F4F5]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
              <p className="leading-relaxed">
                One class has many more images than another. Add a few more examples to smaller classes so the AI stays fair.
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={onBackToTrain}
            className="mt-4 w-full min-h-[40px] rounded-lg border border-[#27272F] bg-[#09090B] px-4 py-2 text-xs font-medium text-[#F4F4F5] transition-colors hover:border-[#3F3F46] hover:bg-[#18181D]"
          >
            Back to Add More Examples
          </button>
        </div>

        <div className="rounded-xl border border-[#27272F] bg-[#121216] p-5 space-y-3">
          <h3 className="font-display text-lg font-semibold text-[#F4F4F5]">
            How Your Image Model Learns
          </h3>
          <p className="text-sm leading-relaxed text-[#A1A1AA]">
            Computers cannot read shapes the way eyes do. First, the model turns every picture into an 8×8 grid of numbers measuring red, green, blue, and edges.
          </p>
          <p className="text-sm leading-relaxed text-[#A1A1AA]">
            During each <strong className="text-[#F4F4F5]">Epoch</strong>, the neural network guesses which class an image belongs to, measures its error (<strong className="text-[#F4F4F5]">Loss</strong>), and adjusts its weights to guess better next round.
          </p>
        </div>

        <div className="rounded-xl border border-[#27272F] bg-[#121216] p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#A1A1AA]">Final Step</p>
              <p className="mt-0.5 text-sm font-medium text-[#F4F4F5]">
                {isTrained
                  ? 'Build interactive rules with your trained model.'
                  : 'Train your model to unlock Stage 3.'}
              </p>
            </div>
            <button
              type="button"
              disabled={!isTrained}
              onClick={onProceedToMake}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              Make
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
    </section>
  );
};
