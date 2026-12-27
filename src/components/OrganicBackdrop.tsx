import React from 'react';

export const THEME_GREEN = '#1B652E';
export const THEME_GREEN_DARK = '#144D23';
export const THEME_GREEN_SOFT = '#E9F2EB';
export const THEME_OLIVE = '#5C6B3B';
export const THEME_SAGE = '#8EB191';
export const THEME_SAGE_LIGHT = '#C5DBB5';
export const THEME_INK = '#1E293B';

/**
 * Shared vector path geometry (1200 x 800 normalized space) matching the
 * organic botanical shapes in the reference style.
 */
export const ORGANIC_PATHS = {
  // Large deep forest green wave anchoring left & bottom-left (kept clear of top-left masthead)
  leftMainBlob:
    'M 0 310 C 44 320, 84 344, 104 388 C 126 436, 114 476, 90 516 C 64 558, 58 594, 76 642 C 98 696, 144 732, 184 770 C 202 786, 214 794, 224 800 L 0 800 Z',
  // Olive leaf lobe peeking from mid-left
  leftOliveLeaf:
    'M 0 432 C 26 426, 62 444, 78 486 C 92 522, 86 566, 62 608 C 44 640, 22 656, 0 662 Z',
  // Soft sage pebble (mid-left)
  leftSagePebble:
    'M 94 494 C 110 476, 134 480, 144 502 C 154 524, 148 548, 126 558 C 106 568, 86 556, 82 536 C 78 518, 82 506, 94 494 Z',
  leftSageOutline:
    'M 98 482 C 118 466, 144 474, 152 496 C 160 518, 150 546, 128 558 C 108 570, 82 558, 78 534 C 74 514, 82 496, 98 482 Z',
  // Large deep forest green wave anchoring right & bottom-right
  rightMainBlob:
    'M 1200 320 C 1168 332, 1142 368, 1138 416 C 1132 478, 1152 518, 1126 568 C 1100 618, 1062 642, 1054 700 C 1046 752, 1058 780, 1066 800 L 1200 800 Z',
  // Light sage organic splash (mid-upper right)
  rightLightSplash:
    'M 1114 256 C 1136 244, 1164 254, 1172 282 C 1180 310, 1164 342, 1174 374 C 1182 400, 1174 426, 1150 434 C 1126 442, 1102 426, 1094 402 C 1086 376, 1112 358, 1104 330 C 1096 300, 1086 272, 1114 256 Z',
  rightLightOutline:
    'M 1108 262 C 1130 248, 1160 258, 1168 286 C 1176 314, 1158 346, 1170 378 C 1178 402, 1168 430, 1144 438 C 1120 444, 1098 428, 1092 404 C 1086 378, 1108 356, 1100 328 C 1094 302, 1084 278, 1108 262 Z',
  // Small lower-right pebble
  rightSagePebble:
    'M 1092 618 C 1106 604, 1128 608, 1136 626 C 1144 644, 1134 666, 1114 670 C 1094 674, 1078 660, 1078 644 C 1078 630, 1082 626, 1092 618 Z',
  rightSageOutline:
    'M 1088 612 C 1104 596, 1128 600, 1138 620 C 1148 640, 1138 666, 1114 672 C 1092 678, 1074 662, 1072 644 C 1070 628, 1076 622, 1088 612 Z',
  // Three wavy dark charcoal squiggles (right side)
  squiggles: [
    'M 1070 494 C 1080 484, 1088 502, 1098 494 C 1108 486, 1116 504, 1126 496',
    'M 1066 512 C 1076 502, 1084 520, 1094 512 C 1104 504, 1112 522, 1122 514',
    'M 1062 530 C 1072 520, 1080 538, 1090 530 C 1100 522, 1108 540, 1118 532',
  ],
};

interface OrganicBackdropProps {
  width: number;
  height: number;
}

/**
 * Crisp inline SVG decorative backdrop rendered behind the org chart nodes.
 * Preserves aspect cleanly along left/right edges regardless of chart width.
 */
export const OrganicBackdrop: React.FC<OrganicBackdropProps> = ({ width, height }) => {
  // Scale vertical side decorations smoothly while keeping them cleanly inside the outer margins
  const decorScale = Math.max(1.2, Math.min(1.65, height / 950));
  const stripePatternId = 'organic-sage-stripes';

  return (
    <svg
      width={width}
      height={height}
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
      aria-hidden="true"
    >
      <defs>
        <pattern
          id={stripePatternId}
          width="10"
          height="10"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(42)"
        >
          <rect width="10" height="10" fill="transparent" />
          <line x1="0" y1="0" x2="0" y2="10" stroke="#7BA081" strokeWidth="4.2" />
        </pattern>
      </defs>

      {/* Left-edge organic cluster pinned to left & bottom */}
      <g transform={`translate(0, ${height - 800 * decorScale}) scale(${decorScale})`}>
        <path d={ORGANIC_PATHS.leftOliveLeaf} fill={THEME_OLIVE} opacity={0.92} />
        <path d={ORGANIC_PATHS.leftMainBlob} fill={THEME_GREEN} />
        <circle cx={142} cy={418} r={42} fill={`url(#${stripePatternId})`} opacity={0.95} />
        <path d={ORGANIC_PATHS.leftSagePebble} fill={THEME_SAGE} opacity={0.85} />
        <path
          d={ORGANIC_PATHS.leftSageOutline}
          fill="none"
          stroke={THEME_INK}
          strokeWidth={1.3}
          opacity={0.78}
        />
      </g>

      {/* Right-edge organic cluster pinned to right & bottom */}
      <g
        transform={`translate(${width - 1200 * decorScale}, ${
          height - 800 * decorScale
        }) scale(${decorScale})`}
      >
        <path d={ORGANIC_PATHS.rightLightSplash} fill={THEME_SAGE_LIGHT} opacity={0.85} />
        <path
          d={ORGANIC_PATHS.rightLightOutline}
          fill="none"
          stroke={THEME_INK}
          strokeWidth={1.3}
          opacity={0.72}
        />
        <path d={ORGANIC_PATHS.rightMainBlob} fill={THEME_GREEN} />
        {ORGANIC_PATHS.squiggles.map((d, i) => (
          <path
            key={i}
            d={d}
            fill="none"
            stroke={THEME_INK}
            strokeWidth={3.6}
            strokeLinecap="round"
            opacity={0.88}
          />
        ))}
        <path d={ORGANIC_PATHS.rightSagePebble} fill={THEME_SAGE} opacity={0.82} />
        <path
          d={ORGANIC_PATHS.rightSageOutline}
          fill="none"
          stroke={THEME_INK}
          strokeWidth={1.3}
          opacity={0.78}
        />
      </g>
    </svg>
  );
};

/**
 * Draws the exact same organic botanical vector backdrop onto a Canvas 2D context
 * for pixel-matched 2x PNG exports.
 */
export function drawOrganicBackdropOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  const decorScale = Math.max(1.2, Math.min(1.65, height / 950));

  // Pure clean white background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Left cluster
  ctx.save();
  ctx.translate(0, height - 800 * decorScale);
  ctx.scale(decorScale, decorScale);

  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = THEME_OLIVE;
  ctx.fill(new Path2D(ORGANIC_PATHS.leftOliveLeaf));
  ctx.restore();

  ctx.fillStyle = THEME_GREEN;
  ctx.fill(new Path2D(ORGANIC_PATHS.leftMainBlob));

  // Striped sage circle
  ctx.save();
  ctx.beginPath();
  ctx.arc(142, 418, 42, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = '#7BA081';
  ctx.lineWidth = 4.2;
  ctx.translate(142, 418);
  ctx.rotate((42 * Math.PI) / 180);
  for (let x = -60; x <= 60; x += 10) {
    ctx.beginPath();
    ctx.moveTo(x, -60);
    ctx.lineTo(x, 60);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = THEME_SAGE;
  ctx.fill(new Path2D(ORGANIC_PATHS.leftSagePebble));
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.78;
  ctx.strokeStyle = THEME_INK;
  ctx.lineWidth = 1.3;
  ctx.stroke(new Path2D(ORGANIC_PATHS.leftSageOutline));
  ctx.restore();

  ctx.restore();

  // Right cluster
  ctx.save();
  ctx.translate(width - 1200 * decorScale, height - 800 * decorScale);
  ctx.scale(decorScale, decorScale);

  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = THEME_SAGE_LIGHT;
  ctx.fill(new Path2D(ORGANIC_PATHS.rightLightSplash));
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.72;
  ctx.strokeStyle = THEME_INK;
  ctx.lineWidth = 1.3;
  ctx.stroke(new Path2D(ORGANIC_PATHS.rightLightOutline));
  ctx.restore();

  ctx.fillStyle = THEME_GREEN;
  ctx.fill(new Path2D(ORGANIC_PATHS.rightMainBlob));

  ctx.save();
  ctx.globalAlpha = 0.88;
  ctx.strokeStyle = THEME_INK;
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  for (const d of ORGANIC_PATHS.squiggles) {
    ctx.stroke(new Path2D(d));
  }
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.82;
  ctx.fillStyle = THEME_SAGE;
  ctx.fill(new Path2D(ORGANIC_PATHS.rightSagePebble));
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.78;
  ctx.strokeStyle = THEME_INK;
  ctx.lineWidth = 1.3;
  ctx.stroke(new Path2D(ORGANIC_PATHS.rightSageOutline));
  ctx.restore();

  ctx.restore();
}
