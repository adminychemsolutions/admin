import type { CrossLink, OrgChartSettings, OrgNode } from '../types/org';

export interface LayoutNode {
  node: OrgNode;
  x: number;
  y: number;
  width: number;
  height: number;
  hiddenDescendantCount: number;
  totalChildCount: number;
}

export interface OrthogonalEdge {
  id: string;
  fromId: string;
  toId: string;
  d: string;
  kind: 'report' | 'assistant' | 'stack' | 'grid';
}

export interface RoutedCrossLink {
  link: CrossLink;
  d: string;
  labelX: number;
  labelY: number;
}

export interface ChartLayout {
  nodes: LayoutNode[];
  edges: OrthogonalEdge[];
  crossLinks: RoutedCrossLink[];
  width: number;
  height: number;
  headerHeight: number;
}

const GAP_X = 40;
const GAP_Y = 74;
const ASSISTANT_GAP_X = 80;
const STACK_INDENT = 26;
const STACK_GAP_Y = 30;
const GRID_GAP_X = 34;
const GRID_GAP_Y = 30;
const CANVAS_PAD_X = 360;
const CANVAS_PAD_BOTTOM = 136;
const HEADER_TOP_WIDE = 340;
const HEADER_TOP_WIDE_LOGO = 340;
const HEADER_TOP_NARROW = 720;
const HEADER_HEIGHT = HEADER_TOP_WIDE;
export const BADGE_GAP_Y = 12;
export const BADGE_HEIGHT = 48;

export function getCardBoxHeight(node: OrgNode, totalHeight: number): number {
  if (node.tier === 'division') return totalHeight;
  return Math.max(96, totalHeight - BADGE_GAP_Y - BADGE_HEIGHT);
}

export function estimateNodeSize(
  node: OrgNode,
  settings: OrgChartSettings
): { width: number; height: number } {
  if (node.tier === 'division') {
    const titleLen = node.title.length;
    const width = 430;
    const height = titleLen > 24 ? 98 : 76;
    return { width, height };
  }

  const isExec = node.tier === 'executive';
  const width = isExec ? (node.isAssistant ? 490 : 520) : 450;
  const hasPhoto = settings.showPhotos;
  const extraNames = node.additionalNames?.filter(Boolean).length || 0;
  const duties = settings.showDuties ? node.duties.filter((d) => d.trim().length > 0) : [];
  const hasBrand = settings.showBrandLabels && node.brand !== 'shared';

  // White card box height (photo + bold name + structured info lines)
  let boxHeight = hasPhoto ? (isExec ? 148 : 136) : isExec ? 110 : 100;
  if (hasBrand) boxHeight += 28;
  if (extraNames > 0) boxHeight += extraNames * 28 + 8;
  if (isExec && node.note) boxHeight += 28;
  if (duties.length > 0) boxHeight += 22 + duties.length * 30;

  // Include space for the signature green role capsule directly below the card
  const titleWrapExtra = node.title.length > 26 ? 26 : 0;
  return { width, height: boxHeight + BADGE_GAP_Y + BADGE_HEIGHT + titleWrapExtra };
}

function buildChildrenMap(nodes: OrgNode[]): Map<string, OrgNode[]> {
  const map = new Map<string, OrgNode[]>();
  for (const n of nodes) {
    const key = n.parentId ?? '__ROOT__';
    const arr = map.get(key) || [];
    arr.push(n);
    map.set(key, arr);
  }
  for (const arr of map.values()) {
    arr.sort((a, b) => a.order - b.order);
  }
  return map;
}

function countAllDescendants(id: string, childrenMap: Map<string, OrgNode[]>): number {
  const children = childrenMap.get(id) || [];
  let total = children.length;
  for (const c of children) {
    total += countAllDescendants(c.id, childrenMap);
  }
  return total;
}

interface SubtreeBox {
  node: OrgNode;
  w: number;
  h: number;
  /** Offset of node card's left edge inside subtree bounding box */
  cardX: number;
  /** Offset of node card's top edge inside subtree bounding box */
  cardY: number;
  /** Total subtree bounding width */
  subtreeW: number;
  /** Total subtree bounding height */
  subtreeH: number;
  /** Vertical trunk X coordinate relative to subtree left */
  trunkX: number;
  assistantBoxes: SubtreeBox[];
  childBoxes: SubtreeBox[];
  layoutMode: 'row' | 'stack' | 'grid2';
  hiddenDescendantCount: number;
  totalChildCount: number;
}

export function computeChartLayout(
  nodes: OrgNode[],
  crossLinks: CrossLink[],
  settings: OrgChartSettings
): ChartLayout {
  if (nodes.length === 0) {
    return {
      nodes: [],
      edges: [],
      crossLinks: [],
      width: 960,
      height: 520,
      headerHeight: HEADER_HEIGHT,
    };
  }

  const nodeMap = new Map<string, OrgNode>(nodes.map((n) => [n.id, n]));
  const childrenMap = buildChildrenMap(nodes);

  // Determine roots (nodes whose parentId is null or missing)
  const roots = nodes
    .filter((n) => !n.parentId || !nodeMap.has(n.parentId))
    .sort((a, b) => a.order - b.order);

  function measure(node: OrgNode): SubtreeBox {
    const { width: w, height: h } = estimateNodeSize(node, settings);
    const allChildren = childrenMap.get(node.id) || [];
    const totalChildCount = allChildren.length;

    if (node.collapsed) {
      return {
        node,
        w,
        h,
        cardX: 0,
        cardY: 0,
        subtreeW: w,
        subtreeH: h,
        trunkX: w / 2,
        assistantBoxes: [],
        childBoxes: [],
        layoutMode: node.childLayout || 'row',
        hiddenDescendantCount: countAllDescendants(node.id, childrenMap),
        totalChildCount,
      };
    }

    const assistants = allChildren.filter((c) => c.isAssistant);
    const regularChildren = allChildren.filter((c) => !c.isAssistant);

    const assistantBoxes = assistants.map((a) => measure(a));
    const childBoxes = regularChildren.map((c) => measure(c));

    // Determine effective child layout mode
    const requestedMode = node.childLayout || 'row';
    const layoutMode =
      childBoxes.length >= 2 && (requestedMode === 'stack' || requestedMode === 'grid2')
        ? requestedMode
        : 'row';

    // Measure assistant area (sits to the right of main trunk below the parent card)
    let assistantAreaH = 0;
    let assistantMaxW = 0;
    if (assistantBoxes.length > 0) {
      for (let i = 0; i < assistantBoxes.length; i++) {
        assistantAreaH += assistantBoxes[i].subtreeH + (i > 0 ? STACK_GAP_Y : 0);
        assistantMaxW = Math.max(assistantMaxW, assistantBoxes[i].subtreeW);
      }
    }

    const topBlockH = h + (assistantBoxes.length > 0 ? 22 + assistantAreaH : 0);

    if (childBoxes.length === 0) {
      const rightExtent =
        assistantBoxes.length > 0 ? Math.max(w, w / 2 + ASSISTANT_GAP_X + assistantMaxW) : w;
      return {
        node,
        w,
        h,
        cardX: 0,
        cardY: 0,
        subtreeW: rightExtent,
        subtreeH: topBlockH,
        trunkX: w / 2,
        assistantBoxes,
        childBoxes: [],
        layoutMode,
        hiddenDescendantCount: 0,
        totalChildCount,
      };
    }

    const topGapY = assistantBoxes.length > 0 ? 58 : GAP_Y;

    if (layoutMode === 'stack') {
      // Stacked vertically aligned flush under parent column with a neat left spine
      const maxChildW = Math.max(...childBoxes.map((c) => c.subtreeW));
      const childrenBlockH =
        childBoxes.reduce((acc, c) => acc + c.subtreeH, 0) +
        STACK_GAP_Y * (childBoxes.length - 1);

      const leftHalf = Math.max(w / 2, maxChildW / 2 + STACK_INDENT + 4);
      const rightHalfBase = Math.max(w / 2, maxChildW / 2);
      const rightHalf =
        assistantBoxes.length > 0
          ? Math.max(rightHalfBase, ASSISTANT_GAP_X + assistantMaxW)
          : rightHalfBase;

      return {
        node,
        w,
        h,
        cardX: leftHalf - w / 2,
        cardY: 0,
        subtreeW: leftHalf + rightHalf,
        subtreeH: topBlockH + topGapY + childrenBlockH,
        trunkX: leftHalf,
        assistantBoxes,
        childBoxes,
        layoutMode,
        hiddenDescendantCount: 0,
        totalChildCount,
      };
    }

    if (layoutMode === 'grid2') {
      // Arranged in two balanced columns with a center vertical spine
      const leftCol: SubtreeBox[] = [];
      const rightCol: SubtreeBox[] = [];
      childBoxes.forEach((c, idx) => {
        if (idx % 2 === 0) leftCol.push(c);
        else rightCol.push(c);
      });

      const leftColW = Math.max(...leftCol.map((c) => c.subtreeW));
      const rightColW = rightCol.length > 0 ? Math.max(...rightCol.map((c) => c.subtreeW)) : 0;
      const leftColH =
        leftCol.reduce((acc, c) => acc + c.subtreeH, 0) +
        GRID_GAP_Y * Math.max(0, leftCol.length - 1);
      const rightColH =
        rightCol.reduce((acc, c) => acc + c.subtreeH, 0) +
        GRID_GAP_Y * Math.max(0, rightCol.length - 1);

      const spineHalf = GRID_GAP_X + 10;
      const leftHalf = Math.max(w / 2, leftColW + spineHalf);
      const rightHalfBase = Math.max(w / 2, rightColW + spineHalf);
      const rightHalf =
        assistantBoxes.length > 0
          ? Math.max(rightHalfBase, ASSISTANT_GAP_X + assistantMaxW)
          : rightHalfBase;

      return {
        node,
        w,
        h,
        cardX: leftHalf - w / 2,
        cardY: 0,
        subtreeW: leftHalf + rightHalf,
        subtreeH: topBlockH + topGapY + Math.max(leftColH, rightColH),
        trunkX: leftHalf,
        assistantBoxes,
        childBoxes,
        layoutMode,
        hiddenDescendantCount: 0,
        totalChildCount,
      };
    }

    // Standard horizontal row layout
    const childrenRowW =
      childBoxes.reduce((acc, c) => acc + c.subtreeW, 0) + GAP_X * (childBoxes.length - 1);
    const maxChildH = Math.max(...childBoxes.map((c) => c.subtreeH));

    // Align parent trunk above center of children's trunks span
    const firstTrunk = childBoxes[0].trunkX;
    const lastChild = childBoxes[childBoxes.length - 1];
    const lastTrunk = childrenRowW - lastChild.subtreeW + lastChild.trunkX;
    const idealTrunk = (firstTrunk + lastTrunk) / 2;

    const leftHalf = Math.max(w / 2, idealTrunk);
    const rightFromChildren = childrenRowW - idealTrunk;
    const rightFromAssistant =
      assistantBoxes.length > 0 ? ASSISTANT_GAP_X + assistantMaxW : 0;
    const rightHalf = Math.max(w / 2, rightFromChildren, rightFromAssistant);

    return {
      node,
      w,
      h,
      cardX: leftHalf - w / 2,
      cardY: 0,
      subtreeW: leftHalf + rightHalf,
      subtreeH: topBlockH + topGapY + maxChildH,
      trunkX: leftHalf,
      assistantBoxes,
      childBoxes,
      layoutMode,
      hiddenDescendantCount: 0,
      totalChildCount,
    };
  }

  const rootBoxes = roots.map((r) => measure(r));
  const totalRootsW =
    rootBoxes.reduce((acc, b) => acc + b.subtreeW, 0) +
    GAP_X * Math.max(0, rootBoxes.length - 1) * 1.6;
  const maxRootH = Math.max(...rootBoxes.map((b) => b.subtreeH));

  const layoutNodes: LayoutNode[] = [];
  const edges: OrthogonalEdge[] = [];
  const layoutById = new Map<string, LayoutNode>();

  function place(box: SubtreeBox, originX: number, originY: number) {
    const nodeX = originX + box.cardX;
    const nodeY = originY + box.cardY;
    const ln: LayoutNode = {
      node: box.node,
      x: nodeX,
      y: nodeY,
      width: box.w,
      height: box.h,
      hiddenDescendantCount: box.hiddenDescendantCount,
      totalChildCount: box.totalChildCount,
    };
    layoutNodes.push(ln);
    layoutById.set(box.node.id, ln);

    const parentCenterX = nodeX + box.w / 2;
    const parentBottomY = nodeY + box.h;

    // Place assistants branching right off the vertical trunk below parent
    let cursorAssistantY = parentBottomY + 22;
    let lowestAssistantBottom = parentBottomY;
    for (const aBox of box.assistantBoxes) {
      const ax = parentCenterX + ASSISTANT_GAP_X;
      place(aBox, ax, cursorAssistantY);
      const aNode = layoutById.get(aBox.node.id)!;
      const attachY = aNode.y + aNode.height / 2;
      edges.push({
        id: `e-asst-${box.node.id}-${aBox.node.id}`,
        fromId: box.node.id,
        toId: aBox.node.id,
        d: `M ${parentCenterX} ${parentBottomY} L ${parentCenterX} ${attachY} L ${aNode.x} ${attachY}`,
        kind: 'assistant',
      });
      cursorAssistantY += aBox.subtreeH + STACK_GAP_Y;
      lowestAssistantBottom = Math.max(lowestAssistantBottom, cursorAssistantY - STACK_GAP_Y);
    }

    if (box.childBoxes.length === 0) return;

    const topGapY = box.assistantBoxes.length > 0 ? 58 : GAP_Y;
    const childrenTopY =
      (box.assistantBoxes.length > 0 ? lowestAssistantBottom : parentBottomY) + topGapY;

    if (box.layoutMode === 'stack') {
      const maxChildW = Math.max(...box.childBoxes.map((c) => c.subtreeW));
      const cardLeftBase = parentCenterX - maxChildW / 2;
      const spineX = cardLeftBase - STACK_INDENT;
      const busY = childrenTopY - Math.round(topGapY * 0.45);
      let cy = childrenTopY;
      let lastAttachY = busY;

      const placedCenters: number[] = [];
      for (const cBox of box.childBoxes) {
        const cx = cardLeftBase + (maxChildW - cBox.subtreeW) / 2;
        place(cBox, cx, cy);
        const cNode = layoutById.get(cBox.node.id)!;
        const attachY = cNode.y + Math.min(cNode.height / 2, 56);
        placedCenters.push(attachY);
        lastAttachY = Math.max(lastAttachY, attachY);
        cy += cBox.subtreeH + STACK_GAP_Y;
      }

      edges.push({
        id: `e-stack-trunk-${box.node.id}`,
        fromId: box.node.id,
        toId: box.childBoxes[0].node.id,
        d: `M ${parentCenterX} ${parentBottomY} L ${parentCenterX} ${busY} L ${spineX} ${busY} L ${spineX} ${lastAttachY}`,
        kind: 'stack',
      });

      box.childBoxes.forEach((cBox, idx) => {
        const cNode = layoutById.get(cBox.node.id)!;
        edges.push({
          id: `e-stack-${box.node.id}-${cBox.node.id}`,
          fromId: box.node.id,
          toId: cBox.node.id,
          d: `M ${spineX} ${placedCenters[idx]} L ${cNode.x} ${placedCenters[idx]}`,
          kind: 'stack',
        });
      });
      return;
    }

    if (box.layoutMode === 'grid2') {
      const spineX = parentCenterX;
      const leftCol: SubtreeBox[] = [];
      const rightCol: SubtreeBox[] = [];
      box.childBoxes.forEach((c, idx) => {
        if (idx % 2 === 0) leftCol.push(c);
        else rightCol.push(c);
      });

      const spineHalf = GRID_GAP_X + 10;
      let lowestAttachY = parentBottomY;

      let leftY = childrenTopY;
      for (const cBox of leftCol) {
        const cx = spineX - spineHalf - cBox.subtreeW;
        place(cBox, cx, leftY);
        const cNode = layoutById.get(cBox.node.id)!;
        const attachY = cNode.y + cNode.height / 2;
        lowestAttachY = Math.max(lowestAttachY, attachY);
        edges.push({
          id: `e-grid-l-${box.node.id}-${cBox.node.id}`,
          fromId: box.node.id,
          toId: cBox.node.id,
          d: `M ${spineX} ${attachY} L ${cNode.x + cNode.width} ${attachY}`,
          kind: 'grid',
        });
        leftY += cBox.subtreeH + GRID_GAP_Y;
      }

      let rightY = childrenTopY;
      for (const cBox of rightCol) {
        const cx = spineX + spineHalf;
        place(cBox, cx, rightY);
        const cNode = layoutById.get(cBox.node.id)!;
        const attachY = cNode.y + cNode.height / 2;
        lowestAttachY = Math.max(lowestAttachY, attachY);
        edges.push({
          id: `e-grid-r-${box.node.id}-${cBox.node.id}`,
          fromId: box.node.id,
          toId: cBox.node.id,
          d: `M ${spineX} ${attachY} L ${cNode.x} ${attachY}`,
          kind: 'grid',
        });
        rightY += cBox.subtreeH + GRID_GAP_Y;
      }

      edges.push({
        id: `e-grid-spine-${box.node.id}`,
        fromId: box.node.id,
        toId: box.childBoxes[0].node.id,
        d: `M ${spineX} ${parentBottomY} L ${spineX} ${lowestAttachY}`,
        kind: 'grid',
      });
      return;
    }

    // Standard horizontal row layout
    const childrenRowW =
      box.childBoxes.reduce((acc, c) => acc + c.subtreeW, 0) +
      GAP_X * (box.childBoxes.length - 1);
    const firstTrunk = box.childBoxes[0].trunkX;
    const lastChild = box.childBoxes[box.childBoxes.length - 1];
    const lastTrunk = childrenRowW - lastChild.subtreeW + lastChild.trunkX;
    const idealTrunk = (firstTrunk + lastTrunk) / 2;
    let cx = parentCenterX - idealTrunk;

    const busY = childrenTopY - Math.round(topGapY * 0.52);

    const childCenterXs: number[] = [];
    for (const cBox of box.childBoxes) {
      place(cBox, cx, childrenTopY);
      const cNode = layoutById.get(cBox.node.id)!;
      childCenterXs.push(cNode.x + cNode.width / 2);
      cx += cBox.subtreeW + GAP_X;
    }

    if (box.childBoxes.length === 1) {
      const cNode = layoutById.get(box.childBoxes[0].node.id)!;
      edges.push({
        id: `e-rep-${box.node.id}-${cNode.node.id}`,
        fromId: box.node.id,
        toId: cNode.node.id,
        d: `M ${parentCenterX} ${parentBottomY} L ${cNode.x + cNode.width / 2} ${cNode.y}`,
        kind: 'report',
      });
    } else {
      const minX = Math.min(...childCenterXs, parentCenterX);
      const maxX = Math.max(...childCenterXs, parentCenterX);
      edges.push({
        id: `e-bus-stem-${box.node.id}`,
        fromId: box.node.id,
        toId: box.childBoxes[0].node.id,
        d: `M ${parentCenterX} ${parentBottomY} L ${parentCenterX} ${busY}`,
        kind: 'report',
      });
      edges.push({
        id: `e-bus-bar-${box.node.id}`,
        fromId: box.node.id,
        toId: box.childBoxes[0].node.id,
        d: `M ${minX} ${busY} L ${maxX} ${busY}`,
        kind: 'report',
      });
      box.childBoxes.forEach((cBox, idx) => {
        const cNode = layoutById.get(cBox.node.id)!;
        edges.push({
          id: `e-drop-${box.node.id}-${cBox.node.id}`,
          fromId: box.node.id,
          toId: cBox.node.id,
          d: `M ${childCenterXs[idx]} ${busY} L ${childCenterXs[idx]} ${cNode.y}`,
          kind: 'report',
        });
      });
    }
  }

  const minCanvasW = 1040;
  const width = Math.max(minCanvasW, Math.ceil(totalRootsW + CANVAS_PAD_X * 2));
  const rxStart = Math.round((width - totalRootsW) / 2);

  // Check if the centered root card(s) clear the top-left & top-right enlarged logo areas
  let leftMostRootCard = Infinity;
  let rightMostRootCard = 0;
  let cursorX = rxStart;
  for (const rBox of rootBoxes) {
    leftMostRootCard = Math.min(leftMostRootCard, cursorX + rBox.cardX);
    rightMostRootCard = Math.max(rightMostRootCard, cursorX + rBox.cardX + rBox.w);
    cursorX += rBox.subtreeW + GAP_X * 1.6;
  }
  const hasLeftLogo = Boolean(settings.logoImageId);
  const hasRightLogo = Boolean(settings.secondaryLogoImageId);
  const clearsLeft = !hasLeftLogo || leftMostRootCard >= 1020;
  const clearsRight = !hasRightLogo || rightMostRootCard <= width - 1020;
  const wideTopY = hasLeftLogo || hasRightLogo ? HEADER_TOP_WIDE_LOGO : HEADER_TOP_WIDE;
  const rootTopY = clearsLeft && clearsRight ? wideTopY : HEADER_TOP_NARROW;

  let rx = rxStart;
  for (const rBox of rootBoxes) {
    place(rBox, rx, rootTopY);
    rx += rBox.subtreeW + GAP_X * 1.6;
  }

  // Compute routed cross-functional dashed links cleanly above/between nodes
  const routedCrossLinks: RoutedCrossLink[] = [];
  if (settings.showCrossLinks) {
    crossLinks.forEach((link, idx) => {
      const from = layoutById.get(link.fromId);
      const to = layoutById.get(link.toId);
      if (!from || !to) return;

      const left = from.x <= to.x ? from : to;
      const right = from.x <= to.x ? to : from;

      const startX = left.x + left.width;
      const startY = left.y + left.height * 0.5 + ((idx % 2) * 8 - 4);
      const endX = right.x;
      const endY = right.y + right.height * 0.5;

      // Route horizontally with a clean stepped elbow if heights differ
      // Lift horizontal segment slightly into the nearest open corridor
      const laneOffset = idx * 14;
      const elbowY = Math.min(startY, endY) - 18 - laneOffset;

      const d =
        Math.abs(startY - endY) < 12
          ? `M ${startX} ${startY} L ${endX} ${endY}`
          : `M ${startX} ${startY} L ${startX + 18} ${startY} L ${startX + 18} ${elbowY} L ${endX - 18} ${elbowY} L ${endX - 18} ${endY} L ${endX} ${endY}`;

      routedCrossLinks.push({
        link,
        d,
        labelX: (startX + endX) / 2,
        labelY: Math.abs(startY - endY) < 12 ? startY - 8 : elbowY - 6,
      });
    });
  }

  const height = Math.max(560, Math.ceil(rootTopY + maxRootH + CANVAS_PAD_BOTTOM));

  return {
    nodes: layoutNodes,
    edges,
    crossLinks: routedCrossLinks,
    width,
    height,
    headerHeight: rootTopY,
  };
}
