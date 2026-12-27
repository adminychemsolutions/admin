import { DEPARTMENT_META, getInitials } from '../data/defaultOrg';
import { drawOrganicBackdropOnCanvas, THEME_GREEN } from '../components/OrganicBackdrop';
import type { OrgChartState } from '../types/org';
import { loadHtmlImage } from './imageStore';
import {
  BADGE_GAP_Y,
  BADGE_HEIGHT,
  computeChartLayout,
  getCardBoxHeight,
} from './layout';

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = (text || '').split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) break;
    }
  }
  lines.push(current);
  if (lines.length > maxLines) return lines.slice(0, maxLines);
  return lines;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  focusX = 50,
  focusY = 50,
  zoom = 1
) {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = w / Math.max(1, h);

  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) * (focusX / 100);
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) * (focusY / 100);
  }

  if (zoom > 1) {
    const newSw = sw / zoom;
    const newSh = sh / zoom;
    sx += (sw - newSw) * (focusX / 100);
    sy += (sh - newSh) * (focusY / 100);
    sw = newSw;
    sh = newSh;
  }

  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

/**
 * Renders the full organization chart onto a crisp 2x Canvas and downloads it as PNG.
 * Uses pure hex colors so exports are 100% immune to Tailwind v4 oklch() incompatibilities.
 */
export async function renderChartPngBlob(
  state: OrgChartState,
  images: Record<string, string>
): Promise<Blob> {
  const layout = computeChartLayout(state.nodes, state.crossLinks, state.settings);
  const maxCanvasSide = 8192;
  const scale = Math.min(2, maxCanvasSide / Math.max(layout.width, layout.height));

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(layout.width * scale);
  canvas.height = Math.round(layout.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas rendering is not supported in this browser.');

  ctx.scale(scale, scale);

  // Draw crisp white background + organic green decorative shapes
  drawOrganicBackdropOnCanvas(ctx, layout.width, layout.height);

  // Enlarged primary logo (YChem) pinned to top-left corner
  const logoBoxW = 920;
  const logoBoxH = 560;
  const logoSrc = state.settings.logoImageId ? images[state.settings.logoImageId] : undefined;
  const logoImg = logoSrc ? await loadHtmlImage(logoSrc) : null;

  if (logoImg) {
    const ratio = Math.min(logoBoxW / logoImg.naturalWidth, logoBoxH / logoImg.naturalHeight);
    const lw = logoImg.naturalWidth * ratio;
    const lh = logoImg.naturalHeight * ratio;
    ctx.drawImage(logoImg, 64, 48, lw, lh);
  }

  // Enlarged secondary logo (Besteam) pinned to top-right corner
  const secondaryLogoSrc = state.settings.secondaryLogoImageId
    ? images[state.settings.secondaryLogoImageId]
    : undefined;
  const secondaryLogoImg = secondaryLogoSrc ? await loadHtmlImage(secondaryLogoSrc) : null;

  if (secondaryLogoImg) {
    const ratio = Math.min(
      logoBoxW / secondaryLogoImg.naturalWidth,
      logoBoxH / secondaryLogoImg.naturalHeight
    );
    const lw = secondaryLogoImg.naturalWidth * ratio;
    const lh = secondaryLogoImg.naturalHeight * ratio;
    ctx.drawImage(secondaryLogoImg, layout.width - 64 - lw, 64, lw, lh);
  }

  // Title & subtitle centered directly above the org structure
  const centerX = layout.width / 2;
  let titleCursorY = 56;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  ctx.fillStyle = THEME_GREEN;
  ctx.font = '800 68px "Plus Jakarta Sans", system-ui, sans-serif';
  const titleLines = wrapText(ctx, state.settings.orgName.toUpperCase(), 1800, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, centerX, titleCursorY + idx * 74);
  });
  titleCursorY += titleLines.length * 74 + 12;

  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = THEME_GREEN;
  ctx.font = '600 30px "DM Sans", system-ui, sans-serif';
  ctx.fillText(state.settings.subtitle, centerX, titleCursorY);
  ctx.restore();

  // Summary count pinned to top-right edge
  const totalRoles = state.nodes.filter((n) => n.tier !== 'division').length;
  const openCount = state.nodes.filter((n) => n.isVacant).length;
  const summary = `${totalRoles} positions${openCount > 0 ? `  ·  ${openCount} open` : ''}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#64748B';
  ctx.font = '500 22px "IBM Plex Mono", monospace';
  ctx.fillText(summary, layout.width - 64, 42);

  // Restore default left alignment
  ctx.textAlign = 'left';

  // Load all needed photos concurrently
  const photoMap = new Map<string, HTMLImageElement>();
  const uniqueIds = Array.from(
    new Set(state.nodes.map((n) => n.photoId).filter((id): id is string => Boolean(id && images[id])))
  );
  await Promise.all(
    uniqueIds.map(async (id) => {
      const img = await loadHtmlImage(images[id]);
      if (img) photoMap.set(id, img);
    })
  );

  // Draw solid reporting edges
  ctx.strokeStyle = '#6B7C70';
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash([]);
  for (const edge of layout.edges) {
    ctx.stroke(new Path2D(edge.d));
  }

  // Draw dashed cross-functional coordination links
  for (const rLink of layout.crossLinks) {
    ctx.save();
    ctx.strokeStyle = rLink.link.color || '#D97706';
    ctx.lineWidth = 2.8;
    ctx.setLineDash([10, 8]);
    ctx.stroke(new Path2D(rLink.d));
    ctx.restore();
  }

  // Draw nodes
  for (const ln of layout.nodes) {
    const { node, x, y, width, height } = ln;
    const dept = DEPARTMENT_META[node.department];

    if (node.tier === 'division') {
      ctx.save();
      ctx.shadowColor = 'rgba(27, 101, 46, 0.28)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 6;
      roundRectPath(ctx, x, y, width, height, height / 2);
      ctx.fillStyle = THEME_GREEN;
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lines = wrapText(ctx, node.title, width - 48, 2);
      const startY = y + height / 2 - ((lines.length - 1) * 28) / 2;
      lines.forEach((line, i) => {
        ctx.fillText(line, x + width / 2, startY + i * 28);
      });
      ctx.textAlign = 'left';
      continue;
    }

    const isExec = node.tier === 'executive';
    const boxHeight = getCardBoxHeight(node, height);
    const capsuleColor = node.isVacant ? '#B91C1C' : THEME_GREEN;
    const displayName = node.isVacant ? 'Open Position' : node.name || 'Unassigned';

    // White rounded profile card
    ctx.save();
    ctx.shadowColor = 'rgba(27, 101, 46, 0.14)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    roundRectPath(ctx, x, y, width, boxHeight, 24);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundRectPath(ctx, x, y, width, boxHeight, 24);
    if (node.isVacant) {
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([8, 6]);
    } else {
      ctx.strokeStyle = '#68776B';
      ctx.lineWidth = isExec ? 2.6 : 2;
    }
    ctx.stroke();
    ctx.restore();

    const padX = 20;
    let textX = x + padX;
    let textMaxW = width - padX * 2;
    let topCursorY = y + 18;

    if (state.settings.showPhotos) {
      const size = isExec ? 102 : 92;
      const ax = x + padX;
      const ay = y + 18;
      const photoImg = node.photoId ? photoMap.get(node.photoId) : undefined;

      ctx.save();
      roundRectPath(ctx, ax, ay, size, size, 14);
      ctx.clip();

      if (photoImg) {
        ctx.fillStyle = node.isVacant ? '#FEF2F2' : THEME_GREEN;
        ctx.fillRect(ax, ay, size, size);
        drawCoverImage(
          ctx,
          photoImg,
          ax,
          ay,
          size,
          size,
          node.photoFocusX ?? 50,
          node.photoFocusY ?? 30,
          node.photoZoom ?? 1
        );
      } else {
        ctx.fillStyle = node.isVacant ? '#FEF2F2' : THEME_GREEN;
        ctx.fillRect(ax, ay, size, size);
        ctx.fillStyle = node.isVacant ? '#B91C1C' : '#FFFFFF';
        ctx.font = `700 ${isExec ? 30 : 26}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(getInitials(node.name, node.title), ax + size / 2, ay + size / 2 + 1);
        ctx.textAlign = 'left';
      }
      ctx.restore();

      textX = ax + size + 16;
      textMaxW = width - (size + 16 + padX * 2);
      topCursorY = ay + 4;
    }

    // Person Name (bold forest green)
    ctx.fillStyle = node.isVacant ? '#B91C1C' : THEME_GREEN;
    ctx.font = isExec
      ? '700 26px "Plus Jakarta Sans", system-ui, sans-serif'
      : '700 23px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText(wrapText(ctx, displayName, textMaxW, 1)[0] || '', textX, topCursorY);

    let infoY = topCursorY + (isExec ? 34 : 31);

    // Dept row
    ctx.font = '400 18.5px "DM Sans", system-ui, sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText('Dept:', textX, infoY);
    const deptLabelX = textX + 52;
    ctx.fillStyle = '#334155';
    ctx.font = '500 18.5px "DM Sans", system-ui, sans-serif';
    ctx.fillText(wrapText(ctx, dept.shortLabel, textMaxW - 54, 1)[0] || '', deptLabelX, infoY);
    infoY += 26;

    // Entity / Unit row
    if (state.settings.showBrandLabels && node.brand !== 'shared') {
      ctx.font = '400 18.5px "DM Sans", system-ui, sans-serif';
      ctx.fillStyle = '#94A3B8';
      ctx.fillText('Unit:', textX, infoY);
      ctx.fillStyle = node.brand === 'ychem' ? THEME_GREEN : '#1D4ED8';
      ctx.font = '600 18.5px "DM Sans", system-ui, sans-serif';
      ctx.fillText(node.brand === 'ychem' ? 'YChem' : 'Besteam', textX + 46, infoY);
      infoY += 26;
    }

    const extraNames = node.additionalNames?.filter(Boolean) || [];
    ctx.fillStyle = '#475569';
    ctx.font = '400 18.5px "DM Sans", system-ui, sans-serif';
    for (const extra of extraNames) {
      ctx.fillText(wrapText(ctx, `+ ${extra}`, textMaxW, 1)[0] || '', textX, infoY);
      infoY += 26;
    }

    if (isExec && node.note) {
      ctx.fillStyle = '#64748B';
      ctx.font = '400 17px "DM Sans", system-ui, sans-serif';
      ctx.fillText(wrapText(ctx, node.note, textMaxW, 1)[0] || '', textX, infoY);
      infoY += 24;
    }

    // Duties list below card main row
    const duties = state.settings.showDuties ? node.duties.filter((d) => d.trim().length > 0) : [];
    if (duties.length > 0) {
      let lowerY = Math.max(infoY + 8, state.settings.showPhotos ? y + (isExec ? 132 : 122) : infoY + 8);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(x + padX, lowerY, width - padX * 2, 1.5);
      lowerY += 12;

      ctx.fillStyle = THEME_GREEN;
      ctx.font = '400 19px "DM Sans", system-ui, sans-serif';
      duties.forEach((duty, idx) => {
        ctx.fillText(wrapText(ctx, `${idx + 1}. ${duty}`, width - padX * 2, 1)[0] || '', x + padX, lowerY);
        lowerY += 27;
      });
    }

    // Signature forest green role capsule directly underneath the card
    ctx.font = '700 21px "Plus Jakarta Sans", system-ui, sans-serif';
    const titleLines = wrapText(ctx, node.title, width - 52, 2);
    const maxLineW = Math.max(...titleLines.map((l) => ctx.measureText(l).width), 140);
    const capsuleW = Math.min(width - 14, maxLineW + 56);
    const capsuleH = Math.max(BADGE_HEIGHT, titleLines.length * 25 + 20);
    const capsuleX = x + (width - capsuleW) / 2;
    const capsuleY = y + boxHeight + BADGE_GAP_Y;

    ctx.save();
    ctx.shadowColor = 'rgba(27, 101, 46, 0.28)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;
    roundRectPath(ctx, capsuleX, capsuleY, capsuleW, capsuleH, capsuleH / 2);
    ctx.fillStyle = capsuleColor;
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const capStartY = capsuleY + capsuleH / 2 - ((titleLines.length - 1) * 25) / 2;
    titleLines.forEach((line, i) => {
      ctx.fillText(line, x + width / 2, capStartY + i * 25);
    });
    ctx.textAlign = 'left';
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Failed to generate PNG file.');
  return blob;
}

function makeExportSlug(raw?: string): string {
  return (raw || 'organization-chart')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'organization-chart';
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read rendered chart image.'));
    reader.readAsDataURL(blob);
  });
}

export async function exportChartAsPng(
  state: OrgChartState,
  images: Record<string, string>,
  filename?: string
): Promise<void> {
  const blob = await renderChartPngBlob(state, images);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = makeExportSlug(filename || state.settings.orgName);
  a.href = url;
  a.download = `${slug}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Exports the full organization chart as a single crisp landscape/proportional PDF page.
 */
export async function exportChartAsPdf(
  state: OrgChartState,
  images: Record<string, string>,
  filename?: string
): Promise<void> {
  const layout = computeChartLayout(state.nodes, state.crossLinks, state.settings);
  const blob = await renderChartPngBlob(state, images);
  const dataUrl = await blobToDataUrl(blob);
  const { jsPDF } = await import('jspdf');

  // Size the PDF page proportionally to the chart so nothing is cropped or split
  const marginPt = 20;
  const maxPagePt = 1440;
  const contentScale = Math.min(0.6, (maxPagePt - marginPt * 2) / Math.max(layout.width, layout.height));
  const drawW = layout.width * contentScale;
  const drawH = layout.height * contentScale;
  const pageW = drawW + marginPt * 2;
  const pageH = drawH + marginPt * 2;
  const orientation = pageW >= pageH ? 'landscape' : 'portrait';

  const pdf = new jsPDF({
    orientation,
    unit: 'pt',
    format: [pageW, pageH],
    compress: true,
  });

  pdf.setFillColor(255, 255, 255);
  pdf.rect(0, 0, pageW, pageH, 'F');
  pdf.addImage(dataUrl, 'PNG', marginPt, marginPt, drawW, drawH, undefined, 'FAST');

  const slug = makeExportSlug(filename || state.settings.orgName);
  pdf.save(`${slug}.pdf`);
}

/**
 * Exports the full organization chart onto a centered 16:9 widescreen PowerPoint slide (.pptx).
 */
export async function exportChartAsPptx(
  state: OrgChartState,
  images: Record<string, string>,
  filename?: string
): Promise<void> {
  const layout = computeChartLayout(state.nodes, state.crossLinks, state.settings);
  const blob = await renderChartPngBlob(state, images);
  const dataUrl = await blobToDataUrl(blob);
  const PptxGenJS = (await import('pptxgenjs')).default;

  const pres = new PptxGenJS();
  pres.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
  pres.title = state.settings.orgName || 'Organization Chart';
  pres.subject = state.settings.subtitle || 'Organization Structure';

  const slide = pres.addSlide();
  slide.background = { color: 'FFFFFF' };

  const slideW = 13.333;
  const slideH = 7.5;
  const padX = 0.25;
  const padY = 0.25;
  const boxW = slideW - padX * 2;
  const boxH = slideH - padY * 2;

  const chartRatio = layout.width / Math.max(1, layout.height);
  const boxRatio = boxW / boxH;

  let drawW = boxW;
  let drawH = boxH;
  if (chartRatio > boxRatio) {
    drawH = boxW / chartRatio;
  } else {
    drawW = boxH * chartRatio;
  }

  const x = (slideW - drawW) / 2;
  const y = (slideH - drawH) / 2;

  slide.addImage({
    data: dataUrl,
    x,
    y,
    w: drawW,
    h: drawH,
  });

  const slug = makeExportSlug(filename || state.settings.orgName);
  await pres.writeFile({ fileName: `${slug}.pptx` });
}

export function buildChartBackupBlob(
  state: OrgChartState,
  images: Record<string, string>
): Blob {
  const activeImages: Record<string, string> = {};
  if (state.settings.logoImageId && images[state.settings.logoImageId]?.startsWith('data:')) {
    activeImages[state.settings.logoImageId] = images[state.settings.logoImageId];
  }
  if (
    state.settings.secondaryLogoImageId &&
    images[state.settings.secondaryLogoImageId]?.startsWith('data:')
  ) {
    activeImages[state.settings.secondaryLogoImageId] =
      images[state.settings.secondaryLogoImageId];
  }
  for (const n of state.nodes) {
    if (n.photoId && images[n.photoId]?.startsWith('data:')) {
      activeImages[n.photoId] = images[n.photoId];
    }
  }
  const bundle = {
    version: 1,
    exportedAt: new Date().toISOString(),
    state,
    images: activeImages,
  };
  return new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
}

export function exportChartAsJson(state: OrgChartState, images: Record<string, string>): void {
  const blob = buildChartBackupBlob(state, images);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = (state.settings.orgName || 'organization-chart')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  a.href = url;
  a.download = `${slug}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
