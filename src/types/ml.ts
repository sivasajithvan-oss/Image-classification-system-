export type SampleSource = 'webcam' | 'upload' | 'draw' | 'starter';

export interface ImageSample {
  id: string;
  dataUrl: string;
  source: SampleSource;
  createdAt: number;
}

export interface ImageClass {
  id: string;
  name: string;
  samples: ImageSample[];
}

export interface TrainingParams {
  epochs: number;
  batchSize: number;
  learningRate: number;
}

export interface EpochMetric {
  epoch: number;
  loss: number;
  accuracy: number;
}

export interface PredictionResult {
  classId: string;
  className: string;
  confidence: number;
}

export interface ActionRule {
  classId: string;
  minConfidence: number;
  responseText: string;
  symbol: 'circle' | 'triangle' | 'star' | 'heart' | 'diamond' | 'spade' | 'bolt' | 'shield';
  playTone: boolean;
  toneHz: number;
}

export type StudioStage = 'train' | 'learn' | 'make';

export type CaptureTool = 'draw' | 'webcam' | 'upload';

export type FeatureEngineMode = 'mobilenet' | 'spatial-tf';

export interface StarterKit {
  id: string;
  title: string;
  subtitle: string;
  sampleCountPerClass: number;
  recommendedTool: CaptureTool;
  buildClasses: () => ImageClass[];
}
