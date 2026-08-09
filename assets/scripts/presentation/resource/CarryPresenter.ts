import { Color, Graphics } from 'cc';

import { carryTier } from '../../domain/ResourcePresentationState';
import type { LocalPlayerSnapshot } from '../../simulation/LocalMatchSimulation';

const BAG = new Color(126, 83, 38, 255);
const BAG_DARK = new Color(48, 33, 25, 255);
const MATERIAL = new Color(91, 169, 91, 255);
const SOUL = new Color(176, 75, 235, 255);

export class CarryPresenter {
  public draw(graphics: Graphics, player: LocalPlayerSnapshot, directionSign: number): void {
    const amount = player.carried.material + player.carried.soul;
    const tier = carryTier(amount, player.carried.capacity);
    if (tier === 'empty') return;

    const scale = player.growth.heroScale;
    const x = player.position.x - directionSign * 20 * scale;
    const y = player.position.y - 5 * scale;
    const width = (tier === 'full' ? 25 : 18) * scale;
    const height = (tier === 'full' ? 28 : 19) * scale;
    graphics.fillColor = BAG_DARK;
    graphics.roundRect(x - width / 2 - 2, y - height / 2 - 2, width + 4, height + 4, 7);
    graphics.fill();
    graphics.fillColor = BAG;
    graphics.roundRect(x - width / 2, y - height / 2, width, height, 6);
    graphics.fill();

    const total = Math.max(0.001, amount);
    const materialRatio = player.carried.material / total;
    if (materialRatio > 0.05) {
      graphics.fillColor = MATERIAL;
      graphics.roundRect(x - width * 0.36, y + height * 0.06, width * 0.45, height * 0.38, 3);
      graphics.fill();
    }
    if (player.carried.soul / total > 0.05) {
      const size = Math.min(width, height) * 0.24;
      graphics.fillColor = SOUL;
      graphics.moveTo(x + width * 0.2, y + size);
      graphics.lineTo(x + width * 0.2 + size, y);
      graphics.lineTo(x + width * 0.2, y - size);
      graphics.lineTo(x + width * 0.2 - size, y);
      graphics.close();
      graphics.fill();
    }
    if (tier === 'full') {
      graphics.strokeColor = BAG_DARK;
      graphics.lineWidth = 3;
      graphics.moveTo(x - width * 0.38, y + height * 0.42);
      graphics.bezierCurveTo(x - width * 0.65, y + height * 0.75, x + width * 0.65, y + height * 0.75, x + width * 0.38, y + height * 0.42);
      graphics.stroke();
    }
  }
}
