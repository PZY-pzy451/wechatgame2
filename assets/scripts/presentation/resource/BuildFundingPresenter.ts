import { Color, Graphics } from 'cc';

import type { ConstructionVisualStage } from '../../domain/BuildFeedbackPlanner';
import type { LocalBuildingSnapshot } from '../../simulation/LocalMatchSimulation';

const MATERIAL = new Color(91, 169, 91, 255);
const MATERIAL_DARK = new Color(28, 76, 47, 255);
const SOUL = new Color(176, 75, 235, 255);
const SOUL_DARK = new Color(66, 22, 91, 255);
const EMPTY = new Color(19, 29, 33, 220);
const SCAFFOLD = new Color(226, 180, 91, 220);
const SCAFFOLD_DARK = new Color(89, 62, 31, 235);

export class BuildFundingPresenter {
  public draw(
    graphics: Graphics,
    building: LocalBuildingSnapshot,
    stage: ConstructionVisualStage = 'foundation',
  ): void {
    if (building.phase === 'funding' || building.phase === 'upgrading') {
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
    if (stage === 'scaffold' || stage === 'structure') {
      this.drawConstructionStage(graphics, building, stage);
    }
  }

  private drawConstructionStage(
    graphics: Graphics,
    building: LocalBuildingSnapshot,
    stage: 'scaffold' | 'structure',
  ): void {
    const { x, y } = building.position;
    const height = stage === 'structure' ? 54 : 34;
    graphics.strokeColor = SCAFFOLD_DARK;
    graphics.lineWidth = 7;
    graphics.moveTo(x - 28, y - 20);
    graphics.lineTo(x - 25, y + height);
    graphics.moveTo(x + 28, y - 20);
    graphics.lineTo(x + 25, y + height);
    graphics.stroke();

    graphics.strokeColor = SCAFFOLD;
    graphics.lineWidth = 4;
    graphics.moveTo(x - 28, y - 2);
    graphics.lineTo(x + 28, y + 18);
    graphics.moveTo(x + 28, y - 2);
    graphics.lineTo(x - 28, y + 18);
    graphics.moveTo(x - 28, y + 20);
    graphics.lineTo(x + 28, y + 20);
    if (stage === 'structure') {
      graphics.moveTo(x - 25, y + 39);
      graphics.lineTo(x + 25, y + 39);
      graphics.moveTo(x, y + 39);
      graphics.lineTo(x, y + 66);
    }
    graphics.stroke();

    if (stage === 'structure') {
      graphics.fillColor = SCAFFOLD;
      graphics.moveTo(x + 1, y + 64);
      graphics.lineTo(x + 18, y + 58);
      graphics.lineTo(x + 1, y + 51);
      graphics.close();
      graphics.fill();
    }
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
