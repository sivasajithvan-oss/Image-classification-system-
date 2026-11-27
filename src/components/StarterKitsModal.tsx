import React from 'react';
import { X } from 'lucide-react';
import { STARTER_KITS } from '../ml/starterKits';
import { StarterKit } from '../types/ml';

interface StarterKitsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectKit: (kit: StarterKit) => void;
}

export const StarterKitsModal: React.FC<StarterKitsModalProps> = ({
  isOpen,
  onClose,
  onSelectKit,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="starter-kits-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-[#27272F] bg-[#121216] p-6">
        <div className="flex items-start justify-between gap-4 border-b border-[#27272F] pb-4">
          <div>
            <h2 id="starter-kits-title" className="font-display text-2xl font-semibold text-[#F4F4F5]">
              Image Recognition Starter Kits
            </h2>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              Load a ready-made dataset to train immediately, or start with empty buckets for your own camera.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close starter kits"
            className="rounded-lg p-2 text-[#A1A1AA] transition-colors hover:bg-[#18181D] hover:text-[#F4F4F5]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {STARTER_KITS.map((kit) => (
            <button
              key={kit.id}
              type="button"
              onClick={() => {
                onSelectKit(kit);
                onClose();
              }}
              className="flex flex-col items-start justify-between rounded-xl border border-[#27272F] bg-[#09090B] p-4 text-left transition-colors hover:border-[#DC2626] hover:bg-[#18181D]"
            >
              <div>
                <h3 className="font-display text-base font-semibold text-[#F4F4F5]">
                  {kit.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#A1A1AA]">
                  {kit.subtitle}
                </p>
              </div>
              <div className="mt-4 flex items-center gap-2 font-mono text-xs tabular-nums text-[#EF4444]">
                <span>
                  {kit.sampleCountPerClass > 0
                    ? `${kit.sampleCountPerClass} samples per class`
                    : 'Empty webcam buckets'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">{kit.recommendedTool}</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
