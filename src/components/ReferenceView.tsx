import React, { useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';

const REFERENCE_IMAGE_PATH = '/assets/aistudio/image_247ada66.png';

export const ReferenceView: React.FC = () => {
  const [zoom, setZoom] = useState(1);
  const [failed, setFailed] = useState(false);

  return (
    <div className="flex h-full w-full flex-col bg-[#F4F6F8]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E6EB] bg-white px-6 py-3">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Original Reference Chart
          </h2>
          <p className="text-xs text-slate-500">
            Your uploaded YChem &amp; Besteam diagram for quick comparison while editing.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-[#DCE2E9] bg-[#F8FAFC] p-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out reference"
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-600 hover:bg-white hover:text-slate-900"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[46px] text-center font-mono text-xs text-slate-700 tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in reference"
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-600 hover:bg-white hover:text-slate-900"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            aria-label="Reset reference zoom"
            className="flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-600 hover:bg-white hover:text-slate-900"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>
      </div>

      <div className="thin-scroll flex-1 overflow-auto p-6">
        <div className="mx-auto flex w-fit min-w-full justify-center">
          {failed ? (
            <div className="max-w-md rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
              Original reference image could not be loaded. Switch back to the Chart tab to continue editing.
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-[#DCE2E9] bg-white p-4 shadow-sm">
              <img
                src={REFERENCE_IMAGE_PATH}
                alt="Original YChem & Besteam Organization chart reference"
                referrerPolicy="no-referrer"
                onError={() => setFailed(true)}
                style={{ width: `${Math.round(1120 * zoom)}px`, maxWidth: 'none' }}
                className="block h-auto rounded-lg"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
