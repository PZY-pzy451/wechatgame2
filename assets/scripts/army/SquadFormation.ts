export interface FormationAnchor {
  readonly x: number;
  readonly y: number;
}

export interface FormationWorldPoint {
  readonly x: number;
  readonly y: number;
}

export const MAX_SQUAD_VISUAL_MEMBERS = 20;
export const READABLE_SQUAD_HORIZONTAL_SPACING = 32;
export const READABLE_SQUAD_DEPTH_SPACING = 26;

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

export function createReadableFormationAnchors(
  requestedCount: number,
): FormationAnchor[] {
  if (!Number.isFinite(requestedCount) || requestedCount < 0) {
    throw new RangeError(`requestedCount must be finite and non-negative; received ${requestedCount}`);
  }

  const count = Math.min(MAX_SQUAD_VISUAL_MEMBERS, Math.floor(requestedCount));
  const anchors: FormationAnchor[] = [];
  let row = 1;
  while (anchors.length < count) {
    const rowCapacity = row + 1;
    const rowCount = Math.min(rowCapacity, count - anchors.length);
    const rowWidth = (rowCount - 1) * READABLE_SQUAD_HORIZONTAL_SPACING;
    for (let column = 0; column < rowCount; column += 1) {
      anchors.push({
        x: column * READABLE_SQUAD_HORIZONTAL_SPACING - rowWidth / 2,
        y: -row * READABLE_SQUAD_DEPTH_SPACING,
      });
    }
    row += 1;
  }
  return anchors;
}

export function positionFormationOutsideHome(
  leader: FormationWorldPoint,
  home: FormationWorldPoint,
  anchors: readonly FormationAnchor[],
  minimumHomeClearance: number,
): FormationWorldPoint[] {
  if (!Number.isFinite(minimumHomeClearance) || minimumHomeClearance <= 0) {
    throw new RangeError(`minimumHomeClearance must be finite and positive; received ${minimumHomeClearance}`);
  }
  const positions = anchors.map((anchor) => ({
    x: leader.x + anchor.x,
    y: leader.y + anchor.y,
  }));
  if (positions.length === 0) return positions;

  const leaderDx = leader.x - home.x;
  const leaderDy = leader.y - home.y;
  const leaderDistance = Math.hypot(leaderDx, leaderDy);
  const homeDistance = Math.max(1, Math.hypot(home.x, home.y));
  const outwardX = leaderDistance > 0.001 ? leaderDx / leaderDistance : -home.x / homeDistance;
  const outwardY = leaderDistance > 0.001 ? leaderDy / leaderDistance : -home.y / homeDistance;
  let requiredShift = 0;
  for (const position of positions) {
    const relativeX = position.x - home.x;
    const relativeY = position.y - home.y;
    const distanceSquared = relativeX * relativeX + relativeY * relativeY;
    if (distanceSquared >= minimumHomeClearance * minimumHomeClearance) continue;
    const projection = relativeX * outwardX + relativeY * outwardY;
    const discriminant = Math.max(
      0,
      projection * projection + minimumHomeClearance * minimumHomeClearance - distanceSquared,
    );
    requiredShift = Math.max(requiredShift, -projection + Math.sqrt(discriminant));
  }
  if (requiredShift <= 0) return positions;
  return positions.map((position) => ({
    x: position.x + outwardX * requiredShift,
    y: position.y + outwardY * requiredShift,
  }));
}

export function positionActorOutsideHome(
  actor: FormationWorldPoint,
  home: FormationWorldPoint,
  minimumHomeClearance: number,
): FormationWorldPoint {
  if (!Number.isFinite(minimumHomeClearance) || minimumHomeClearance <= 0) {
    throw new RangeError(`minimumHomeClearance must be finite and positive; received ${minimumHomeClearance}`);
  }
  const dx = actor.x - home.x;
  const dy = actor.y - home.y;
  const distance = Math.hypot(dx, dy);
  if (distance >= minimumHomeClearance) return { x: actor.x, y: actor.y };
  const homeDistance = Math.hypot(home.x, home.y);
  const outwardX = distance > 0.001 ? dx / distance : homeDistance > 0.001 ? -home.x / homeDistance : 1;
  const outwardY = distance > 0.001 ? dy / distance : homeDistance > 0.001 ? -home.y / homeDistance : 0;
  return {
    x: home.x + outwardX * minimumHomeClearance,
    y: home.y + outwardY * minimumHomeClearance,
  };
}
