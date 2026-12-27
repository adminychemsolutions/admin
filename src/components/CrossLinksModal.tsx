import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { CrossLink, OrgNode } from '../types/org';

interface CrossLinksModalProps {
  open: boolean;
  nodes: OrgNode[];
  links: CrossLink[];
  showCrossLinks: boolean;
  onToggleShow: (val: boolean) => void;
  onAddLink: (fromId: string, toId: string, label: string, color: string) => void;
  onDeleteLink: (id: string) => void;
  onClose: () => void;
}

const LINK_COLORS = [
  { label: 'Amber', value: '#D97706' },
  { label: 'Emerald', value: '#1B652E' },
  { label: 'Blue', value: '#2563EB' },
  { label: 'Slate', value: '#64748B' },
];

export const CrossLinksModal: React.FC<CrossLinksModalProps> = ({
  open,
  nodes,
  links,
  showCrossLinks,
  onToggleShow,
  onAddLink,
  onDeleteLink,
  onClose,
}) => {
  const selectable = nodes.filter((n) => n.tier !== 'division');
  const [fromId, setFromId] = useState(selectable[0]?.id || '');
  const [toId, setToId] = useState(selectable[1]?.id || '');
  const [label, setLabel] = useState('');
  const [color, setColor] = useState('#D97706');

  if (!open) return null;

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromId || !toId || fromId === toId) return;
    onAddLink(fromId, toId, label.trim() || 'Coordination link', color);
    setLabel('');
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[#DCE2E9] bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E2E6EB] px-6 py-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Cross-Functional Coordination Links
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Dashed connector lines showing collaboration between teams.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-6 py-4 space-y-5">
          <label className="flex items-center justify-between rounded-xl border border-[#E2E6EB] bg-[#F8FAFC] px-4 py-3 cursor-pointer">
            <div>
              <div className="text-xs font-semibold text-slate-800">
                Show dashed lines on chart
              </div>
              <div className="text-[11px] text-slate-500">
                Includes links in PNG exports and print view.
              </div>
            </div>
            <input
              type="checkbox"
              checked={showCrossLinks}
              onChange={(e) => onToggleShow(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-[#1B652E]"
            />
          </label>

          {/* Existing links */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-700">
              Active Links ({links.length})
            </div>
            {links.length === 0 ? (
              <p className="text-xs text-slate-500 py-3 text-center border border-dashed border-slate-200 rounded-xl">
                No cross-functional links yet. Add one below.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-[#E2E6EB]">
                {links.map((lk) => {
                  const from = nodeMap.get(lk.fromId);
                  const to = nodeMap.get(lk.toId);
                  return (
                    <div
                      key={lk.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-xs font-medium text-slate-800">
                          <span
                            className="inline-block w-4 shrink-0 border-t-2 border-dashed"
                            style={{ borderColor: lk.color }}
                          />
                          <span className="truncate">
                            {from?.title || 'Unknown'} ↔ {to?.title || 'Unknown'}
                          </span>
                        </div>
                        {lk.label && (
                          <div className="mt-0.5 truncate pl-6 text-[11px] text-slate-500">
                            {lk.label}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteLink(lk.id)}
                        aria-label="Delete link"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Add new link */}
          <form onSubmit={handleSubmit} className="space-y-3 border-t border-[#E2E6EB] pt-4">
            <div className="text-xs font-semibold text-slate-700">Add New Link</div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[11px] text-slate-600">From</span>
                <select
                  value={fromId}
                  onChange={(e) => setFromId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                >
                  {selectable.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.title}
                      {n.name && !n.isVacant ? ` (${n.name})` : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-600">To</span>
                <select
                  value={toId}
                  onChange={(e) => setToId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                >
                  {selectable.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.title}
                      {n.name && !n.isVacant ? ` (${n.name})` : ''}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex items-end gap-2.5">
              <label className="min-w-0 flex-1 block">
                <span className="text-[11px] text-slate-600">Note (optional)</span>
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. Monthly sales alignment"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-600">Color</span>
                <select
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="mt-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800"
                >
                  {LINK_COLORS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="submit"
                disabled={!fromId || !toId || fromId === toId}
                className="inline-flex h-[32px] items-center gap-1 rounded-lg bg-[#1B652E] px-3 text-xs font-medium text-white hover:bg-[#144D23] disabled:opacity-40 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
