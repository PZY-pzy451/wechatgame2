export interface FormationAnchor {
  readonly x: number;
  readonly y: number;
}

export const MAX_SQUAD_VISUAL_MEMBERS = 20;

export function createFormationAnchors(
  requestedCount: number,
  spacing = 28,
): FormationAnchor[] {
  if (!Number.isFinite(requestedCount) || requestedCount < 0) {
    throw new RangeError(`requestedCount must be finite and non-negative; received ${requestedCount}`);
  }
  if (!Number.isFinite(spacing) || spacing <= 0) {
    throw new RangeError(`spacing must be finite and positive; received ${spacing}`);
  }

  const count = Math.min(MAX_SQUAD_VISUAL_MEMBERS, Math.floor(requestedCount));
  const anchors: FormationAnchor[] = [];
  let row = 1;

  while (anchors.length < count) {
    const rowCapacity = row + 1;
    const rowCount = Math.min(rowCapacity, count - anchors.length);
    const rowWidth = (rowCount - 1) * spacing;

    for (let column = 0; column < rowCount; column += 1) {
      anchors.push({
        x: column * spacing - rowWidth / 2,
        y: -row * spacing,
      });
    }
    row += 1;
  }

  return anchors;
}
