import { Color, Graphics } from 'cc';

import type { LocalBuildingSnapshot } from '../../simulation/LocalMatchSimulation';

const MATERIAL = new Color(91, 169, 91, 255);
const MATERIAL_DARK = new Color(28, 76, 47, 255);
const SOUL = new Color(176, 75, 235, 255);
const SOUL_DARK = new Color(66, 22, 91, 255);
const EMPTY = new Color(19, 29, 33, 220);

export class BuildFundingPresenter {
  public draw(graphics: Graphics, building: LocalBuildingSnapshot): void {
    if (building.phase !== 'funding' && building.phase !== 'upgrading') return;
    const y = building.position.y - 32;
    this.drawMaterialSocket(
      graphics,
      building.position.x - 15,
      y,
      building.materialFundedRatio,
      building.nextRequiredResource === 'material' ? 1.12 : 1,
    );
    this.drawSoulSocket(
      graphics,
      building.position.x + 15,
      y,
      building.soulFundedRatio,
      building.nextRequiredResource === 'soul' ? 1.12 : 1,
    );
  }

  private drawMaterialSocket(
    graphics: Graphics,
    x: number,
    y: number,
    ratio: number,
    scale: number,
  ): void {
    const size = 9 * scale;
    graphics.fillColor = EMPTY;
    notchedSquare(graphics, x, y, size);
    graphics.fill();
    graphics.strokeColor = MATERIAL_DARK;
    graphics.lineWidth = 2;
    notchedSquare(graphics, x, y, size);
    graphics.stroke();
    if (ratio <= 0) return;
    const fillHeight = size * 2 * ratio;
    graphics.fillColor = MATERIAL;
    graphics.rect(x - size + 2, y - size + 2, size * 2 - 4, Math.max(2, fillHeight - 4));
    graphics.fill();
  }

  private drawSoulSocket(
    graphics: Graphics,
    x: number,
    y: number,
    ratio: number,
    scale: number,
  ): void {
    const size = 9 * scale;
    graphics.fillColor = EMPTY;
    diamond(graphics, x, y, size);
    graphics.fill();
    graphics.strokeColor = SOUL_DARK;
    graphics.lineWidth = 2;
    diamond(graphics, x, y, size);
    graphics.stroke();
    if (ratio <= 0) return;
    graphics.fillColor = SOUL;
    diamond(graphics, x, y, Math.max(2, size * ratio));
    graphics.fill();
  }
}

function notchedSquare(graphics: Graphics, x: number, y: number, size: number): void {
  const notch = size * 0.38;
  graphics.moveTo(x - size + notch, y + size);
  graphics.lineTo(x + size, y + size);
  graphics.lineTo(x + size, y - size + notch);
  graphics.lineTo(x + size - notch, y - size);
  graphics.lineTo(x - size, y - size);
  graphics.lineTo(x - size, y + size - notch);
  graphics.close();
}

function diamond(graphics: Graphics, x: number, y: number, size: number): void {
  graphics.moveTo(x, y + size);
  graphics.lineTo(x + size, y);
  graphics.lineTo(x, y - size);
  graphics.lineTo(x - size, y);
  graphics.close();
}
