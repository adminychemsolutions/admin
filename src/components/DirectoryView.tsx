import React, { useMemo, useState } from 'react';
import { ImagePlus, Plus, Search } from 'lucide-react';
import { DEPARTMENT_META, DEPARTMENT_ORDER } from '../data/defaultOrg';
import type { BrandKey, DepartmentKey, OrgNode } from '../types/org';
import { AvatarBox } from './AvatarBox';

interface DirectoryViewProps {
  nodes: OrgNode[];
  images: Record<string, string>;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedNodeId: string | null;
  onSelectNode: (id: string) => void;
  onTriggerNodePhotoPicker: (nodeId: string) => void;
  onQuickAddRole: () => void;
}

export const DirectoryView: React.FC<DirectoryViewProps> = ({
  nodes,
  images,
  searchQuery,
  onSearchChange,
  selectedNodeId,
  onSelectNode,
  onTriggerNodePhotoPicker,
  onQuickAddRole,
}) => {
  const [deptFilter, setDeptFilter] = useState<DepartmentKey | 'all'>('all');
  const [brandFilter, setBrandFilter] = useState<BrandKey | 'all'>('all');
  const [onlyVacant, setOnlyVacant] = useState(false);

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const roleNodes = useMemo(() => nodes.filter((n) => n.tier !== 'division'), [nodes]);

  // Count how many positions each person holds across the organization
  const roleCountByPerson = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of roleNodes) {
      if (n.isVacant) continue;
      const names = [n.name, ...(n.additionalNames || [])]
        .map((s) => s.trim().toLowerCase().replace(/\s+/g, ' '))
        .filter(Boolean);
      for (const name of names) {
        counts.set(name, (counts.get(name) || 0) + 1);
      }
    }
    return counts;
  }, [roleNodes]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roleNodes
      .filter((n) => {
        if (deptFilter !== 'all' && n.department !== deptFilter) return false;
        if (brandFilter !== 'all' && n.brand !== brandFilter) return false;
        if (onlyVacant && !n.isVacant) return false;
        if (!q) return true;
        const parentTitle = n.parentId ? nodeMap.get(n.parentId)?.title || '' : '';
        return [
          n.title,
          n.name,
          ...(n.additionalNames || []),
          ...n.duties,
          DEPARTMENT_META[n.department].label,
          n.brand,
          parentTitle,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        const dDiff =
          DEPARTMENT_ORDER.indexOf(a.department) - DEPARTMENT_ORDER.indexOf(b.department);
        if (dDiff !== 0) return dDiff;
        return a.title.localeCompare(b.title);
      });
  }, [roleNodes, deptFilter, brandFilter, onlyVacant, searchQuery, nodeMap]);

  const uniquePeople = useMemo(() => {
    return roleCountByPerson.size;
  }, [roleCountByPerson]);

  const openPositions = useMemo(
    () => roleNodes.filter((n) => n.isVacant).length,
    [roleNodes]
  );

  const photosUploaded = useMemo(
    () => roleNodes.filter((n) => n.photoId && images[n.photoId]).length,
    [roleNodes, images]
  );

  return (
    <div className="thin-scroll h-full w-full overflow-y-auto bg-[#F4F6F8] px-6 py-6">
      <div className="mx-auto max-w-[1220px] space-y-5">
        {/* Clean Summary Row (no nested pill boxes) */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E6EB] pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 tracking-tight">
              Organization Directory
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
              <span>{roleNodes.length} positions</span>
              <span aria-hidden="true">·</span>
              <span>{uniquePeople} unique staff</span>
              <span aria-hidden="true">·</span>
              <span className={openPositions > 0 ? 'text-red-700 font-medium' : ''}>
                {openPositions} open
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {photosUploaded}/{roleNodes.length} photos inserted
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onQuickAddRole}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B652E] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#144D23] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Position
          </button>
        </div>

        {/* Filters Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search name, role, or duty..."
              className="w-full rounded-lg border border-[#DCE2E9] bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value as DepartmentKey | 'all')}
              className="rounded-lg border border-[#DCE2E9] bg-white px-3 py-2 text-xs text-slate-700"
            >
              <option value="all">All departments</option>
              {DEPARTMENT_ORDER.map((k) => (
                <option key={k} value={k}>
                  {DEPARTMENT_META[k].label}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-0.5">
              {(
                [
                  { key: 'all', label: 'All' },
                  { key: 'ychem', label: 'YChem' },
                  { key: 'besteam', label: 'Besteam' },
                ] as { key: BrandKey | 'all'; label: string }[]
              ).map((b) => (
                <button
                  key={b.key}
                  type="button"
                  onClick={() => setBrandFilter(b.key)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    brandFilter === b.key
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setOnlyVacant((v) => !v)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                onlyVacant
                  ? 'border-red-300 bg-red-50 text-red-700'
                  : 'border-[#DCE2E9] bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              Open only ({openPositions})
            </button>
          </div>
        </div>

        {/* Clean Roster Table */}
        <div className="overflow-hidden rounded-xl border border-[#DCE2E9] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E6EB] bg-[#F8FAFC] text-[11.5px] font-medium text-slate-500">
                  <th className="py-2.5 pl-4 pr-3">Person & Photo</th>
                  <th className="py-2.5 px-3">Position</th>
                  <th className="py-2.5 px-3">Department</th>
                  <th className="py-2.5 px-3">Entity</th>
                  <th className="py-2.5 px-3">Reports To</th>
                  <th className="py-2.5 pl-3 pr-4 text-right">Photo Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-sm text-slate-500">
                      No matching positions found. Try adjusting your search or filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map((n) => {
                    const dept = DEPARTMENT_META[n.department];
                    const parent = n.parentId ? nodeMap.get(n.parentId) : null;
                    const photoSrc = n.photoId ? images[n.photoId] : undefined;
                    const normName = n.name.trim().toLowerCase().replace(/\s+/g, ' ');
                    const heldCount = !n.isVacant && normName ? roleCountByPerson.get(normName) || 1 : 0;
                    const isSelected = selectedNodeId === n.id;

                    return (
                      <tr
                        key={n.id}
                        onClick={() => onSelectNode(n.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-[#E9F2EB]/60' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2.5 pl-4 pr-3">
                          <div className="flex items-center gap-3">
                            <AvatarBox
                              name={n.name}
                              title={n.title}
                              department={n.department}
                              isVacant={n.isVacant}
                              photoSrc={photoSrc}
                              shape={n.photoShape || 'circle'}
                              focusX={n.photoFocusX ?? 50}
                              focusY={n.photoFocusY ?? 35}
                              zoom={n.photoZoom ?? 1}
                              size={36}
                              interactiveUpload
                              onQuickUpload={() => onTriggerNodePhotoPicker(n.id)}
                            />
                            <div className="min-w-0">
                              <div
                                className={`truncate font-medium ${
                                  n.isVacant ? 'text-red-700' : 'text-slate-900'
                                }`}
                              >
                                {n.isVacant ? 'Open Position' : n.name || 'Unassigned'}
                              </div>
                              {n.additionalNames && n.additionalNames.length > 0 && (
                                <div className="truncate text-[11px] text-slate-500">
                                  + {n.additionalNames.join(', ')}
                                </div>
                              )}
                              {heldCount > 1 && (
                                <div className="text-[11px] text-slate-400 tabular-nums">
                                  Holds {heldCount} roles
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div
                            className={`font-medium ${
                              n.isVacant ? 'text-red-700' : 'text-slate-800'
                            }`}
                          >
                            {n.title}
                          </div>
                          {n.duties.length > 0 && (
                            <div className="mt-0.5 max-w-[260px] truncate text-[11px] text-slate-500">
                              {n.duties.join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                          {dept.shortLabel}
                        </td>
                        <td className="py-2.5 px-3 text-xs whitespace-nowrap">
                          <span
                            className={
                              n.brand === 'ychem'
                                ? 'font-medium text-[#1B652E]'
                                : n.brand === 'besteam'
                                ? 'font-medium text-[#1D4ED8]'
                                : 'text-slate-500'
                            }
                          >
                            {n.brand === 'ychem'
                              ? 'YChem'
                              : n.brand === 'besteam'
                              ? 'Besteam'
                              : 'Shared'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-500 whitespace-nowrap">
                          {parent ? parent.title : 'Top Level'}
                        </td>
                        <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onTriggerNodePhotoPicker(n.id);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-[#1B652E] hover:text-[#1B652E]"
                          >
                            <ImagePlus className="h-3.5 w-3.5" />
                            {photoSrc ? 'Change' : 'Insert'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
