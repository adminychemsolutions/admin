import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Copy,
  ImagePlus,
  Plus,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  CARD_LEVEL_META,
  CARD_LEVEL_ORDER,
  DEPARTMENT_META,
  DEPARTMENT_ORDER,
  cardLevelToTier,
  normalizeDepartment,
  resolveCardLevel,
} from '../data/defaultOrg';
import type {
  BrandKey,
  CardLevelKey,
  ChildLayout,
  DepartmentKey,
  OrgNode,
  PhotoShape,
} from '../types/org';
import { AvatarBox } from './AvatarBox';

interface NodeEditorDrawerProps {
  node: OrgNode | null;
  allNodes: OrgNode[];
  photoSrc?: string;
  onClose: () => void;
  onUpdate: (id: string, patch: Partial<OrgNode>) => void;
  onUploadPhotoFile: (nodeId: string, file: File) => void;
  onSetPhotoUrl: (nodeId: string, url: string) => void;
  onRemovePhoto: (nodeId: string) => void;
  onOpenDrivePicker?: (nodeId: string) => void;
  onAddChild: (parentId: string) => void;
  onDuplicate: (nodeId: string) => void;
  onDelete: (nodeId: string, mode: 'promote' | 'subtree') => void;
  onMoveOrder: (nodeId: string, direction: 'prev' | 'next') => void;
}

function getDescendantIds(rootId: string, nodes: OrgNode[]): Set<string> {
  const blocked = new Set<string>([rootId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const n of nodes) {
      if (n.parentId && blocked.has(n.parentId) && !blocked.has(n.id)) {
        blocked.add(n.id);
        changed = true;
      }
    }
  }
  return blocked;
}

export const NodeEditorDrawer: React.FC<NodeEditorDrawerProps> = ({
  node,
  allNodes,
  photoSrc,
  onClose,
  onUpdate,
  onUploadPhotoFile,
  onSetPhotoUrl,
  onRemovePhoto,
  onOpenDrivePicker,
  onAddChild,
  onDuplicate,
  onDelete,
  onMoveOrder,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [newDuty, setNewDuty] = useState('');
  const [newAdditionalName, setNewAdditionalName] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [showUrlField, setShowUrlField] = useState(false);
  const [dropActive, setDropActive] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setNewDuty('');
    setNewAdditionalName('');
    setUrlInput('');
    setShowUrlField(false);
    setConfirmDelete(false);
  }, [node?.id]);

  const directChildren = useMemo(() => {
    if (!node) return [];
    return allNodes
      .filter((n) => n.parentId === node.id)
      .sort((a, b) => a.order - b.order);
  }, [allNodes, node]);

  const siblingCount = useMemo(() => {
    if (!node) return 0;
    return allNodes.filter((n) => n.parentId === node.parentId).length;
  }, [allNodes, node]);

  const validParents = useMemo(() => {
    if (!node) return [];
    const blocked = getDescendantIds(node.id, allNodes);
    return allNodes
      .filter((n) => !blocked.has(n.id))
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [allNodes, node]);

  if (!node) return null;

  const isRoot = node.parentId === null;

  const handleAddDuty = (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = newDuty.trim();
    if (!text) return;
    onUpdate(node.id, { duties: [...node.duties, text] });
    setNewDuty('');
  };

  const handleUpdateDuty = (idx: number, val: string) => {
    const next = [...node.duties];
    next[idx] = val;
    onUpdate(node.id, { duties: next });
  };

  const handleRemoveDuty = (idx: number) => {
    onUpdate(node.id, { duties: node.duties.filter((_, i) => i !== idx) });
  };

  const handleAddExtraName = (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = newAdditionalName.trim();
    if (!text) return;
    onUpdate(node.id, {
      additionalNames: [...(node.additionalNames || []), text],
    });
    setNewAdditionalName('');
  };

  const handleRemoveExtraName = (idx: number) => {
    onUpdate(node.id, {
      additionalNames: (node.additionalNames || []).filter((_, i) => i !== idx),
    });
  };

  const handleApplyUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = urlInput.trim();
    if (!clean) return;
    onSetPhotoUrl(node.id, clean);
    setUrlInput('');
    setShowUrlField(false);
  };

  return (
    <aside
      aria-label="Edit position"
      className="no-print fixed inset-y-0 right-0 z-40 flex h-full w-full max-w-[390px] shrink-0 flex-col border-l border-[#DCE2E9] bg-white shadow-[-8px_0_32px_-20px_rgba(15,23,42,0.22)] lg:static lg:z-auto"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#E2E6EB] px-5 py-3.5">
        <div className="min-w-0">
          <h3 className="truncate font-display text-[15px] font-semibold text-slate-900">
            Edit Position
          </h3>
          <p className="truncate text-xs text-slate-500">{DEPARTMENT_META[node.department].label}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close editor"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="thin-scroll flex-1 overflow-y-auto px-5 py-4 space-y-5">
        {/* Photo & Framing Section (only for executive & role nodes) */}
        {node.tier !== 'division' && (
          <section
            onDragOver={(e) => {
              e.preventDefault();
              setDropActive(true);
            }}
            onDragLeave={() => setDropActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDropActive(false);
              const file = e.dataTransfer.files?.[0];
              if (file && file.type.startsWith('image/')) {
                onUploadPhotoFile(node.id, file);
              }
            }}
            className={`rounded-xl border p-3.5 transition-colors ${
              dropActive
                ? 'border-dashed border-[#1B652E] bg-[#E9F2EB]'
                : 'border-[#E2E6EB] bg-[#F8FAFC]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUploadPhotoFile(node.id, f);
                e.currentTarget.value = '';
              }}
            />

            <div className="flex items-center gap-3.5">
              <AvatarBox
                name={node.name}
                title={node.title}
                department={node.department}
                isVacant={node.isVacant}
                photoSrc={photoSrc}
                shape={node.photoShape || 'circle'}
                focusX={node.photoFocusX ?? 50}
                focusY={node.photoFocusY ?? 35}
                zoom={node.photoZoom ?? 1}
                size={68}
                interactiveUpload
                onQuickUpload={() => fileInputRef.current?.click()}
              />

              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-slate-800">Employee Photo</div>
                <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                  Upload or drop an image file here. Saved locally in your browser.
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B652E] px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#144D23] whitespace-nowrap"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    {photoSrc ? 'Replace' : 'Insert Photo'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowUrlField((v) => !v)}
                    className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                  >
                    Image URL
                  </button>
                  {onOpenDrivePicker && (
                    <button
                      type="button"
                      onClick={() => onOpenDrivePicker(node.id)}
                      className="inline-flex items-center rounded-lg border border-[#C6D8C9] bg-[#E9F2EB] px-2.5 py-1.5 text-xs font-medium text-[#1B652E] transition-colors hover:bg-[#dceadd] whitespace-nowrap"
                    >
                      From Drive
                    </button>
                  )}
                  {photoSrc && (
                    <button
                      type="button"
                      onClick={() => onRemovePhoto(node.id)}
                      className="inline-flex items-center rounded-lg px-2 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 whitespace-nowrap"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            {showUrlField && (
              <form onSubmit={handleApplyUrl} className="mt-3 flex gap-1.5">
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://example.com/photo.jpg"
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                >
                  Apply
                </button>
              </form>
            )}

            {/* Shape & Framing controls */}
            <div className="mt-3 border-t border-slate-200/80 pt-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-slate-600">Frame shape</span>
                <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-0.5">
                  {(['circle', 'rounded', 'square'] as PhotoShape[]).map((sh) => (
                    <button
                      key={sh}
                      type="button"
                      onClick={() => onUpdate(node.id, { photoShape: sh })}
                      className={`rounded-md px-2 py-1 text-[11px] font-medium capitalize transition-colors ${
                        (node.photoShape || 'circle') === sh
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {sh}
                    </button>
                  ))}
                </div>
              </div>

              {photoSrc && (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <label className="block">
                    <span className="flex items-center justify-between text-[11px] text-slate-600">
                      <span>Zoom</span>
                      <span className="font-mono tabular-nums">
                        {Math.round((node.photoZoom ?? 1) * 100)}%
                      </span>
                    </span>
                    <input
                      type="range"
                      min={1}
                      max={2}
                      step={0.05}
                      value={node.photoZoom ?? 1}
                      onChange={(e) =>
                        onUpdate(node.id, { photoZoom: parseFloat(e.target.value) })
                      }
                      className="mt-1 w-full accent-[#1B652E]"
                    />
                  </label>
                  <label className="block">
                    <span className="flex items-center justify-between text-[11px] text-slate-600">
                      <span>Vertical focus</span>
                      <span className="font-mono tabular-nums">
                        {Math.round(node.photoFocusY ?? 35)}%
                      </span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={node.photoFocusY ?? 35}
                      onChange={(e) =>
                        onUpdate(node.id, { photoFocusY: parseInt(e.target.value, 10) })
                      }
                      className="mt-1 w-full accent-[#1B652E]"
                    />
                  </label>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Role & Person Details */}
        <section className="space-y-3">
          <label className="block">
            <span className="text-xs font-medium text-slate-700">Position / Title</span>
            <input
              type="text"
              value={node.title}
              onChange={(e) => onUpdate(node.id, { title: e.target.value })}
              placeholder="e.g. Sale Supervisor"
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
            />
          </label>

          {node.tier !== 'division' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(node.isVacant)}
                    onChange={(e) =>
                      onUpdate(node.id, {
                        isVacant: e.target.checked,
                        name: e.target.checked
                          ? 'Open Position'
                          : node.name === 'Open Position'
                          ? ''
                          : node.name,
                      })
                    }
                    className="h-4 w-4 rounded border-slate-300 accent-red-600"
                  />
                  Mark as Open / Vacant position
                </label>
              </div>

              {!node.isVacant && (
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Person Name</span>
                  <input
                    type="text"
                    value={node.name}
                    onChange={(e) => onUpdate(node.id, { name: e.target.value })}
                    placeholder="e.g. Ms. Sam Soriya"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
                  />
                </label>
              )}

              {/* Additional names for shared roles (e.g. Oversea / Local) */}
              {!node.isVacant && (
                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-slate-700">
                    Additional team member(s)
                  </span>
                  {(node.additionalNames || []).map((extra, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={extra}
                        onChange={(e) => {
                          const next = [...(node.additionalNames || [])];
                          next[idx] = e.target.value;
                          onUpdate(node.id, { additionalNames: next });
                        }}
                        className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveExtraName(idx)}
                        aria-label="Remove additional member"
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <form onSubmit={handleAddExtraName} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={newAdditionalName}
                      onChange={(e) => setNewAdditionalName(e.target.value)}
                      placeholder="Add co-assigned name..."
                      className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400"
                    />
                    <button
                      type="submit"
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Plus className="h-3 w-3" />
                      Add
                    </button>
                  </form>
                </div>
              )}
            </>
          )}

          {/* Department, Brand, Card Type */}
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Department</span>
              <select
                value={normalizeDepartment(node.department)}
                onChange={(e) =>
                  onUpdate(node.id, { department: e.target.value as DepartmentKey })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900"
              >
                {DEPARTMENT_ORDER.map((k) => (
                  <option key={k} value={k}>
                    {DEPARTMENT_META[k].label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">Entity / Brand</span>
              <select
                value={node.brand}
                onChange={(e) => onUpdate(node.id, { brand: e.target.value as BrandKey })}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900"
              >
                <option value="shared">Shared (Both)</option>
                <option value="ychem">YChem</option>
                <option value="besteam">Besteam</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Card Level</span>
              <select
                value={resolveCardLevel(node)}
                onChange={(e) => {
                  const nextLevel = e.target.value as CardLevelKey;
                  onUpdate(node.id, {
                    cardLevel: nextLevel,
                    tier: cardLevelToTier(nextLevel, node.tier),
                  });
                }}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900"
              >
                {CARD_LEVEL_ORDER.map((k) => (
                  <option key={k} value={k}>
                    {CARD_LEVEL_META[k].label}
                  </option>
                ))}
              </select>
            </label>

            {!isRoot && (
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Reports To</span>
                <select
                  value={node.parentId || ''}
                  onChange={(e) => onUpdate(node.id, { parentId: e.target.value || null })}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900"
                >
                  {validParents.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                      {p.name && !p.isVacant ? ` — ${p.name}` : ''}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {!isRoot && node.tier !== 'division' && (
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(node.isAssistant)}
                onChange={(e) => onUpdate(node.id, { isAssistant: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 accent-[#1B652E]"
              />
              Side assistant branch (like Assistant Managing Director)
            </label>
          )}

          {/* Sibling Order */}
          {!isRoot && siblingCount > 1 && (
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="text-xs text-slate-600">Position among siblings</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onMoveOrder(node.id, 'prev')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ArrowUp className="h-3 w-3 -rotate-90" />
                  Left / Up
                </button>
                <button
                  type="button"
                  onClick={() => onMoveOrder(node.id, 'next')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Right / Down
                  <ArrowUp className="h-3 w-3 rotate-90" />
                </button>
              </div>
            </div>
          )}

          {/* Direct Team Layout */}
          {directChildren.length >= 2 && (
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-xs font-medium text-slate-700">Team arrangement</span>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
                {(
                  [
                    { key: 'row', label: 'Row' },
                    { key: 'stack', label: 'Stack' },
                    { key: 'grid2', label: '2-Col' },
                  ] as { key: ChildLayout; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => onUpdate(node.id, { childLayout: opt.key })}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      (node.childLayout || 'row') === opt.key
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Duties / Responsibilities */}
        {node.tier !== 'division' && (
          <section className="border-t border-[#E2E6EB] pt-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">Key Responsibilities</span>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {node.duties.length} items
              </span>
            </div>

            {node.duties.length > 0 && (
              <div className="space-y-1.5">
                {node.duties.map((duty, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <span className="w-4 shrink-0 text-right font-mono text-[11px] text-slate-400 tabular-nums">
                      {idx + 1}.
                    </span>
                    <input
                      type="text"
                      value={duty}
                      onChange={(e) => handleUpdateDuty(idx, e.target.value)}
                      className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveDuty(idx)}
                      aria-label="Remove responsibility"
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleAddDuty} className="flex items-center gap-1.5">
              <input
                type="text"
                value={newDuty}
                onChange={(e) => setNewDuty(e.target.value)}
                placeholder="Add responsibility (e.g. TikTok, Design Posters)"
                className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400"
              />
              <button
                type="submit"
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </form>
          </section>
        )}

        {/* Contact & Notes */}
        {node.tier !== 'division' && (
          <section className="border-t border-[#E2E6EB] pt-4 space-y-3">
            <div className="text-xs font-semibold text-slate-800">Contact & Notes</div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="text-[11px] font-medium text-slate-600">Email</span>
                <input
                  type="email"
                  value={node.email || ''}
                  onChange={(e) => onUpdate(node.id, { email: e.target.value })}
                  placeholder="name@ychem.com"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-medium text-slate-600">Phone</span>
                <input
                  type="tel"
                  value={node.phone || ''}
                  onChange={(e) => onUpdate(node.id, { phone: e.target.value })}
                  placeholder="+855 ..."
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400"
                />
              </label>
            </div>
            <label className="block">
              <span className="text-[11px] font-medium text-slate-600">Internal Note</span>
              <textarea
                rows={2}
                value={node.note || ''}
                onChange={(e) => onUpdate(node.id, { note: e.target.value })}
                placeholder="Optional note or reporting remark"
                className="mt-1 w-full resize-none rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400"
              />
            </label>
          </section>
        )}
      </div>

      {/* Footer Actions */}
      <div className="border-t border-[#E2E6EB] bg-[#F8FAFC] px-5 py-3.5 space-y-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onAddChild(node.id)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#1B652E] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#144D23] whitespace-nowrap"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Add Direct Report
          </button>
          {!isRoot && (
            <button
              type="button"
              onClick={() => onDuplicate(node.id)}
              title="Duplicate position"
              className="flex h-[34px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <Copy className="h-3.5 w-3.5" />
              Duplicate
            </button>
          )}
        </div>

        {!isRoot && !confirmDelete && (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete Position
          </button>
        )}

        {confirmDelete && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 space-y-2">
            <p className="text-xs text-red-900">
              {directChildren.length > 0
                ? `This role has ${directChildren.length} direct report(s). Choose how to remove it:`
                : 'Remove this position from the chart?'}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {directChildren.length > 0 ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(node.id, 'promote');
                      setConfirmDelete(false);
                    }}
                    className="rounded-lg bg-white border border-red-300 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                  >
                    Move team up & delete
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(node.id, 'subtree');
                      setConfirmDelete(false);
                    }}
                    className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700"
                  >
                    Delete branch
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onDelete(node.id, 'subtree');
                    setConfirmDelete(false);
                  }}
                  className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700"
                >
                  Confirm Delete
                </button>
              )}
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-red-100/60"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
