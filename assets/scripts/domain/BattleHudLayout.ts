export interface HudRect {
  readonly centerX: number;
  readonly centerY: number;
  readonly width: number;
  readonly height: number;
}

export const BATTLE_HUD_LAYOUT = {
  designWidth: 1280,
  designHeight: 720,
  safeMargin: 36,
  minimumGap: 12,
  settings: { centerX: 558, centerY: 296, width: 78, height: 48 },
  context: { centerX: 0, centerY: -302, width: 460, height: 38 },
  retreat: { centerX: 294, centerY: -266, width: 88, height: 88 },
  skill: { centerX: 394, centerY: -266, width: 88, height: 88 },
  minimap: { centerX: 525, centerY: -266, width: 150, height: 104 },
} as const;

function edges(rect: HudRect): {
  readonly left: number;
  readonly right: number;
  readonly bottom: number;
  readonly top: number;
} {
  return {
    left: rect.centerX - rect.width / 2,
    right: rect.centerX + rect.width / 2,
    bottom: rect.centerY - rect.height / 2,
    top: rect.centerY + rect.height / 2,
  };
}

export function hudRectsOverlap(left: HudRect, right: HudRect, gap = 0): boolean {
  const leftEdges = edges(left);
  const rightEdges = edges(right);
  const requiredGap = Math.max(0, gap);
  return !(
    leftEdges.right + requiredGap <= rightEdges.left
    || rightEdges.right + requiredGap <= leftEdges.left
    || leftEdges.top + requiredGap <= rightEdges.bottom
    || rightEdges.top + requiredGap <= leftEdges.bottom
  );
}

export function hudRectInsideSafeArea(rect: HudRect): boolean {
  const rectEdges = edges(rect);
  const halfWidth = BATTLE_HUD_LAYOUT.designWidth / 2;
  const halfHeight = BATTLE_HUD_LAYOUT.designHeight / 2;
  const margin = BATTLE_HUD_LAYOUT.safeMargin;
  return (
    rectEdges.left >= -halfWidth + margin
    && rectEdges.right <= halfWidth - margin
    && rectEdges.bottom >= -halfHeight + margin
    && rectEdges.top <= halfHeight - margin
  );
}
