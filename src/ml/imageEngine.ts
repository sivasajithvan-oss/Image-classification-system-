import * as tf from '@tensorflow/tfjs';
import * as mobilenet from '@tensorflow-models/mobilenet';
import {
  EpochMetric,
  FeatureEngineMode,
  ImageClass,
  PredictionResult,
  TrainingParams,
} from '../types/ml';

export type ImageSource = HTMLImageElement | HTMLCanvasElement | HTMLVideoElement;

export interface PixelCell {
  r: number;
  g: number;
  b: number;
  luminance: number;
}

class ImageMLEngine {
  private net: mobilenet.MobileNet | null = null;
  private classifier: tf.Sequential | null = null;
  private trainedClassIds: string[] = [];
  private engineMode: FeatureEngineMode = 'spatial-tf';
  private initPromise: Promise<FeatureEngineMode> | null = null;

  public getMode(): FeatureEngineMode {
    return this.engineMode;
  }

  public isTrained(): boolean {
    return this.classifier !== null && this.trainedClassIds.length >= 2;
  }

  public async ensureEngine(): Promise<FeatureEngineMode> {
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = (async () => {
      await tf.ready();
      try {
        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('MobileNet load timed out')), 7000)
        );
        const loaded = await Promise.race([
          mobilenet.load({ version: 2, alpha: 1.0 }),
          timeoutPromise,
        ]);
        this.net = loaded;
        this.engineMode = 'mobilenet';
      } catch {
        this.net = null;
        this.engineMode = 'spatial-tf';
      }
      return this.engineMode;
    })();

    return this.initPromise;
  }

  public disposeClassifier(): void {
    if (this.classifier) {
      this.classifier.dispose();
      this.classifier = null;
    }
    this.trainedClassIds = [];
  }

  public loadImageElement(dataUrl: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Failed to load sample image'));
      img.src = dataUrl;
    });
  }

  /**
   * Computes a normalized 1D feature tensor from any image, canvas, or video frame.
   * Uses MobileNet v2 embeddings when available, or a pure TensorFlow.js 272-dim
   * spatial color + edge-gradient + radial-intensity descriptor offline.
   */
  private extractFeatures(source: ImageSource): tf.Tensor1D {
    if (this.net && this.engineMode === 'mobilenet') {
      return tf.tidy(() => {
        const embedding = this.net!.infer(source, true) as tf.Tensor;
        const flat = embedding.reshape([-1]) as tf.Tensor1D;
        const norm = tf.norm(flat).add(1e-6);
        return flat.div(norm) as tf.Tensor1D;
      });
    }

    return tf.tidy(() => {
      const raw = tf.browser.fromPixels(source).toFloat().div(255) as tf.Tensor3D;
      // Center-crop / resize to 32x32 for crisp spatial & edge descriptors
      const resized32 = tf.image.resizeBilinear(raw, [32, 32]);
      // 8x8x3 RGB spatial grid = 192 features
      const grid8 = tf.image.resizeBilinear(resized32, [8, 8]);
      const rgbFlat = grid8.reshape([192]);

      // Luminance map (32x32) -> edge energy in 8x8 = 64 features
      const rChan = resized32.slice([0, 0, 0], [32, 32, 1]);
      const gChan = resized32.slice([0, 0, 1], [32, 32, 1]);
      const bChan = resized32.slice([0, 0, 2], [32, 32, 1]);
      const lum = rChan.mul(0.299).add(gChan.mul(0.587)).add(bChan.mul(0.114));

      const dx = lum.slice([0, 1, 0], [32, 31, 1]).sub(lum.slice([0, 0, 0], [32, 31, 1])).abs();
      const dy = lum.slice([1, 0, 0], [31, 32, 1]).sub(lum.slice([0, 0, 0], [31, 32, 1])).abs();
      const dxPad = tf.pad(dx, [
        [0, 0],
        [0, 1],
        [0, 0],
      ]);
      const dyPad = tf.pad(dy, [
        [0, 1],
        [0, 0],
        [0, 0],
      ]);
      const edgeEnergy = dxPad.add(dyPad) as tf.Tensor3D;
      const edge8 = tf.image.resizeBilinear(edgeEnergy, [8, 8]).reshape([64]);

      // 4x4 center-vs-outer contrast & red-dominance summary = 16 features
      const grid4 = tf.image.resizeBilinear(resized32, [4, 4]);
      const redDominance = grid4
        .slice([0, 0, 0], [4, 4, 1])
        .sub(grid4.slice([0, 0, 1], [4, 4, 1]).add(grid4.slice([0, 0, 2], [4, 4, 1])).mul(0.5))
        .reshape([16]);

      const combined = tf.concat([rgbFlat, edge8.mul(1.5), redDominance], 0) as tf.Tensor1D;
      const norm = tf.norm(combined).add(1e-6);
      return combined.div(norm) as tf.Tensor1D;
    });
  }

  public async train(
    classes: ImageClass[],
    params: TrainingParams,
    onEpoch: (metric: EpochMetric) => void,
    shouldCancel?: () => boolean,
    onPrepProgress?: (phase: 'loading' | 'extracting', current: number, total: number) => void
  ): Promise<{ finalAccuracy: number; finalLoss: number; mode: FeatureEngineMode }> {
    const activeClasses = classes.filter((c) => c.samples.length > 0);
    if (activeClasses.length < 2) {
      throw new Error('Add at least 2 classes with image samples before training.');
    }

    const totalSamples = activeClasses.reduce((sum, c) => sum + c.samples.length, 0);
    onPrepProgress?.('loading', 0, totalSamples);

    const mode = await this.ensureEngine();
    this.disposeClassifier();

    const featureTensors: tf.Tensor1D[] = [];
    const labelIndices: number[] = [];

    try {
      let processed = 0;
      for (let classIdx = 0; classIdx < activeClasses.length; classIdx++) {
        const cls = activeClasses[classIdx];
        for (const sample of cls.samples) {
          if (shouldCancel?.()) {
            throw new Error('Training cancelled');
          }
          const img = await this.loadImageElement(sample.dataUrl);
          const feat = this.extractFeatures(img);
          featureTensors.push(feat);
          labelIndices.push(classIdx);
          processed += 1;
          onPrepProgress?.('extracting', processed, totalSamples);
          if (processed % 4 === 0) {
            await tf.nextFrame();
          }
        }
      }

      const numSamples = featureTensors.length;
      const featureDim = featureTensors[0].shape[0];

      // Shuffle sample indices for balanced mini-batch SGD
      const order = Array.from({ length: numSamples }, (_, i) => i);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }

      const xs = tf.tidy(() => {
        const stacked = tf.stack(order.map((idx) => featureTensors[idx]));
        return stacked;
      });
      const ys = tf.tidy(() => {
        const orderedLabels = tf.tensor1d(
          order.map((idx) => labelIndices[idx]),
          'int32'
        );
        return tf.oneHot(orderedLabels, activeClasses.length);
      });

      const model = tf.sequential();
      model.add(
        tf.layers.dense({
          units: 64,
          activation: 'relu',
          inputShape: [featureDim],
          kernelInitializer: 'varianceScaling',
        })
      );
      model.add(tf.layers.dropout({ rate: 0.15 }));
      model.add(
        tf.layers.dense({
          units: activeClasses.length,
          activation: 'softmax',
          kernelInitializer: 'varianceScaling',
        })
      );

      model.compile({
        optimizer: tf.train.adam(params.learningRate),
        loss: 'categoricalCrossentropy',
        metrics: ['accuracy'],
      });

      let lastLoss = 1;
      let lastAcc = 0;

      try {
        await model.fit(xs, ys, {
          epochs: params.epochs,
          batchSize: Math.min(params.batchSize, numSamples),
          shuffle: true,
          callbacks: {
            onEpochEnd: async (epoch, logs) => {
              if (shouldCancel?.()) {
                model.stopTraining = true;
                return;
              }
              const loss = Number(logs?.loss ?? 0);
              const acc = Number(logs?.acc ?? logs?.accuracy ?? 0);
              lastLoss = loss;
              lastAcc = acc;
              onEpoch({
                epoch: epoch + 1,
                loss,
                accuracy: acc,
              });
              await tf.nextFrame();
            },
          },
        });
      } finally {
        xs.dispose();
        ys.dispose();
      }

      if (shouldCancel?.()) {
        model.dispose();
        throw new Error('Training cancelled');
      }

      this.classifier = model;
      this.trainedClassIds = activeClasses.map((c) => c.id);

      return {
        finalAccuracy: lastAcc,
        finalLoss: lastLoss,
        mode,
      };
    } finally {
      featureTensors.forEach((t) => t.dispose());
    }
  }

  public predict(source: ImageSource, classes: ImageClass[]): PredictionResult[] {
    if (!this.classifier || this.trainedClassIds.length === 0) {
      return [];
    }

    const probs = tf.tidy(() => {
      const feat = this.extractFeatures(source).expandDims(0);
      const output = this.classifier!.predict(feat) as tf.Tensor;
      return Array.from(output.dataSync());
    });

    const classMap = new Map(classes.map((c) => [c.id, c.name]));

    return this.trainedClassIds
      .map((id, idx) => ({
        classId: id,
        className: classMap.get(id) ?? 'Unknown',
        confidence: probs[idx] ?? 0,
      }))
      .sort((a, b) => b.confidence - a.confidence);
  }

  /**
   * Produces an 8x8 pixel inspection grid so students can see how the image
   * is converted into numeric brightness and RGB values for the neural network.
   */
  public extractPixelGrid(source: ImageSource): PixelCell[] {
    const canvas = document.createElement('canvas');
    canvas.width = 8;
    canvas.height = 8;
    const ctx = canvas.getContext('2d');
    if (!ctx) return [];
    ctx.drawImage(source, 0, 0, 8, 8);
    const data = ctx.getImageData(0, 0, 8, 8).data;
    const cells: PixelCell[] = [];
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const luminance = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      cells.push({ r, g, b, luminance });
    }
    return cells;
  }
}

export const imageEngine = new ImageMLEngine();
