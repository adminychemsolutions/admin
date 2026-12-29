import type {
  CardLevelKey,
  DepartmentKey,
  DepartmentMeta,
  NodeTier,
  OrgChartState,
  OrgNode,
} from '../types/org';

export const DEPARTMENT_META: Record<DepartmentKey, DepartmentMeta> = {
  managing_director: {
    key: 'managing_director',
    label: 'Managing Director',
    shortLabel: 'Managing Director',
    accent: '#B45309',
    softBg: '#FEF7EC',
    border: '#F3D4A0',
    text: '#92400E',
  },
  assistant_md: {
    key: 'assistant_md',
    label: 'Assistance Managing Director',
    shortLabel: 'Assistance Managing Director',
    accent: '#92400E',
    softBg: '#FEF7EC',
    border: '#F3D4A0',
    text: '#78350F',
  },
  finance_admin: {
    key: 'finance_admin',
    label: 'Finance & Administration',
    shortLabel: 'Finance & Administration',
    accent: '#15803D',
    softBg: '#EEF8F1',
    border: '#B6DFC3',
    text: '#166534',
  },
  sales_marketing: {
    key: 'sales_marketing',
    label: 'Sales & Marketing',
    shortLabel: 'Sales & Marketing',
    accent: '#1D4ED8',
    softBg: '#EFF4FE',
    border: '#BFCEF9',
    text: '#1E40AF',
  },
  ops_technical: {
    key: 'ops_technical',
    label: 'Operations & Technical',
    shortLabel: 'Operations & Technical',
    accent: '#0369A1',
    softBg: '#EEF6FC',
    border: '#B5D6EC',
    text: '#075985',
  },
  bizdev: {
    key: 'bizdev',
    label: 'Business Development',
    shortLabel: 'Business Development',
    accent: '#4338CA',
    softBg: '#F1F2FE',
    border: '#C5C9F9',
    text: '#3730A3',
  },
  supply_chain: {
    key: 'supply_chain',
    label: 'Supply Chain',
    shortLabel: 'Supply Chain',
    accent: '#C2410C',
    softBg: '#FEF3EE',
    border: '#F4C9B6',
    text: '#9A3412',
  },
  procurement: {
    key: 'procurement',
    label: 'Procurement/Purchase',
    shortLabel: 'Procurement/Purchase',
    accent: '#B45309',
    softBg: '#FEF7EC',
    border: '#F3D4A0',
    text: '#92400E',
  },
  warehouse: {
    key: 'warehouse',
    label: 'Warehouse',
    shortLabel: 'Warehouse',
    accent: '#0F766E',
    softBg: '#EEF8F6',
    border: '#B5DFD9',
    text: '#0E5D57',
  },
  logistics: {
    key: 'logistics',
    label: 'Logistics',
    shortLabel: 'Logistics',
    accent: '#0369A1',
    softBg: '#EEF6FC',
    border: '#B5D6EC',
    text: '#075985',
  },
  hr_admin: {
    key: 'hr_admin',
    label: 'HR/Admin',
    shortLabel: 'HR/Admin',
    accent: '#15803D',
    softBg: '#EEF8F1',
    border: '#B6DFC3',
    text: '#166534',
  },
  // Legacy keys kept so older backups render safely before normalization
  executive: {
    key: 'executive',
    label: 'Managing Director',
    shortLabel: 'Managing Director',
    accent: '#B45309',
    softBg: '#FEF7EC',
    border: '#F3D4A0',
    text: '#92400E',
  },
  marketing: {
    key: 'marketing',
    label: 'Marketing',
    shortLabel: 'Marketing',
    accent: '#7C3AED',
    softBg: '#F4F0FE',
    border: '#D5C5FA',
    text: '#5B21B6',
  },
  sales: {
    key: 'sales',
    label: 'Sales',
    shortLabel: 'Sales',
    accent: '#1D4ED8',
    softBg: '#EFF4FE',
    border: '#BFCEF9',
    text: '#1E40AF',
  },
  operations: {
    key: 'operations',
    label: 'Operations & Technical',
    shortLabel: 'Operations & Technical',
    accent: '#0369A1',
    softBg: '#EEF6FC',
    border: '#B5D6EC',
    text: '#075985',
  },
  supply: {
    key: 'supply',
    label: 'Supply Chain',
    shortLabel: 'Supply Chain',
    accent: '#C2410C',
    softBg: '#FEF3EE',
    border: '#F4C9B6',
    text: '#9A3412',
  },
  admin: {
    key: 'admin',
    label: 'HR/Admin',
    shortLabel: 'HR/Admin',
    accent: '#15803D',
    softBg: '#EEF8F1',
    border: '#B6DFC3',
    text: '#166534',
  },
};

export const DEPARTMENT_ORDER: DepartmentKey[] = [
  'managing_director',
  'assistant_md',
  'finance_admin',
  'sales_marketing',
  'sales',
  'marketing',
  'ops_technical',
  'bizdev',
  'supply_chain',
  'procurement',
  'warehouse',
  'logistics',
  'hr_admin',
];

export function normalizeDepartment(key?: string): DepartmentKey {
  switch (key) {
    case 'managing_director':
    case 'executive':
      return 'managing_director';
    case 'assistant_md':
      return 'assistant_md';
    case 'finance_admin':
      return 'finance_admin';
    case 'sales_marketing':
      return 'sales_marketing';
    case 'sales':
      return 'sales';
    case 'marketing':
      return 'marketing';
    case 'ops_technical':
    case 'operations':
      return 'ops_technical';
    case 'bizdev':
      return 'bizdev';
    case 'supply_chain':
    case 'supply':
      return 'supply_chain';
    case 'procurement':
      return 'procurement';
    case 'warehouse':
      return 'warehouse';
    case 'logistics':
      return 'logistics';
    case 'hr_admin':
    case 'admin':
      return 'hr_admin';
    default:
      return 'ops_technical';
  }
}

export const CARD_LEVEL_ORDER: CardLevelKey[] = [
  'board_of_directors',
  'managing_director',
  'directors',
  'head_of_department',
  'managers',
  'supervisors',
  'officers',
  'staff',
];

export const CARD_LEVEL_META: Record<CardLevelKey, { key: CardLevelKey; label: string }> = {
  board_of_directors: { key: 'board_of_directors', label: 'Board of Directors' },
  managing_director: { key: 'managing_director', label: 'Managing Director' },
  directors: { key: 'directors', label: 'Directors' },
  head_of_department: { key: 'head_of_department', label: 'Head of Department' },
  managers: { key: 'managers', label: 'Managers' },
  supervisors: { key: 'supervisors', label: 'Supervisors' },
  officers: { key: 'officers', label: 'Officers' },
  staff: { key: 'staff', label: 'Staff' },
};

export function resolveCardLevel(node: Pick<OrgNode, 'cardLevel' | 'tier' | 'title'>): CardLevelKey {
  if (node.cardLevel && node.cardLevel in CARD_LEVEL_META) {
    return node.cardLevel;
  }
  const t = (node.title || '').toLowerCase();
  if (t.includes('board')) return 'board_of_directors';
  if (t.includes('managing director') && !t.includes('assistant') && !t.includes('assistance')) {
    return 'managing_director';
  }
  if (node.tier === 'executive' || t.includes('director')) return 'directors';
  if (node.tier === 'division' || t.includes('head of')) return 'head_of_department';
  if (t.includes('manager')) return 'managers';
  if (t.includes('supervisor')) return 'supervisors';
  if (t.includes('officer') || t.includes('executive')) return 'officers';
  return 'staff';
}

export function cardLevelToTier(level: CardLevelKey, currentTier: NodeTier): NodeTier {
  if (currentTier === 'division') return 'division';
  if (level === 'board_of_directors' || level === 'managing_director' || level === 'directors') {
    return 'executive';
  }
  return 'role';
}

export const DEFAULT_ORG_STATE: OrgChartState = {
  settings: {
    orgName: 'YChem & Besteam Organization',
    subtitle: 'Organizational Structure & Reporting Directory',
    showCrossLinks: true,
    showDuties: true,
    showPhotos: true,
    showBrandLabels: true,
    updatedAt: new Date('2026-12-24').toISOString(),
  },
  nodes: [
    // Executive Leadership
    {
      id: 'md',
      parentId: null,
      title: 'Managing Director',
      name: 'Ms. Sam Soriya',
      department: 'executive',
      brand: 'shared',
      tier: 'executive',
      duties: [],
      photoShape: 'circle',
      childLayout: 'row',
      order: 0,
    },
    {
      id: 'amd',
      parentId: 'md',
      title: 'Assistant Managing Director',
      name: 'Ms. Kim Bunsreyneang',
      department: 'executive',
      brand: 'shared',
      tier: 'executive',
      isAssistant: true,
      note: 'Executive assistant & cross-department lead',
      duties: [],
      photoShape: 'circle',
      order: 0,
    },

    // 1. Marketing Department
    {
      id: 'div-marketing',
      parentId: 'md',
      title: 'Marketing Department',
      name: '',
      department: 'marketing',
      brand: 'shared',
      tier: 'division',
      duties: [],
      childLayout: 'row',
      order: 1,
    },
    {
      id: 'mkt-head',
      parentId: 'div-marketing',
      title: 'Head of Marketing',
      name: 'Ms. Sam Soriya',
      department: 'marketing',
      brand: 'shared',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      order: 0,
    },
    {
      id: 'mkt-exec',
      parentId: 'mkt-head',
      title: 'Marketing Executive',
      name: 'Open Position',
      department: 'marketing',
      brand: 'shared',
      tier: 'role',
      isVacant: true,
      duties: [],
      photoShape: 'circle',
      order: 0,
    },
    {
      id: 'mkt-eng',
      parentId: 'mkt-exec',
      title: 'Marketing Engineer',
      name: 'Ms. Rorn Sotheara',
      department: 'marketing',
      brand: 'shared',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      childLayout: 'stack',
      order: 0,
    },
    {
      id: 'mkt-online',
      parentId: 'mkt-eng',
      title: 'Online Marketing',
      name: 'Ms. Sam Kosal',
      department: 'marketing',
      brand: 'shared',
      tier: 'role',
      duties: ['LinkedIn (Personal & Page)', 'FB Page Support'],
      photoShape: 'circle',
      order: 0,
    },
    {
      id: 'mkt-content',
      parentId: 'mkt-eng',
      title: 'Content Creator',
      name: 'Ms. Rathana',
      department: 'marketing',
      brand: 'shared',
      tier: 'role',
      duties: ['Create daily new content', 'TikTok', 'Reviews Products'],
      photoShape: 'circle',
      order: 1,
    },
    {
      id: 'mkt-design',
      parentId: 'mkt-eng',
      title: 'Design',
      name: 'Mr. Sok Vitou',
      department: 'marketing',
      brand: 'shared',
      tier: 'role',
      duties: ['Design Posters', 'Edit Videos', 'YouTube'],
      photoShape: 'circle',
      order: 2,
    },

    // 2. Sales Department
    {
      id: 'div-sales',
      parentId: 'md',
      title: 'Sales Department',
      name: '',
      department: 'sales',
      brand: 'shared',
      tier: 'division',
      duties: [],
      childLayout: 'row',
      order: 2,
    },
    {
      id: 'sale-head',
      parentId: 'div-sales',
      title: 'Head of Sales',
      name: 'Ms. Sam Soriya',
      department: 'sales',
      brand: 'shared',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      order: 0,
    },
    {
      id: 'sale-mgr',
      parentId: 'sale-head',
      title: 'Sale Manager',
      name: 'Ms. Kim Bunsreyneang',
      department: 'sales',
      brand: 'shared',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      childLayout: 'row',
      order: 0,
    },
    {
      id: 'sale-sup-besteam',
      parentId: 'sale-mgr',
      title: 'Sale Supervisor',
      name: 'Ms. Thou Chanrat',
      department: 'sales',
      brand: 'besteam',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      order: 0,
    },
    {
      id: 'sale-exec-besteam',
      parentId: 'sale-sup-besteam',
      title: 'Sale & Service Executive',
      name: 'Ms. Norn Kimlang',
      department: 'sales',
      brand: 'besteam',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      order: 0,
    },
    {
      id: 'sale-eng-besteam',
      parentId: 'sale-exec-besteam',
      title: 'Sale Engineer',
      name: 'Ms. Dy Sreynet',
      department: 'sales',
      brand: 'besteam',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      order: 0,
    },
    {
      id: 'sale-cashier',
      parentId: 'sale-eng-besteam',
      title: 'Cashier',
      name: 'Ms. Phalla',
      department: 'sales',
      brand: 'besteam',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      order: 0,
    },
    {
      id: 'sale-sup-ychem',
      parentId: 'sale-mgr',
      title: 'Sale & Marketing Supervisor',
      name: 'Ms. Kimsron Sreythida',
      department: 'sales',
      brand: 'ychem',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      order: 1,
    },
    {
      id: 'sale-eng-ychem',
      parentId: 'sale-sup-ychem',
      title: 'Sale/Marketing Engineer',
      name: 'Ms. Rorn Sotheara',
      department: 'sales',
      brand: 'ychem',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      order: 0,
    },
    {
      id: 'sale-service-vacant',
      parentId: 'sale-eng-ychem',
      title: 'Sale/Service Engineer',
      name: 'Open Position',
      department: 'sales',
      brand: 'ychem',
      tier: 'role',
      isVacant: true,
      duties: [],
      photoShape: 'circle',
      order: 0,
    },

    // 3. Business Development Officer
    {
      id: 'div-bizdev',
      parentId: 'md',
      title: 'Business Development Officer',
      name: '',
      department: 'bizdev',
      brand: 'shared',
      tier: 'division',
      duties: [],
      childLayout: 'row',
      order: 3,
    },
    {
      id: 'bizdev-mgr',
      parentId: 'div-bizdev',
      title: 'Business Dev. Manager',
      name: 'Mr. Voeunny Chivorn',
      department: 'bizdev',
      brand: 'shared',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      order: 0,
    },

    // 4. Service / Operation / Installation
    {
      id: 'div-ops',
      parentId: 'md',
      title: 'Service / Operation / Installation',
      name: '',
      department: 'operations',
      brand: 'shared',
      tier: 'division',
      duties: [],
      childLayout: 'row',
      order: 4,
    },
    {
      id: 'ops-lead',
      parentId: 'div-ops',
      title: 'Operation',
      name: 'Ms. Kim Bunsreyneang',
      department: 'operations',
      brand: 'shared',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      childLayout: 'grid2',
      order: 0,
    },
    {
      id: 'ops-dy',
      parentId: 'ops-lead',
      title: 'Operation Support',
      name: 'Ms. Dy Sreynet',
      department: 'operations',
      brand: 'besteam',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      order: 0,
    },
    {
      id: 'ops-kang',
      parentId: 'ops-lead',
      title: 'Service / Installation',
      name: 'Mr. Kang Li',
      department: 'operations',
      brand: 'shared',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      order: 1,
    },
    {
      id: 'ops-thet',
      parentId: 'ops-lead',
      title: 'Operation Support',
      name: 'Ms. Thet Chakriya',
      department: 'operations',
      brand: 'ychem',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      order: 2,
    },
    {
      id: 'ops-som',
      parentId: 'ops-lead',
      title: 'Service / Installation',
      name: 'Mr. Som Da',
      department: 'operations',
      brand: 'shared',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      order: 3,
    },
    {
      id: 'ops-toem',
      parentId: 'ops-lead',
      title: 'Service / Installation',
      name: 'Mr. Toem Rong',
      department: 'operations',
      brand: 'shared',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      order: 4,
    },
    {
      id: 'ops-hoern',
      parentId: 'ops-lead',
      title: 'Service / Installation',
      name: 'Mr. Hoern Bunham',
      department: 'operations',
      brand: 'shared',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      order: 5,
    },

    // 5. Purchase / Logistic / Stock
    {
      id: 'div-supply',
      parentId: 'md',
      title: 'Purchase / Logistic / Stock',
      name: '',
      department: 'supply',
      brand: 'shared',
      tier: 'division',
      duties: [],
      childLayout: 'row',
      order: 5,
    },
    {
      id: 'sup-purchase-head',
      parentId: 'div-supply',
      title: 'Head of Purchase/Logistic',
      name: 'Ms. Pouch Sopheap',
      department: 'supply',
      brand: 'shared',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      childLayout: 'stack',
      order: 0,
    },
    {
      id: 'sup-oversea',
      parentId: 'sup-purchase-head',
      title: 'Oversea',
      name: 'Ms. Pouch Sopheap',
      additionalNames: ['Ms. Kim Bunsreyneang'],
      department: 'supply',
      brand: 'shared',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      order: 0,
    },
    {
      id: 'sup-local',
      parentId: 'sup-purchase-head',
      title: 'Local',
      name: 'Ms. Thet Chakriya',
      additionalNames: ['Ms. Kim Bunsreyneang'],
      department: 'supply',
      brand: 'shared',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      order: 1,
    },
    {
      id: 'sup-stock-head',
      parentId: 'div-supply',
      title: 'Head of Stock',
      name: 'Mr. Voeunny Chivorn',
      department: 'supply',
      brand: 'shared',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      childLayout: 'row',
      order: 1,
    },
    {
      id: 'sup-stock-ctrl',
      parentId: 'sup-stock-head',
      title: 'Stock Controller',
      name: 'Ms. Phalla',
      department: 'supply',
      brand: 'shared',
      tier: 'role',
      note: 'Key control role highlighted in original chart',
      duties: [],
      photoShape: 'circle',
      order: 0,
    },

    // 6. Admin / Accountant / HR
    {
      id: 'div-admin',
      parentId: 'md',
      title: 'Admin / Accountant / HR',
      name: '',
      department: 'admin',
      brand: 'shared',
      tier: 'division',
      duties: [],
      childLayout: 'row',
      order: 6,
    },
    {
      id: 'admin-head',
      parentId: 'div-admin',
      title: 'Head of Accountant',
      name: 'Ms. Pouch Sopheap',
      department: 'admin',
      brand: 'shared',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      order: 0,
    },
    {
      id: 'admin-acc',
      parentId: 'admin-head',
      title: 'Accountant / Admin',
      name: 'Ms. Thet Chakriya',
      department: 'admin',
      brand: 'shared',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      order: 0,
    },
    {
      id: 'admin-hk',
      parentId: 'admin-acc',
      title: 'Housekeeper',
      name: 'Ms. Phalla',
      department: 'admin',
      brand: 'shared',
      tier: 'role',
      duties: [],
      photoShape: 'circle',
      order: 0,
    },
  ],
  crossLinks: [
    {
      id: 'link-bizdev-sale',
      fromId: 'bizdev-mgr',
      toId: 'sale-mgr',
      label: 'Business Dev. & Sales Coordination',
      color: '#D97706',
    },
    {
      id: 'link-bizdev-ops',
      fromId: 'bizdev-mgr',
      toId: 'ops-lead',
      label: 'Business Dev. & Operation Coordination',
      color: '#D97706',
    },
  ],
};

export function createNodeId(prefix = 'role'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function getInitials(name: string, title?: string): string {
  const cleaned = (name || '')
    .replace(/^(Mr\.|Ms\.|Mrs\.|Dr\.|Mr\/Ms\.?)\s*/i, '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim();
  if (!cleaned || cleaned.toLowerCase() === 'open position') {
    const t = (title || 'OP').replace(/[^a-zA-Z0-9\s]/g, ' ').trim();
    const tParts = t.split(/\s+/).filter(Boolean);
    return ((tParts[0]?.[0] || '') + (tParts[1]?.[0] || tParts[0]?.[1] || '')).toUpperCase() || 'OP';
  }
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function collectSubtreeIds(rootId: string, list: OrgNode[]): Set<string> {
  const ids = new Set<string>([rootId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const node of list) {
      if (node.parentId && ids.has(node.parentId) && !ids.has(node.id)) {
        ids.add(node.id);
        changed = true;
      }
    }
  }
  return ids;
}

export function separateMarketingAndSalesNodes(
  nodes: OrgNode[],
  crossLinks?: OrgChartState['crossLinks']
): { nodes: OrgNode[]; crossLinks?: OrgChartState['crossLinks'] } {
  const divisions = nodes.filter((n) => n.tier === 'division');
  const mktDiv =
    divisions.find((n) => n.id === 'div-marketing') ||
    divisions.find((n) => /marketing/i.test(n.title));
  const existingSalesDiv =
    divisions.find((n) => n.id === 'div-sales' && n.id !== mktDiv?.id) ||
    divisions.find(
      (n) =>
        n.id !== mktDiv?.id &&
        /\bsales?\b/i.test(n.title) &&
        !/marketing/i.test(n.title)
    );

  let nextNodes = nodes.map((n) => ({ ...n }));
  let nextLinks = crossLinks;
  let salesDivId = existingSalesDiv?.id ?? null;

  if (mktDiv) {
    const mktDivIdx = nextNodes.findIndex((n) => n.id === mktDiv.id);
    if (mktDivIdx !== -1) {
      nextNodes[mktDivIdx] = {
        ...nextNodes[mktDivIdx],
        title: 'Marketing Department',
        department: 'marketing' as DepartmentKey,
        childLayout: 'row' as const,
      };
    }

    if (existingSalesDiv) {
      const salesDivIdx = nextNodes.findIndex((n) => n.id === existingSalesDiv.id);
      if (salesDivIdx !== -1) {
        nextNodes[salesDivIdx] = {
          ...nextNodes[salesDivIdx],
          title: 'Sales Department',
          department: 'sales' as DepartmentKey,
          childLayout: 'row' as const,
        };
      }
    } else {
      const salesBranchRoots = nextNodes
        .filter(
          (n) =>
            n.parentId === mktDiv.id &&
            (n.id === 'sale-head' ||
              (/\bsales?\b/i.test(n.title) && !/marketing/i.test(n.title)))
        )
        .sort((a, b) => a.order - b.order);

      if (salesBranchRoots.length > 0) {
        salesDivId = 'div-sales';
        const salesOrder = mktDiv.order + 1;

        // Avoid colliding with sibling divisions right after Marketing
        const hasCollision = nextNodes.some(
          (n) =>
            n.id !== mktDiv.id &&
            n.parentId === mktDiv.parentId &&
            n.order === salesOrder
        );
        if (hasCollision) {
          nextNodes = nextNodes.map((n) =>
            n.id !== mktDiv.id &&
            n.parentId === mktDiv.parentId &&
            n.order >= salesOrder
              ? { ...n, order: n.order + 1 }
              : n
          );
        }

        const salesRootOrderMap = new Map(
          salesBranchRoots.map((child, idx) => [child.id, idx])
        );
        nextNodes = nextNodes.map((n) =>
          salesRootOrderMap.has(n.id)
            ? { ...n, parentId: 'div-sales', order: salesRootOrderMap.get(n.id)! }
            : n
        );

        const newSalesDiv: OrgNode = {
          id: 'div-sales',
          parentId: mktDiv.parentId,
          title: 'Sales Department',
          name: '',
          department: 'sales',
          brand: 'shared',
          tier: 'division',
          duties: [],
          childLayout: 'row',
          order: salesOrder,
        };

        const insertAt = nextNodes.findIndex((n) => n.id === mktDiv.id);
        if (insertAt !== -1) {
          nextNodes.splice(insertAt + 1, 0, newSalesDiv);
        } else {
          nextNodes.push(newSalesDiv);
        }
      }
    }
  }

  // Restore Head of Marketing white profile card while preserving saved person & photo
  nextNodes = nextNodes.map((n) => {
    if (n.id === 'mkt-head') {
      return {
        ...n,
        tier: 'role' as NodeTier,
        name: n.name?.trim() ? n.name : 'Ms. Sam Soriya',
        photoShape: n.photoShape || 'circle',
      };
    }
    return n;
  });

  // Tag Marketing subtree roles as 'marketing' and Sales subtree roles as 'sales'
  const mktIds = mktDiv ? collectSubtreeIds(mktDiv.id, nextNodes) : new Set<string>();
  const salesIds = salesDivId ? collectSubtreeIds(salesDivId, nextNodes) : new Set<string>();
  nextNodes = nextNodes.map((n) => {
    if (mktIds.has(n.id) && n.department !== 'marketing') {
      return { ...n, department: 'marketing' as DepartmentKey };
    }
    if (salesIds.has(n.id) && n.department !== 'sales') {
      return { ...n, department: 'sales' as DepartmentKey };
    }
    return n;
  });

  // Keep Mr. Voeunny Chivorn (Business Dev.) linked to Ms. Kim Bunsreyneang (Sales Manager, left) and Operation (right)
  if (nextLinks) {
    const bizdevNode =
      nextNodes.find((n) => n.id === 'bizdev-mgr') ||
      nextNodes.find((n) => n.tier !== 'division' && /voeunny|chivorn/i.test(n.name));
    const saleHeadNode =
      nextNodes.find((n) => n.id === 'sale-head') ||
      nextNodes.find(
        (n) => n.tier !== 'division' && /soriya/i.test(n.name) && /sales?/i.test(n.title)
      );
    const saleMgrNode =
      nextNodes.find((n) => n.id === 'sale-mgr') ||
      nextNodes.find(
        (n) =>
          n.tier !== 'division' &&
          /bunsreyneang/i.test(n.name) &&
          /sales?/i.test(n.title)
      );
    const opsNode =
      nextNodes.find((n) => n.id === 'ops-lead') ||
      nextNodes.find(
        (n) =>
          n.tier !== 'division' &&
          /bunsreyneang/i.test(n.name) &&
          /operation/i.test(n.title)
      );

    const cleanedLinks = nextLinks.filter((lk) => {
      if (lk.id === 'link-mkt-ops' || lk.id === 'link-sale-bizdev') return false;
      if (
        bizdevNode &&
        saleHeadNode &&
        ((lk.fromId === bizdevNode.id && lk.toId === saleHeadNode.id) ||
          (lk.fromId === saleHeadNode.id && lk.toId === bizdevNode.id))
      ) {
        return false;
      }
      return true;
    });

    const connects = (a: string, b: string) =>
      cleanedLinks.some(
        (lk) => (lk.fromId === a && lk.toId === b) || (lk.fromId === b && lk.toId === a)
      );

    const updatedLinks = [...cleanedLinks];
    if (bizdevNode && saleMgrNode && !connects(bizdevNode.id, saleMgrNode.id)) {
      updatedLinks.push({
        id: 'link-bizdev-sale',
        fromId: bizdevNode.id,
        toId: saleMgrNode.id,
        label: 'Business Dev. & Sales Coordination',
        color: '#D97706',
      });
    }
    if (bizdevNode && opsNode && !connects(bizdevNode.id, opsNode.id)) {
      updatedLinks.push({
        id: 'link-bizdev-ops',
        fromId: bizdevNode.id,
        toId: opsNode.id,
        label: 'Business Dev. & Operation Coordination',
        color: '#D97706',
      });
    }
    nextLinks = updatedLinks;
  }

  return { nodes: nextNodes, crossLinks: nextLinks };
}

