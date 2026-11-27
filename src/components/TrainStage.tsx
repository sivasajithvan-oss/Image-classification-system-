import React, { useRef, useState } from 'react';
import { ArrowRight, Camera, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { CaptureTool, ImageClass, ImageSample } from '../types/ml';
import { createSampleId } from '../ml/starterKits';
import { DrawPad } from './DrawPad';
import { WebcamCapture } from './WebcamCapture';

interface TrainStageProps {
  classes: ImageClass[];
  onAddClass: () => void;
  onRenameClass: (classId: string, name: string) => void;
  onDeleteClass: (classId: string) => void;
  onClearClassSamples: (classId: string) => void;
  onAddSample: (classId: string, sample: ImageSample) => void;
  onRemoveSample: (classId: string, sampleId: string) => void;
  onProceedToLearn: () => void;
}

export const TrainStage: React.FC<TrainStageProps> = ({
  classes,
  onAddClass,
  onRenameClass,
  onDeleteClass,
  onClearClassSamples,
  onAddSample,
  onRemoveSample,
  onProceedToLearn,
}) => {
  const [selectedClassId, setSelectedClassId] = useState<string>(classes[0]?.id ?? '');
  const [activeTool, setActiveTool] = useState<CaptureTool>('draw');
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeClass =
    classes.find((c) => c.id === selectedClassId) ?? classes[0];

  const validClassesCount = classes.filter((c) => c.samples.length > 0).length;
  const totalSamples = classes.reduce((acc, c) => acc + c.samples.length, 0);
  const canTrain = validClassesCount >= 2;

  const processFiles = (files: FileList | null, targetId: string) => {
    if (!files || !targetId) return;
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') return;
        // Normalize image to 224x224 PNG so thumbnails & training stay lightweight
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = 224;
          canvas.height = 224;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.fillStyle = '#09090B';
          ctx.fillRect(0, 0, 224, 224);
          const scale = Math.max(224 / img.width, 224 / img.height);
          const w = img.width * scale;
          const h = img.height * scale;
          ctx.drawImage(img, (224 - w) / 2, (224 - h) / 2, w, h);
          onAddSample(targetId, {
            id: createSampleId(),
            dataUrl: canvas.toDataURL('image/png'),
            source: 'upload',
            createdAt: Date.now(),
          });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  };

  return (
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left Zone: Class Buckets */}
      <div className="space-y-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#27272F] pb-4">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#F4F4F5]">
              01. Collect Image Examples
            </h2>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              Group example pictures into classes. Give the model at least 5 images per class for reliable recognition.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddClass}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#27272F] bg-[#121216] px-4 py-2 text-sm font-medium text-[#F4F4F5] transition-colors hover:border-[#DC2626] hover:bg-[#18181D] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4 text-[#EF4444]" />
            Add Class
          </button>
        </div>

        <div className="space-y-4">
          {classes.map((cls, index) => {
            const isSelected = activeClass?.id === cls.id;
            return (
              <div
                key={cls.id}
                onClick={() => setSelectedClassId(cls.id)}
                className={`rounded-xl border p-5 transition-colors ${
                  isSelected
                    ? 'border-[#DC2626] bg-[#121216]'
                    : 'border-[#27272F] bg-[#121216]/70 hover:border-[#3F3F46]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="font-mono text-xs tabular-nums text-[#A1A1AA]">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <input
                      type="text"
                      value={cls.name}
                      onChange={(e) => onRenameClass(cls.id, e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`Class ${index + 1} name`}
                      className="w-full max-w-[240px] rounded-md border border-transparent bg-transparent px-2 py-1 font-display text-lg font-semibold text-[#F4F4F5] transition-colors hover:border-[#27272F] focus:border-[#DC2626] focus:bg-[#09090B] focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-4 text-xs text-[#A1A1AA]">
                    <span className="font-mono tabular-nums">
                      {cls.samples.length} {cls.samples.length === 1 ? 'image' : 'images'}
                    </span>
                    {cls.samples.length > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onClearClassSamples(cls.id);
                        }}
                        className="text-[#A1A1AA] transition-colors hover:text-[#F4F4F5]"
                      >
                        Clear
                      </button>
                    )}
                    {classes.length > 2 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteClass(cls.id);
                        }}
                        aria-label={`Delete ${cls.name}`}
                        className="rounded-md p-1.5 text-[#A1A1AA] transition-colors hover:bg-[#18181D] hover:text-[#EF4444]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Quick capture tool selectors for this class */}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedClassId(cls.id);
                      setActiveTool('draw');
                    }}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      isSelected && activeTool === 'draw'
                        ? 'border-[#DC2626] bg-[#DC2626]/15 text-[#F4F4F5]'
                        : 'border-[#27272F] bg-[#09090B] text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Draw
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedClassId(cls.id);
                      setActiveTool('webcam');
                    }}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      isSelected && activeTool === 'webcam'
                        ? 'border-[#DC2626] bg-[#DC2626]/15 text-[#F4F4F5]'
                        : 'border-[#27272F] bg-[#09090B] text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Webcam
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedClassId(cls.id);
                      setActiveTool('upload');
                    }}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      isSelected && activeTool === 'upload'
                        ? 'border-[#DC2626] bg-[#DC2626]/15 text-[#F4F4F5]'
                        : 'border-[#27272F] bg-[#09090B] text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Upload
                  </button>
                </div>

                {/* Thumbnail Grid */}
                {cls.samples.length === 0 ? (
                  <div className="mt-4 rounded-lg border border-dashed border-[#27272F] bg-[#09090B]/70 px-4 py-6 text-center">
                    <p className="text-xs text-[#A1A1AA]">
                      No images yet. Use Draw, Webcam, or Upload on the right to add examples to{' '}
                      <span className="font-medium text-[#F4F4F5]">{cls.name}</span>.
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
                    {cls.samples.map((sample) => (
                      <div
                        key={sample.id}
                        className="group relative aspect-square overflow-hidden rounded-md border border-[#27272F] bg-[#09090B]"
                      >
                        <img
                          src={sample.dataUrl}
                          alt={`${cls.name} sample`}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveSample(cls.id, sample.id);
                          }}
                          aria-label={`Remove sample from ${cls.name}`}
                          className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded bg-black/85 text-[#F4F4F5] opacity-0 transition-opacity hover:bg-[#DC2626] group-hover:opacity-100 focus-visible:opacity-100"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Right Zone: Docked Capture Studio */}
      <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-5">
        <div className="rounded-xl border border-[#27272F] bg-[#121216] p-5">
          <div className="flex items-center justify-between gap-3 border-b border-[#27272F] pb-4">
            <div className="min-w-0">
              <p className="text-xs text-[#A1A1AA]">Adding samples to</p>
              <h3 className="truncate font-display text-lg font-semibold text-[#F4F4F5]">
                {activeClass?.name ?? 'Select a class'}
              </h3>
            </div>

            <select
              aria-label="Target class"
              value={activeClass?.id ?? ''}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="rounded-lg border border-[#27272F] bg-[#09090B] px-3 py-1.5 text-xs font-medium text-[#F4F4F5] focus:border-[#DC2626] focus:outline-none"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.samples.length})
                </option>
              ))}
            </select>
          </div>

          {/* Segmented Capture Tool Switcher */}
          <div className="mt-4 grid grid-cols-3 gap-1 rounded-lg border border-[#27272F] bg-[#09090B] p-1">
            <button
              type="button"
              onClick={() => setActiveTool('draw')}
              className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTool === 'draw'
                  ? 'bg-[#DC2626] text-white'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              <Pencil className="h-3.5 w-3.5" />
              Draw
            </button>
            <button
              type="button"
              onClick={() => setActiveTool('webcam')}
              className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTool === 'webcam'
                  ? 'bg-[#DC2626] text-white'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              Webcam
            </button>
            <button
              type="button"
              onClick={() => setActiveTool('upload')}
              className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTool === 'upload'
                  ? 'bg-[#DC2626] text-white'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              Upload
            </button>
          </div>

          <div className="mt-4">
            {activeTool === 'draw' && activeClass && (
              <DrawPad
                actionLabel={`Save to ${activeClass.name}`}
                onCapture={(dataUrl) => {
                  onAddSample(activeClass.id, {
                    id: createSampleId(),
                    dataUrl,
                    source: 'draw',
                    createdAt: Date.now(),
                  });
                }}
              />
            )}

            {activeTool === 'webcam' && activeClass && (
              <WebcamCapture
                mode="collect"
                targetClassName={activeClass.name}
                onCaptureSample={(dataUrl) => {
                  onAddSample(activeClass.id, {
                    id: createSampleId(),
                    dataUrl,
                    source: 'webcam',
                    createdAt: Date.now(),
                  });
                }}
              />
            )}

            {activeTool === 'upload' && activeClass && (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  processFiles(e.dataTransfer.files, activeClass.id);
                }}
                className={`flex aspect-square flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
                  isDragging
                    ? 'border-[#DC2626] bg-[#DC2626]/10'
                    : 'border-[#27272F] bg-[#09090B]'
                }`}
              >
                <Upload className="mb-3 h-8 w-8 text-[#A1A1AA]" />
                <p className="text-sm font-medium text-[#F4F4F5]">
                  Drop images here for {activeClass.name}
                </p>
                <p className="mt-1 max-w-xs text-xs text-[#A1A1AA]">
                  PNG, JPG, or WebP files. Multiple images can be uploaded at once.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    processFiles(e.target.files, activeClass.id);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#B91C1C]"
                >
                  Choose Image Files
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Next stage progression deck */}
        <div className="rounded-xl border border-[#27272F] bg-[#121216] p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-mono text-xs tabular-nums text-[#A1A1AA]">
                {totalSamples} samples · {validClassesCount} of {classes.length} classes filled
              </p>
              <p className="mt-1 text-sm font-medium text-[#F4F4F5]">
                {canTrain
                  ? 'Dataset is ready for neural network training.'
                  : 'Add images to at least 2 classes to unlock training.'}
              </p>
            </div>
            <button
              type="button"
              disabled={!canTrain}
              onClick={onProceedToLearn}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              Learn &amp; Test
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
    </section>
  );
};
