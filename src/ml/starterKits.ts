import { ImageClass, ImageSample, StarterKit } from '../types/ml';

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

// Deterministic pseudo-random generator so starter kits look hand-drawn yet consistent
function mulberry32(seed: number) {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = 224;
  canvas.height = 224;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#09090B';
  ctx.fillRect(0, 0, 224, 224);
  return [canvas, ctx];
}

function drawShapeSample(
  shape: 'circle' | 'triangle' | 'star',
  index: number
): ImageSample {
  const rand = mulberry32(index * 137 + shape.length * 41);
  const [canvas, ctx] = createCanvas();

  const cx = 112 + (rand() - 0.5) * 26;
  const cy = 112 + (rand() - 0.5) * 26;
  const radius = 52 + rand() * 24;
  const rotation = (rand() - 0.5) * 0.55;
  const strokeWidth = 8 + rand() * 6;
  const useRed = index % 2 === 0;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  ctx.lineWidth = strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = useRed ? '#EF4444' : '#F4F4F5';
  ctx.fillStyle = useRed ? 'rgba(220, 38, 38, 0.14)' : 'rgba(244, 244, 245, 0.08)';

  ctx.beginPath();
  if (shape === 'circle') {
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
  } else if (shape === 'triangle') {
    for (let i = 0; i < 3; i++) {
      const angle = (i * 2 * Math.PI) / 3 - Math.PI / 2;
      const x = Math.cos(angle) * (radius * 1.1);
      const y = Math.sin(angle) * (radius * 1.1);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  } else {
    const spikes = 5;
    const outer = radius * 1.15;
    const inner = radius * 0.48;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const angle = (i * Math.PI) / spikes - Math.PI / 2;
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  return {
    id: uid('smp'),
    dataUrl: canvas.toDataURL('image/png'),
    source: 'starter',
    createdAt: Date.now(),
  };
}

function drawSuitSample(
  suit: 'heart' | 'diamond' | 'spade',
  index: number
): ImageSample {
  const rand = mulberry32(index * 211 + suit.length * 59);
  const [canvas, ctx] = createCanvas();

  const cx = 112 + (rand() - 0.5) * 20;
  const cy = 112 + (rand() - 0.5) * 20;
  const scale = 0.82 + rand() * 0.34;
  const rot = (rand() - 0.5) * 0.3;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  if (suit === 'heart') {
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.moveTo(0, 52);
    ctx.bezierCurveTo(-72, 8, -72, -52, -34, -56);
    ctx.bezierCurveTo(-12, -58, 0, -36, 0, -24);
    ctx.bezierCurveTo(0, -36, 12, -58, 34, -56);
    ctx.bezierCurveTo(72, -52, 72, 8, 0, 52);
    ctx.closePath();
    ctx.fill();
  } else if (suit === 'diamond') {
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.moveTo(0, -64);
    ctx.lineTo(50, 0);
    ctx.lineTo(0, 64);
    ctx.lineTo(-50, 0);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#F4F4F5';
    ctx.beginPath();
    ctx.moveTo(0, -62);
    ctx.bezierCurveTo(68, -14, 68, 40, 26, 40);
    ctx.bezierCurveTo(10, 40, 4, 28, 0, 22);
    ctx.lineTo(14, 58);
    ctx.lineTo(-14, 58);
    ctx.lineTo(0, 22);
    ctx.bezierCurveTo(-4, 28, -10, 40, -26, 40);
    ctx.bezierCurveTo(-68, 40, -68, -14, 0, -62);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();

  return {
    id: uid('smp'),
    dataUrl: canvas.toDataURL('image/png'),
    source: 'starter',
    createdAt: Date.now(),
  };
}

export const STARTER_KITS: StarterKit[] = [
  {
    id: 'shapes-lab',
    title: 'Shapes Lab',
    subtitle: 'Circles, Triangles, and Stars ready to train and test with the Draw Pad.',
    sampleCountPerClass: 8,
    recommendedTool: 'draw',
    buildClasses: (): ImageClass[] => [
      {
        id: uid('cls'),
        name: 'Circle',
        samples: Array.from({ length: 8 }, (_, i) => drawShapeSample('circle', i)),
      },
      {
        id: uid('cls'),
        name: 'Triangle',
        samples: Array.from({ length: 8 }, (_, i) => drawShapeSample('triangle', i)),
      },
      {
        id: uid('cls'),
        name: 'Star',
        samples: Array.from({ length: 8 }, (_, i) => drawShapeSample('star', i)),
      },
    ],
  },
  {
    id: 'card-suits',
    title: 'Playing Card Suits',
    subtitle: 'Crimson Hearts, Red Diamonds, and Crisp White Spades on obsidian.',
    sampleCountPerClass: 8,
    recommendedTool: 'draw',
    buildClasses: (): ImageClass[] => [
      {
        id: uid('cls'),
        name: 'Hearts',
        samples: Array.from({ length: 8 }, (_, i) => drawSuitSample('heart', i)),
      },
      {
        id: uid('cls'),
        name: 'Diamonds',
        samples: Array.from({ length: 8 }, (_, i) => drawSuitSample('diamond', i)),
      },
      {
        id: uid('cls'),
        name: 'Spades',
        samples: Array.from({ length: 8 }, (_, i) => drawSuitSample('spade', i)),
      },
    ],
  },
  {
    id: 'hand-gestures',
    title: 'Hand Gestures (Webcam)',
    subtitle: 'Empty buckets set up for live camera snapshots of hand signs.',
    sampleCountPerClass: 0,
    recommendedTool: 'webcam',
    buildClasses: (): ImageClass[] => [
      { id: uid('cls'), name: 'Thumbs Up', samples: [] },
      { id: uid('cls'), name: 'Peace Sign', samples: [] },
      { id: uid('cls'), name: 'Open Palm', samples: [] },
    ],
  },
  {
    id: 'blank-studio',
    title: 'Blank Two-Class Studio',
    subtitle: 'Start fresh with two empty image buckets and custom labels.',
    sampleCountPerClass: 0,
    recommendedTool: 'upload',
    buildClasses: (): ImageClass[] => [
      { id: uid('cls'), name: 'Class 1', samples: [] },
      { id: uid('cls'), name: 'Class 2', samples: [] },
    ],
  },
];

export function createClassId(): string {
  return uid('cls');
}

export function createSampleId(): string {
  return uid('smp');
}
