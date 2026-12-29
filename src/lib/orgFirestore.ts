import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type FieldValue,
} from 'firebase/firestore';
import {
  CARD_LEVEL_META,
  DEFAULT_ORG_STATE,
  normalizeDepartment,
  separateMarketingAndSalesNodes,
} from '../data/defaultOrg';
import type {
  BrandKey,
  CardLevelKey,
  ChildLayout,
  CrossLink,
  NodeTier,
  OrgChartSettings,
  OrgChartState,
  OrgNode,
  PhotoShape,
} from '../types/org';
import { OperationType, db, handleFirestoreError } from './firebase';

const MAX_NODES_QUERY = 250;
const MAX_LINKS_QUERY = 100;
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function clampStr(val: string | undefined, maxLen: number): string {
  return (val ?? '').slice(0, maxLen);
}

function clampNum(val: number | undefined, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function sanitizeImageRef(val: string | undefined): string | undefined {
  if (!val || typeof val !== 'string') return undefined;
  // Never store inline base64 blobs in Firestore documents
  if (val.startsWith('data:')) return undefined;
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > 500) return undefined;
  return trimmed;
}

function sanitizeBrand(val: string | undefined): BrandKey {
  return val === 'ychem' || val === 'besteam' || val === 'shared' ? val : 'shared';
}

function sanitizeTier(val: string | undefined): NodeTier {
  return val === 'executive' || val === 'division' || val === 'role' ? val : 'role';
}

function sanitizeCardLevel(val: string | undefined): CardLevelKey | undefined {
  return val && val in CARD_LEVEL_META ? (val as CardLevelKey) : undefined;
}

function sanitizePhotoShape(val: string | undefined): PhotoShape | undefined {
  return val === 'circle' || val === 'rounded' || val === 'square' ? val : undefined;
}

function sanitizeChildLayout(val: string | undefined): ChildLayout | undefined {
  return val === 'row' || val === 'stack' || val === 'grid2' ? val : undefined;
}

function buildWorkspacePayload(
  ownerId: string,
  settings: OrgChartSettings,
  isCreate: boolean
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    orgName: clampStr(settings.orgName.trim() || 'YChem & Besteam Organization', 120),
    subtitle: clampStr(settings.subtitle, 200),
    showCrossLinks: Boolean(settings.showCrossLinks),
    showDuties: Boolean(settings.showDuties),
    showPhotos: Boolean(settings.showPhotos),
    showBrandLabels: Boolean(settings.showBrandLabels),
    updatedAt: serverTimestamp(),
  };

  if (isCreate) {
    payload.ownerId = ownerId;
  }

  const logo = sanitizeImageRef(settings.logoImageId);
  if (logo) payload.logoImageId = logo;
  else if (!isCreate) payload.logoImageId = deleteField();

  const secLogo = sanitizeImageRef(settings.secondaryLogoImageId);
  if (secLogo) payload.secondaryLogoImageId = secLogo;
  else if (!isCreate) payload.secondaryLogoImageId = deleteField();

  if (isCreate) {
    payload.createdAt = serverTimestamp();
  }
  return payload;
}

function buildNodePayload(
  ownerId: string,
  node: OrgNode,
  isCreate: boolean
): Record<string, unknown> | null {
  if (!SAFE_ID_RE.test(node.id)) return null;
  const parentId = node.parentId && SAFE_ID_RE.test(node.parentId) ? node.parentId : null;
  const duties = (Array.isArray(node.duties) ? node.duties : [])
    .filter((d): d is string => typeof d === 'string')
    .slice(0, 25)
    .map((d) => clampStr(d, 300));

  const payload: Record<string, unknown> = {
    id: node.id,
    ownerId,
    parentId,
    title: clampStr(node.title.trim() || 'Position', 120),
    name: clampStr(node.name, 120),
    department: normalizeDepartment(node.department),
    brand: sanitizeBrand(node.brand),
    tier: sanitizeTier(node.tier),
    duties,
    order: clampNum(node.order, -1000, 10000, 0),
    updatedAt: serverTimestamp(),
  };

  const extraNames = Array.isArray(node.additionalNames)
    ? node.additionalNames
        .filter((n): n is string => typeof n === 'string')
        .slice(0, 10)
        .map((n) => clampStr(n, 300))
    : undefined;
  if (extraNames && extraNames.length > 0) payload.additionalNames = extraNames;
  else if (!isCreate) payload.additionalNames = deleteField();

  const level = sanitizeCardLevel(node.cardLevel);
  if (level) payload.cardLevel = level;
  else if (!isCreate) payload.cardLevel = deleteField();

  if (typeof node.isAssistant === 'boolean') payload.isAssistant = node.isAssistant;
  else if (!isCreate) payload.isAssistant = deleteField();

  if (typeof node.isVacant === 'boolean') payload.isVacant = node.isVacant;
  else if (!isCreate) payload.isVacant = deleteField();

  if (node.email !== undefined) payload.email = clampStr(node.email, 160);
  else if (!isCreate) payload.email = deleteField();

  if (node.phone !== undefined) payload.phone = clampStr(node.phone, 60);
  else if (!isCreate) payload.phone = deleteField();

  if (node.note !== undefined) payload.note = clampStr(node.note, 500);
  else if (!isCreate) payload.note = deleteField();

  const photoRef = sanitizeImageRef(node.photoId);
  if (photoRef) payload.photoId = photoRef;
  else if (!isCreate) payload.photoId = deleteField();

  const shape = sanitizePhotoShape(node.photoShape);
  if (shape) payload.photoShape = shape;
  else if (!isCreate) payload.photoShape = deleteField();

  if (typeof node.photoFocusX === 'number') {
    payload.photoFocusX = clampNum(node.photoFocusX, 0, 100, 50);
  } else if (!isCreate) payload.photoFocusX = deleteField();

  if (typeof node.photoFocusY === 'number') {
    payload.photoFocusY = clampNum(node.photoFocusY, 0, 100, 35);
  } else if (!isCreate) payload.photoFocusY = deleteField();

  if (typeof node.photoZoom === 'number') {
    payload.photoZoom = clampNum(node.photoZoom, 1, 2, 1);
  } else if (!isCreate) payload.photoZoom = deleteField();

  const layout = sanitizeChildLayout(node.childLayout);
  if (layout) payload.childLayout = layout;
  else if (!isCreate) payload.childLayout = deleteField();

  if (typeof node.collapsed === 'boolean') payload.collapsed = node.collapsed;
  else if (!isCreate) payload.collapsed = deleteField();

  if (isCreate) {
    payload.createdAt = serverTimestamp();
  }

  return payload;
}

function buildCrossLinkPayload(
  ownerId: string,
  link: CrossLink,
  isCreate: boolean
): Record<string, unknown> | null {
  if (!SAFE_ID_RE.test(link.id) || !SAFE_ID_RE.test(link.fromId) || !SAFE_ID_RE.test(link.toId)) {
    return null;
  }
  const payload: Record<string, unknown> = {
    id: link.id,
    ownerId,
    fromId: link.fromId,
    toId: link.toId,
    label: clampStr(link.label.trim() || 'Coordination Link', 120),
    color: HEX_COLOR_RE.test(link.color) ? link.color : '#D97706',
    updatedAt: serverTimestamp(),
  };
  if (isCreate) {
    payload.createdAt = serverTimestamp();
  }
  return payload;
}

function nodeFingerprint(node: OrgNode): string {
  return JSON.stringify({
    parentId: node.parentId,
    title: node.title,
    name: node.name,
    additionalNames: node.additionalNames || [],
    department: normalizeDepartment(node.department),
    brand: node.brand,
    tier: node.tier,
    cardLevel: node.cardLevel || null,
    isAssistant: Boolean(node.isAssistant),
    isVacant: Boolean(node.isVacant),
    duties: node.duties || [],
    email: node.email || '',
    phone: node.phone || '',
    note: node.note || '',
    photoId: sanitizeImageRef(node.photoId) || '',
    photoShape: node.photoShape || 'circle',
    photoFocusX: node.photoFocusX ?? 50,
    photoFocusY: node.photoFocusY ?? 35,
    photoZoom: node.photoZoom ?? 1,
    childLayout: node.childLayout || 'row',
    collapsed: Boolean(node.collapsed),
    order: node.order,
  });
}

function linkFingerprint(link: CrossLink): string {
  return JSON.stringify({
    fromId: link.fromId,
    toId: link.toId,
    label: link.label,
    color: HEX_COLOR_RE.test(link.color) ? link.color : '#D97706',
  });
}

function settingsFingerprint(s: OrgChartSettings): string {
  return JSON.stringify({
    orgName: s.orgName,
    subtitle: s.subtitle,
    logoImageId: sanitizeImageRef(s.logoImageId) || '',
    secondaryLogoImageId: sanitizeImageRef(s.secondaryLogoImageId) || '',
    showCrossLinks: Boolean(s.showCrossLinks),
    showDuties: Boolean(s.showDuties),
    showPhotos: Boolean(s.showPhotos),
    showBrandLabels: Boolean(s.showBrandLabels),
  });
}

export interface WorkspaceSnapshot {
  settings: string;
  nodes: Map<string, string>;
  links: Map<string, string>;
}

export function createSnapshotFromState(state: OrgChartState): WorkspaceSnapshot {
  const nodes = new Map<string, string>();
  for (const n of state.nodes) {
    if (SAFE_ID_RE.test(n.id)) nodes.set(n.id, nodeFingerprint(n));
  }
  const links = new Map<string, string>();
  for (const l of state.crossLinks) {
    if (SAFE_ID_RE.test(l.id)) links.set(l.id, linkFingerprint(l));
  }
  return {
    settings: settingsFingerprint(state.settings),
    nodes,
    links,
  };
}

export async function loadWorkspace(
  uid: string
): Promise<{ state: OrgChartState; snapshot: WorkspaceSnapshot } | null> {
  const workspacePath = `workspaces/${uid}`;
  let workspaceDoc;
  try {
    workspaceDoc = await getDoc(doc(db, 'workspaces', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, workspacePath);
  }

  if (!workspaceDoc.exists()) {
    return null;
  }

  const wData = workspaceDoc.data();
  const nodesPath = `${workspacePath}/nodes`;
  const linksPath = `${workspacePath}/crossLinks`;

  let nodesSnap;
  try {
    nodesSnap = await getDocs(
      query(collection(db, 'workspaces', uid, 'nodes'), where('ownerId', '==', uid), limit(MAX_NODES_QUERY))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, nodesPath);
  }

  let linksSnap;
  try {
    linksSnap = await getDocs(
      query(
        collection(db, 'workspaces', uid, 'crossLinks'),
        where('ownerId', '==', uid),
        limit(MAX_LINKS_QUERY)
      )
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, linksPath);
  }

  const updatedAtRaw = wData.updatedAt as { toDate?: () => Date } | undefined;
  const settings: OrgChartSettings = {
    orgName: typeof wData.orgName === 'string' ? wData.orgName : DEFAULT_ORG_STATE.settings.orgName,
    subtitle: typeof wData.subtitle === 'string' ? wData.subtitle : DEFAULT_ORG_STATE.settings.subtitle,
    logoImageId: typeof wData.logoImageId === 'string' ? wData.logoImageId : undefined,
    secondaryLogoImageId:
      typeof wData.secondaryLogoImageId === 'string' ? wData.secondaryLogoImageId : undefined,
    showCrossLinks:
      typeof wData.showCrossLinks === 'boolean'
        ? wData.showCrossLinks
        : DEFAULT_ORG_STATE.settings.showCrossLinks,
    showDuties:
      typeof wData.showDuties === 'boolean' ? wData.showDuties : DEFAULT_ORG_STATE.settings.showDuties,
    showPhotos:
      typeof wData.showPhotos === 'boolean' ? wData.showPhotos : DEFAULT_ORG_STATE.settings.showPhotos,
    showBrandLabels:
      typeof wData.showBrandLabels === 'boolean'
        ? wData.showBrandLabels
        : DEFAULT_ORG_STATE.settings.showBrandLabels,
    updatedAt:
      updatedAtRaw && typeof updatedAtRaw.toDate === 'function'
        ? updatedAtRaw.toDate().toISOString()
        : new Date().toISOString(),
  };

  const nodes: OrgNode[] = nodesSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: typeof data.id === 'string' ? data.id : d.id,
      parentId: typeof data.parentId === 'string' ? data.parentId : null,
      title: typeof data.title === 'string' ? data.title : 'Position',
      name: typeof data.name === 'string' ? data.name : '',
      additionalNames: Array.isArray(data.additionalNames) ? data.additionalNames : undefined,
      department: normalizeDepartment(typeof data.department === 'string' ? data.department : undefined),
      brand: sanitizeBrand(typeof data.brand === 'string' ? data.brand : undefined),
      tier: sanitizeTier(typeof data.tier === 'string' ? data.tier : undefined),
      cardLevel: sanitizeCardLevel(typeof data.cardLevel === 'string' ? data.cardLevel : undefined),
      isAssistant: typeof data.isAssistant === 'boolean' ? data.isAssistant : undefined,
      isVacant: typeof data.isVacant === 'boolean' ? data.isVacant : undefined,
      duties: Array.isArray(data.duties) ? data.duties : [],
      email: typeof data.email === 'string' ? data.email : undefined,
      phone: typeof data.phone === 'string' ? data.phone : undefined,
      note: typeof data.note === 'string' ? data.note : undefined,
      photoId: typeof data.photoId === 'string' ? data.photoId : undefined,
      photoShape: sanitizePhotoShape(typeof data.photoShape === 'string' ? data.photoShape : undefined),
      photoFocusX: typeof data.photoFocusX === 'number' ? data.photoFocusX : undefined,
      photoFocusY: typeof data.photoFocusY === 'number' ? data.photoFocusY : undefined,
      photoZoom: typeof data.photoZoom === 'number' ? data.photoZoom : undefined,
      childLayout: sanitizeChildLayout(
        typeof data.childLayout === 'string' ? data.childLayout : undefined
      ),
      collapsed: typeof data.collapsed === 'boolean' ? data.collapsed : undefined,
      order: typeof data.order === 'number' ? data.order : 0,
    };
  });

  const crossLinks: CrossLink[] = linksSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: typeof data.id === 'string' ? data.id : d.id,
      fromId: typeof data.fromId === 'string' ? data.fromId : '',
      toId: typeof data.toId === 'string' ? data.toId : '',
      label: typeof data.label === 'string' ? data.label : '',
      color: typeof data.color === 'string' ? data.color : '#D97706',
    };
  });

  const rawNodes = nodes.length > 0 ? nodes : DEFAULT_ORG_STATE.nodes;
  const rawState: OrgChartState = {
    settings,
    nodes: rawNodes,
    crossLinks,
  };
  const merged = separateMarketingAndSalesNodes(rawNodes, crossLinks);
  const loadedState: OrgChartState = {
    settings,
    nodes: merged.nodes,
    crossLinks: merged.crossLinks ?? crossLinks,
  };

  return { state: loadedState, snapshot: createSnapshotFromState(rawState) };
}

export async function seedInitialWorkspace(
  uid: string,
  state: OrgChartState
): Promise<WorkspaceSnapshot> {
  const workspacePath = `workspaces/${uid}`;

  // 1. Create or update the workspace root doc first so subcollection paths always have a valid parent
  let wsExists = false;
  try {
    const existingDoc = await getDoc(doc(db, 'workspaces', uid));
    wsExists = existingDoc.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, workspacePath);
  }

  try {
    const wsPayload = buildWorkspacePayload(uid, state.settings, !wsExists) as Record<
      string,
      FieldValue | unknown
    >;
    if (wsExists) {
      await updateDoc(doc(db, 'workspaces', uid), wsPayload);
    } else {
      await setDoc(doc(db, 'workspaces', uid), wsPayload);
    }
  } catch (error) {
    handleFirestoreError(
      error,
      wsExists ? OperationType.UPDATE : OperationType.CREATE,
      workspacePath
    );
  }

  // 2. Check existing node and cross-link IDs so we never call set() with createdAt on existing docs
  const existingNodeIds = new Set<string>();
  const existingLinkIds = new Set<string>();
  if (wsExists) {
    try {
      const nodesSnap = await getDocs(
        query(
          collection(db, 'workspaces', uid, 'nodes'),
          where('ownerId', '==', uid),
          limit(MAX_NODES_QUERY)
        )
      );
      nodesSnap.docs.forEach((d) => existingNodeIds.add(d.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `${workspacePath}/nodes`);
    }

    try {
      const linksSnap = await getDocs(
        query(
          collection(db, 'workspaces', uid, 'crossLinks'),
          where('ownerId', '==', uid),
          limit(MAX_LINKS_QUERY)
        )
      );
      linksSnap.docs.forEach((d) => existingLinkIds.add(d.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `${workspacePath}/crossLinks`);
    }
  }

  // 3. Batch-write nodes
  const validNodeIds = new Set<string>();
  const nodesBatch = writeBatch(db);
  let nodeWrites = 0;
  for (const node of state.nodes) {
    if (!SAFE_ID_RE.test(node.id)) continue;
    validNodeIds.add(node.id);
    const exists = existingNodeIds.has(node.id);
    const payload = buildNodePayload(uid, node, !exists);
    if (!payload) continue;
    if (exists) {
      delete payload.id;
      delete payload.ownerId;
      nodesBatch.update(doc(db, 'workspaces', uid, 'nodes', node.id), payload);
    } else {
      nodesBatch.set(doc(db, 'workspaces', uid, 'nodes', node.id), payload);
    }
    nodeWrites++;
  }

  if (nodeWrites > 0) {
    try {
      await nodesBatch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${workspacePath}/nodes`);
    }
  }

  // 4. Batch-write cross-links
  const linksBatch = writeBatch(db);
  let linkWrites = 0;
  for (const link of state.crossLinks) {
    if (!SAFE_ID_RE.test(link.id)) continue;
    if (!validNodeIds.has(link.fromId) || !validNodeIds.has(link.toId)) continue;
    const exists = existingLinkIds.has(link.id);
    const payload = buildCrossLinkPayload(uid, link, !exists);
    if (!payload) continue;
    if (exists) {
      delete payload.id;
      delete payload.ownerId;
      linksBatch.update(doc(db, 'workspaces', uid, 'crossLinks', link.id), payload);
    } else {
      linksBatch.set(doc(db, 'workspaces', uid, 'crossLinks', link.id), payload);
    }
    linkWrites++;
  }

  if (linkWrites > 0) {
    try {
      await linksBatch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${workspacePath}/crossLinks`);
    }
  }

  return createSnapshotFromState(state);
}

export async function syncWorkspaceDiff(
  uid: string,
  state: OrgChartState,
  prevSnapshot: WorkspaceSnapshot
): Promise<WorkspaceSnapshot> {
  const nextSnapshot = createSnapshotFromState(state);
  const workspacePath = `workspaces/${uid}`;
  const batch = writeBatch(db);
  let writeCount = 0;

  if (nextSnapshot.settings !== prevSnapshot.settings) {
    batch.update(doc(db, 'workspaces', uid), buildWorkspacePayload(uid, state.settings, false));
    writeCount++;
  }

  const validNodeIds = new Set<string>();
  for (const node of state.nodes) {
    if (!SAFE_ID_RE.test(node.id)) continue;
    validNodeIds.add(node.id);
    const nextFp = nextSnapshot.nodes.get(node.id);
    const prevFp = prevSnapshot.nodes.get(node.id);
    if (prevFp === undefined) {
      const payload = buildNodePayload(uid, node, true);
      if (payload) {
        batch.set(doc(db, 'workspaces', uid, 'nodes', node.id), payload);
        writeCount++;
      }
    } else if (nextFp !== prevFp) {
      const payload = buildNodePayload(uid, node, false);
      if (payload) {
        delete payload.id;
        delete payload.ownerId;
        batch.update(doc(db, 'workspaces', uid, 'nodes', node.id), payload);
        writeCount++;
      }
    }
  }

  for (const oldNodeId of prevSnapshot.nodes.keys()) {
    if (!nextSnapshot.nodes.has(oldNodeId)) {
      batch.delete(doc(db, 'workspaces', uid, 'nodes', oldNodeId));
      writeCount++;
    }
  }

  for (const link of state.crossLinks) {
    if (!SAFE_ID_RE.test(link.id)) continue;
    if (!validNodeIds.has(link.fromId) || !validNodeIds.has(link.toId)) continue;
    const nextFp = nextSnapshot.links.get(link.id);
    const prevFp = prevSnapshot.links.get(link.id);
    if (prevFp === undefined) {
      const payload = buildCrossLinkPayload(uid, link, true);
      if (payload) {
        batch.set(doc(db, 'workspaces', uid, 'crossLinks', link.id), payload);
        writeCount++;
      }
    } else if (nextFp !== prevFp) {
      const payload = buildCrossLinkPayload(uid, link, false);
      if (payload) {
        delete payload.id;
        delete payload.ownerId;
        batch.update(doc(db, 'workspaces', uid, 'crossLinks', link.id), payload);
        writeCount++;
      }
    }
  }

  for (const oldLinkId of prevSnapshot.links.keys()) {
    if (!nextSnapshot.links.has(oldLinkId)) {
      batch.delete(doc(db, 'workspaces', uid, 'crossLinks', oldLinkId));
      writeCount++;
    }
  }

  if (writeCount === 0) {
    return prevSnapshot;
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, workspacePath);
  }

  return nextSnapshot;
}
