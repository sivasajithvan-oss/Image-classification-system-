import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActionRule,
  EpochMetric,
  ImageClass,
  ImageSample,
  StarterKit,
  StudioStage,
  TrainingParams,
} from './types/ml';
import { createClassId, STARTER_KITS } from './ml/starterKits';
import { imageEngine } from './ml/imageEngine';
import { TopBar } from './components/TopBar';
import { TrainStage } from './components/TrainStage';
import { LearnTestStage } from './components/LearnTestStage';
import { MakeStage } from './components/MakeStage';
import { StarterKitsModal } from './components/StarterKitsModal';

const DEFAULT_SYMBOLS: ActionRule['symbol'][] = [
  'circle',
  'triangle',
  'star',
  'heart',
  'diamond',
  'spade',
  'bolt',
  'shield',
];

const DEFAULT_TONES = [440, 554.37, 659.25, 783.99, 880];

function buildRulesForClasses(classes: ImageClass[], existing: ActionRule[] = []): ActionRule[] {
  const existingMap = new Map(existing.map((r) => [r.classId, r]));
  return classes.map((cls, idx) => {
    const prev = existingMap.get(cls.id);
    if (prev) return prev;
    const lower = cls.name.toLowerCase();
    let symbol: ActionRule['symbol'] = DEFAULT_SYMBOLS[idx % DEFAULT_SYMBOLS.length];
    if (lower.includes('circle')) symbol = 'circle';
    else if (lower.includes('triangle')) symbol = 'triangle';
    else if (lower.includes('star')) symbol = 'star';
    else if (lower.includes('heart')) symbol = 'heart';
    else if (lower.includes('diamond')) symbol = 'diamond';
    else if (lower.includes('spade')) symbol = 'spade';

    return {
      classId: cls.id,
      minConfidence: 70,
      responseText: `Detected ${cls.name}`,
      symbol,
      playTone: true,
      toneHz: DEFAULT_TONES[idx % DEFAULT_TONES.length],
    };
  });
}

export default function App() {
  const initialKit = STARTER_KITS[0];
  const [projectName, setProjectName] = useState<string>(initialKit.title);
  const [classes, setClasses] = useState<ImageClass[]>(() => initialKit.buildClasses());
  const [activeStage, setActiveStage] = useState<StudioStage>('train');
  const [isKitsOpen, setIsKitsOpen] = useState<boolean>(false);

  const [params, setParams] = useState<TrainingParams>({
    epochs: 25,
    batchSize: 16,
    learningRate: 0.003,
  });

  const [isTraining, setIsTraining] = useState<boolean>(false);
  const [isTrained, setIsTrained] = useState<boolean>(false);
  const [metrics, setMetrics] = useState<EpochMetric[]>([]);
  const [trainingProgress, setTrainingProgress] = useState<{
    phase: 'idle' | 'loading' | 'extracting' | 'training' | 'done';
    current: number;
    total: number;
  }>({ phase: 'idle', current: 0, total: 0 });
  const [trainingError, setTrainingError] = useState<string | null>(null);
  const [rules, setRules] = useState<ActionRule[]>(() => buildRulesForClasses(classes));

  const cancelTrainingRef = useRef<boolean>(false);

  useEffect(() => {
    setRules((prev) => buildRulesForClasses(classes, prev));
  }, [classes]);

  useEffect(() => {
    return () => {
      cancelTrainingRef.current = true;
      imageEngine.disposeClassifier();
    };
  }, []);

  const invalidateModel = useCallback(() => {
    imageEngine.disposeClassifier();
    setIsTrained(false);
    setMetrics([]);
    setTrainingProgress({ phase: 'idle', current: 0, total: 0 });
    setTrainingError(null);
  }, []);

  const handleLoadKit = (kit: StarterKit) => {
    cancelTrainingRef.current = true;
    setIsTraining(false);
    invalidateModel();
    const nextClasses = kit.buildClasses();
    setProjectName(kit.title);
    setClasses(nextClasses);
    setRules(buildRulesForClasses(nextClasses));
    setActiveStage('train');
  };

  const handleNewProject = () => {
    const blankKit = STARTER_KITS.find((k) => k.id === 'blank-studio') ?? STARTER_KITS[0];
    handleLoadKit(blankKit);
    setProjectName('Untitled Image Project');
  };

  const handleAddClass = () => {
    invalidateModel();
    setClasses((prev) => [
      ...prev,
      {
        id: createClassId(),
        name: `Class ${prev.length + 1}`,
        samples: [],
      },
    ]);
  };

  const handleRenameClass = (classId: string, name: string) => {
    setClasses((prev) =>
      prev.map((c) => (c.id === classId ? { ...c, name } : c))
    );
  };

  const handleDeleteClass = (classId: string) => {
    invalidateModel();
    setClasses((prev) => prev.filter((c) => c.id !== classId));
  };

  const handleClearClassSamples = (classId: string) => {
    invalidateModel();
    setClasses((prev) =>
      prev.map((c) => (c.id === classId ? { ...c, samples: [] } : c))
    );
  };

  const handleAddSample = (classId: string, sample: ImageSample) => {
    invalidateModel();
    setClasses((prev) =>
      prev.map((c) =>
        c.id === classId ? { ...c, samples: [...c.samples, sample] } : c
      )
    );
  };

  const handleRemoveSample = (classId: string, sampleId: string) => {
    invalidateModel();
    setClasses((prev) =>
      prev.map((c) =>
        c.id === classId
          ? { ...c, samples: c.samples.filter((s) => s.id !== sampleId) }
          : c
      )
    );
  };

  const handleStartTraining = async () => {
    cancelTrainingRef.current = false;
    setIsTraining(true);
    setIsTrained(false);
    setMetrics([]);
    setTrainingProgress({ phase: 'loading', current: 0, total: totalSamples });
    setTrainingError(null);

    try {
      await imageEngine.train(
        classes,
        params,
        (metric) => {
          setTrainingProgress({
            phase: 'training',
            current: metric.epoch,
            total: params.epochs,
          });
          setMetrics((prev) => [...prev, metric]);
        },
        () => cancelTrainingRef.current,
        (phase, current, total) => {
          setTrainingProgress({ phase, current, total });
        }
      );
      setIsTrained(true);
      setTrainingProgress({ phase: 'done', current: params.epochs, total: params.epochs });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Training failed.';
      if (msg !== 'Training cancelled') {
        setTrainingError(msg);
      }
      setTrainingProgress({ phase: 'idle', current: 0, total: 0 });
    } finally {
      setIsTraining(false);
    }
  };

  const handleUpdateRule = (classId: string, patch: Partial<ActionRule>) => {
    setRules((prev) =>
      prev.map((r) => (r.classId === classId ? { ...r, ...patch } : r))
    );
  };

  const totalSamples = useMemo(
    () => classes.reduce((sum, c) => sum + c.samples.length, 0),
    [classes]
  );

  const filledClasses = useMemo(
    () => classes.filter((c) => c.samples.length > 0).length,
    [classes]
  );

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#09090B] text-[#F4F4F5]">
      <TopBar
        activeStage={activeStage}
        onSelectStage={setActiveStage}
        onOpenKits={() => setIsKitsOpen(true)}
        onNewProject={handleNewProject}
      />

      <main className="mx-auto w-full max-w-[1360px] flex-1 px-6 py-8">
        {/* Studio Workspace Hero & Stage Switcher */}
        <div className="mb-8 flex flex-col gap-6 border-b border-[#27272F] pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1A1AA]">
              <span>Image Recognition Studio</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#F4F4F5]">Web Creator: Sajithvan.k</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{totalSamples} samples</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{filledClasses} active classes</span>
              <span aria-hidden="true">·</span>
              <span className={isTrained ? 'text-[#EF4444] font-medium' : ''}>
                {isTraining ? 'Training model' : isTrained ? 'Model trained' : 'Not trained'}
              </span>
            </div>

            <div className="mt-2 flex items-center gap-3">
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                aria-label="Project title"
                className="w-full max-w-xl bg-transparent font-display text-3xl font-bold tracking-tight text-[#F4F4F5] focus:outline-none border-b border-transparent focus:border-[#DC2626] pb-0.5 sm:text-4xl"
              />
            </div>
          </div>

          {/* 3-Step Interactive Stage Pipeline */}
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#27272F] bg-[#121216] p-1 shrink-0">
            <button
              type="button"
              onClick={() => setActiveStage('train')}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeStage === 'train'
                  ? 'bg-[#DC2626] text-white'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              1. Train
            </button>
            <button
              type="button"
              onClick={() => setActiveStage('learn')}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeStage === 'learn'
                  ? 'bg-[#DC2626] text-white'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              2. Learn &amp; Test
            </button>
            <button
              type="button"
              onClick={() => setActiveStage('make')}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeStage === 'make'
                  ? 'bg-[#DC2626] text-white'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              3. Make
            </button>
          </div>
        </div>

        {/* Active Stage Canvas */}
        {activeStage === 'train' && (
          <TrainStage
            classes={classes}
            onAddClass={handleAddClass}
            onRenameClass={handleRenameClass}
            onDeleteClass={handleDeleteClass}
            onClearClassSamples={handleClearClassSamples}
            onAddSample={handleAddSample}
            onRemoveSample={handleRemoveSample}
            onProceedToLearn={() => setActiveStage('learn')}
          />
        )}

        {activeStage === 'learn' && (
          <LearnTestStage
            classes={classes}
            params={params}
            onChangeParams={setParams}
            isTrained={isTrained}
            isTraining={isTraining}
            trainingProgress={trainingProgress}
            metrics={metrics}
            trainingError={trainingError}
            onStartTraining={handleStartTraining}
            onProceedToMake={() => setActiveStage('make')}
            onBackToTrain={() => setActiveStage('train')}
          />
        )}

        {activeStage === 'make' && (
          <MakeStage
            classes={classes}
            isTrained={isTrained}
            rules={rules}
            onUpdateRule={handleUpdateRule}
            onGoToLearn={() => setActiveStage('learn')}
          />
        )}
      </main>

      <footer className="border-t border-[#27272F] bg-[#09090B] py-5">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-4 px-6 text-xs text-[#A1A1AA]">
          <span>CrimsonLab · Image Recognition Learning Studio · Web Creator: Sajithvan.k</span>
          <button
            type="button"
            onClick={() => setIsKitsOpen(true)}
            className="text-[#A1A1AA] underline-offset-4 hover:text-[#F4F4F5] hover:underline"
          >
            Browse Starter Kits
          </button>
        </div>
      </footer>

      <StarterKitsModal
        isOpen={isKitsOpen}
        onClose={() => setIsKitsOpen(false)}
        onSelectKit={handleLoadKit}
      />
    </div>
  );
}
