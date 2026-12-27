export type DepartmentKey =
  | 'managing_director'
  | 'assistant_md'
  | 'finance_admin'
  | 'sales_marketing'
  | 'ops_technical'
  | 'bizdev'
  | 'supply_chain'
  | 'procurement'
  | 'warehouse'
  | 'logistics'
  | 'hr_admin'
  | 'executive'
  | 'marketing'
  | 'sales'
  | 'operations'
  | 'supply'
  | 'admin';

export type BrandKey = 'shared' | 'ychem' | 'besteam';

export type NodeTier = 'executive' | 'division' | 'role';

export type CardLevelKey =
  | 'board_of_directors'
  | 'managing_director'
  | 'directors'
  | 'head_of_department'
  | 'managers'
  | 'supervisors'
  | 'officers'
  | 'staff';

export type ChildLayout = 'row' | 'stack' | 'grid2';

export type PhotoShape = 'circle' | 'rounded' | 'square';

export type ViewMode = 'chart' | 'directory' | 'drive' | 'reference';

export interface OrgNode {
  id: string;
  parentId: string | null;
  title: string;
  name: string;
  /** Optional secondary names for shared positions (e.g. Oversea / Local teams) */
  additionalNames?: string[];
  department: DepartmentKey;
  brand: BrandKey;
  tier: NodeTier;
  cardLevel?: CardLevelKey;
  /** Renders off the main trunk to the right of its parent (e.g. Assistant Managing Director) */
  isAssistant?: boolean;
  /** Highlights open / hiring positions */
  isVacant?: boolean;
  /** Numbered or bulleted job responsibilities */
  duties: string[];
  /** Optional contact info */
  email?: string;
  phone?: string;
  note?: string;
  /** ID key pointing to IndexedDB image record (or inline dataUrl during JSON export/import) */
  photoId?: string;
  photoShape?: PhotoShape;
  /** Focal point 0..100 for object-position */
  photoFocusX?: number;
  photoFocusY?: number;
  /** Photo zoom scale 1..2 */
  photoZoom?: number;
  /** How direct non-assistant children are arranged */
  childLayout?: ChildLayout;
  /** Whether subtree is collapsed on the interactive canvas */
  collapsed?: boolean;
  /** Sort order among siblings */
  order: number;
}

export interface CrossLink {
  id: string;
  fromId: string;
  toId: string;
  label: string;
  color: string;
}

export interface OrgChartSettings {
  orgName: string;
  subtitle: string;
  logoImageId?: string;
  secondaryLogoImageId?: string;
  showCrossLinks: boolean;
  showDuties: boolean;
  showPhotos: boolean;
  showBrandLabels: boolean;
  updatedAt: string;
}

export interface OrgChartState {
  settings: OrgChartSettings;
  nodes: OrgNode[];
  crossLinks: CrossLink[];
}

export interface DepartmentMeta {
  key: DepartmentKey;
  label: string;
  shortLabel: string;
  accent: string;
  softBg: string;
  border: string;
  text: string;
}

export interface OrgExportBundle {
  version: number;
  exportedAt: string;
  state: OrgChartState;
  images: Record<string, string>;
}
