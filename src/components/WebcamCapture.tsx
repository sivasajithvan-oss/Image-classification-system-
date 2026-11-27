import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Video } from 'lucide-react';

interface WebcamCaptureProps {
  mode: 'collect' | 'live-predict';
  targetClassName?: string;
  onCaptureSample?: (dataUrl: string) => void;
  onLiveFrame?: (video: HTMLVideoElement) => void;
}

export const WebcamCapture: React.FC<WebcamCaptureProps> = ({
  mode,
  targetClassName,
  onCaptureSample,
  onLiveFrame,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const burstTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  const [cameraState, setCameraState] = useState<'idle' | 'starting' | 'active' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [isBursting, setIsBursting] = useState<boolean>(false);

  const stopCamera = useCallback(() => {
    if (burstTimerRef.current) {
      window.clearInterval(burstTimerRef.current);
      burstTimerRef.current = null;
    }
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setIsBursting(false);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraState('idle');
  }, []);

  const startCamera = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState('error');
      setErrorMessage('Camera access is not supported in this browser. Try Upload or Draw instead.');
      return;
    }

    setCameraState('starting');
    setErrorMessage('');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraState('active');
    } catch {
      setCameraState('error');
      setErrorMessage('Camera permission was blocked or no camera was detected. You can still Draw or Upload images.');
    }
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  // Live continuous inference loop when in live-predict mode
  useEffect(() => {
    if (mode !== 'live-predict' || cameraState !== 'active' || !onLiveFrame) {
      return;
    }

    let lastTick = 0;
    const loop = (time: number) => {
      if (videoRef.current && videoRef.current.readyState >= 2 && time - lastTick > 160) {
        lastTick = time;
        onLiveFrame(videoRef.current);
      }
      rafRef.current = window.requestAnimationFrame(loop);
    };

    rafRef.current = window.requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [mode, cameraState, onLiveFrame]);

  const snapFrame = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || !onCaptureSample) return;

    const canvas = document.createElement('canvas');
    canvas.width = 224;
    canvas.height = 224;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const size = Math.min(vw, vh);
    const sx = (vw - size) / 2;
    const sy = (vh - size) / 2;

    // Mirror horizontally to match webcam preview
    ctx.save();
    ctx.translate(224, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, sx, sy, size, size, 0, 0, 224, 224);
    ctx.restore();

    onCaptureSample(canvas.toDataURL('image/png'));
  }, [onCaptureSample]);

  const startBurst = () => {
    if (cameraState !== 'active') return;
    setIsBursting(true);
    snapFrame();
    burstTimerRef.current = window.setInterval(snapFrame, 220);
  };

  const stopBurst = () => {
    if (burstTimerRef.current) {
      window.clearInterval(burstTimerRef.current);
      burstTimerRef.current = null;
    }
    setIsBursting(false);
  };

  return (
    <div className="space-y-4">
      <div className="relative aspect-square w-full overflow-hidden rounded-lg border border-[#27272F] bg-[#09090B]">
        <video
          ref={videoRef}
          playsInline
          muted
          className={`h-full w-full -scale-x-100 object-cover ${
            cameraState === 'active' ? 'block' : 'hidden'
          }`}
        />

        {cameraState === 'idle' && (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <Video className="mb-3 h-8 w-8 text-[#A1A1AA]" />
            <p className="text-sm font-medium text-[#F4F4F5]">Camera is off</p>
            <p className="mt-1 max-w-xs text-xs text-[#A1A1AA]">
              Turn on your webcam to {mode === 'collect' ? `take snapshots for ${targetClassName || 'this class'}` : 'test your trained model live'}.
            </p>
            <button
              type="button"
              onClick={startCamera}
              className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#B91C1C]"
            >
              <Camera className="h-4 w-4" />
              Turn On Camera
            </button>
          </div>
        )}

        {cameraState === 'starting' && (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <p className="text-sm font-medium text-[#F4F4F5]">Starting camera...</p>
          </div>
        )}

        {cameraState === 'error' && (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <CameraOff className="mb-3 h-8 w-8 text-[#EF4444]" />
            <p className="text-sm font-semibold text-[#F4F4F5]">Camera Unavailable</p>
            <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#A1A1AA]">{errorMessage}</p>
            <button
              type="button"
              onClick={startCamera}
              className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#27272F] bg-[#121216] px-4 py-2 text-xs font-medium text-[#F4F4F5] hover:bg-[#18181D]"
            >
              Retry Camera
            </button>
          </div>
        )}

        {cameraState === 'active' && isBursting && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-3 py-2">
            <p className="text-xs font-semibold text-[#EF4444]">Recording snapshots...</p>
          </div>
        )}
      </div>

      {cameraState === 'active' && (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={stopCamera}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-[#27272F] bg-[#121216] px-4 py-2 text-sm font-medium text-[#F4F4F5] transition-colors hover:bg-[#18181D] whitespace-nowrap"
          >
            Stop Camera
          </button>

          {mode === 'collect' && (
            <button
              type="button"
              onMouseDown={startBurst}
              onMouseUp={stopBurst}
              onMouseLeave={stopBurst}
              onTouchStart={startBurst}
              onTouchEnd={stopBurst}
              className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#B91C1C] whitespace-nowrap select-none"
            >
              <Camera className="h-4 w-4" />
              Hold to Record Samples
            </button>
          )}
        </div>
      )}
    </div>
  );
};
