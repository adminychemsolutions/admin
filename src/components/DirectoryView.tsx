import React, { useMemo, useState } from 'react';
import { ImagePlus, Plus, Search, X } from 'lucide-react';
import {
  CARD_LEVEL_META,
  DEPARTMENT_META,
  DEPARTMENT_ORDER,
  normalizeDepartment,
  resolveCardLevel,
} from '../data/defaultOrg';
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
        const normalizedDept = normalizeDepartment(n.department);
        if (deptFilter !== 'all' && normalizedDept !== deptFilter) return false;
        if (brandFilter !== 'all' && n.brand !== brandFilter) return false;
        if (onlyVacant && !n.isVacant) return false;
        if (!q) return true;
        const parentTitle = n.parentId ? nodeMap.get(n.parentId)?.title || '' : '';
        const levelLabel = CARD_LEVEL_META[resolveCardLevel(n)].label;
        return [
          n.title,
          levelLabel,
          n.name,
          ...(n.additionalNames || []),
          ...n.duties,
          DEPARTMENT_META[normalizedDept].label,
          n.brand,
          parentTitle,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        const dDiff =
          DEPARTMENT_ORDER.indexOf(normalizeDepartment(a.department)) -
          DEPARTMENT_ORDER.indexOf(normalizeDepartment(b.department));
        if (dDiff !== 0) return dDiff;
        return a.title.localeCompare(b.title);
      });
  }, [roleNodes, deptFilter, brandFilter, onlyVacant, searchQuery, nodeMap]);

  const uniquePeople = useMemo(() => roleCountByPerson.size, [roleCountByPerson]);

  const openPositions = useMemo(
    () => roleNodes.filter((n) => n.isVacant).length,
    [roleNodes]
  );

  const photosUploaded = useMemo(
    () => roleNodes.filter((n) => n.photoId && images[n.photoId]).length,
    [roleNodes, images]
  );

  const hasActiveFilter =
    Boolean(searchQuery.trim()) || deptFilter !== 'all' || brandFilter !== 'all' || onlyVacant;

  const resetFilters = () => {
    onSearchChange('');
    setDeptFilter('all');
    setBrandFilter('all');
    setOnlyVacant(false);
  };

  return (
    <div className="thin-scroll h-full w-full overflow-y-auto bg-[#F4F6F8] px-4 py-5 sm:px-6 sm:py-6">
      <div className="mx-auto max-w-[1260px] space-y-4">
        {/* Clean Summary Row */}
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E2E6EB] pb-4">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold text-slate-900 tracking-tight">
              Organization Directory
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 tabular-nums">
              <span>{roleNodes.length} positions</span>
              <span aria-hidden="true">·</span>
              <span>{uniquePeople} unique staff</span>
              <span aria-hidden="true">·</span>
              <span className={openPositions > 0 ? 'font-medium text-red-700' : ''}>
                {openPositions} open
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {photosUploaded}/{roleNodes.length} photos inserted
              </span>
              {hasActiveFilter && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#1B652E]">
                    Showing {filtered.length} of {roleNodes.length}
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onQuickAddRole}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B652E] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#144D23] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Position
          </button>
        </div>

        {/* Balanced Single-Row Filters Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search name, role, level, or duty..."
              className="w-full rounded-lg border border-[#DCE2E9] bg-white py-2 pl-9 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1B652E] focus:outline-none focus:ring-2 focus:ring-[#1B652E]/15"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="Filter by department"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value as DepartmentKey | 'all')}
            className="rounded-lg border border-[#DCE2E9] bg-white px-2.5 py-2 text-xs font-medium text-slate-700 focus:border-[#1B652E] focus:outline-none focus:ring-2 focus:ring-[#1B652E]/15"
          >
            <option value="all">All departments</option>
            {DEPARTMENT_ORDER.map((k) => (
              <option key={k} value={k}>
                {DEPARTMENT_META[k].label}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-0.5 rounded-lg bg-slate-200/70 p-0.5 shrink-0">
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
            className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              onlyVacant
                ? 'border-red-300 bg-red-50 text-red-700'
                : 'border-[#DCE2E9] bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Open only ({openPositions})
          </button>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-lg px-2 py-2 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-200/60 hover:text-slate-800 whitespace-nowrap shrink-0"
            >
              Reset
            </button>
          )}
        </div>

        {/* Clean Responsive Roster Table (all columns fit without right-edge clipping) */}
        <div className="overflow-hidden rounded-xl border border-[#DCE2E9] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="overflow-x-auto">
            <table className="w-full table-fixed border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E2E6EB] bg-[#F8FAFC] text-[11.5px] font-semibold tracking-[0.01em] text-slate-600">
                  <th className="w-[24%] py-2.5 pl-4 pr-2.5">Person &amp; Photo</th>
                  <th className="w-[26%] py-2.5 px-2.5">Position</th>
                  <th className="w-[17%] py-2.5 px-2.5">Department</th>
                  <th className="w-[9%] py-2.5 px-2.5">Entity</th>
                  <th className="w-[14%] py-2.5 px-2.5">Reports To</th>
                  <th className="w-[10%] py-2.5 pl-2 pr-3.5 text-right">Photo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[12.5px]">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-sm text-slate-500">
                      <p>No matching positions found. Try adjusting your search or filters.</p>
                      {hasActiveFilter && (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Clear all filters
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  filtered.map((n) => {
                    const normalizedDept = normalizeDepartment(n.department);
                    const dept = DEPARTMENT_META[normalizedDept];
                    const levelLabel = CARD_LEVEL_META[resolveCardLevel(n)].label;
                    const parent = n.parentId ? nodeMap.get(n.parentId) : null;
                    const photoSrc = n.photoId ? images[n.photoId] : undefined;
                    const normName = n.name.trim().toLowerCase().replace(/\s+/g, ' ');
                    const heldCount =
                      !n.isVacant && normName ? roleCountByPerson.get(normName) || 1 : 0;
                    const isSelected = selectedNodeId === n.id;

                    return (
                      <tr
                        key={n.id}
                        onClick={() => onSelectNode(n.id)}
                        className={`cursor-pointer align-middle transition-colors ${
                          isSelected ? 'bg-[#E9F2EB]/60' : 'hover:bg-slate-50/90'
                        }`}
                      >
                        <td className="py-2.5 pl-4 pr-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <AvatarBox
                              name={n.name}
                              title={n.title}
                              department={normalizedDept}
                              isVacant={n.isVacant}
                              photoSrc={photoSrc}
                              shape={n.photoShape || 'circle'}
                              focusX={n.photoFocusX ?? 50}
                              focusY={n.photoFocusY ?? 35}
                              zoom={n.photoZoom ?? 1}
                              size={34}
                              interactiveUpload
                              onQuickUpload={() => onTriggerNodePhotoPicker(n.id)}
                            />
                            <div className="min-w-0 flex-1">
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
                        <td className="py-2.5 px-2.5">
                          <div
                            className={`break-words font-medium leading-snug ${
                              n.isVacant ? 'text-red-700' : 'text-slate-800'
                            }`}
                          >
                            {n.title}
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-slate-400">
                            {levelLabel}
                            {n.duties.length > 0 ? ` · ${n.duties.join(' · ')}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 text-xs leading-snug text-slate-600 break-words">
                          {dept.label}
                        </td>
                        <td className="py-2.5 px-2.5 text-xs whitespace-nowrap">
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
                        <td className="py-2.5 px-2.5 text-xs leading-snug text-slate-500 break-words">
                          {parent ? parent.title : 'Top Level'}
                        </td>
                        <td className="py-2.5 pl-2 pr-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onTriggerNodePhotoPicker(n.id);
                            }}
                            title={photoSrc ? 'Change photo' : 'Insert photo'}
                            aria-label={photoSrc ? `Change photo for ${n.name || n.title}` : `Insert photo for ${n.name || n.title}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11.5px] font-medium text-slate-700 transition-colors hover:border-[#1B652E] hover:text-[#1B652E]"
                          >
                            <ImagePlus className="h-3.5 w-3.5 shrink-0" />
                            <span className="hidden xl:inline">
                              {photoSrc ? 'Change' : 'Insert'}
                            </span>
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
