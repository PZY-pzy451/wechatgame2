import { Color, Graphics } from 'cc';

import { depletionTier } from '../../domain/ResourcePresentationState';
import type { LocalResourceSnapshot } from '../../simulation/LocalMatchSimulation';

const MATERIAL = new Color(91, 169, 91, 255);
const MATERIAL_DARK = new Color(28, 76, 47, 255);
const WOOD = new Color(126, 83, 38, 255);
const SOUL = new Color(176, 75, 235, 255);
const SOUL_DARK = new Color(66, 22, 91, 255);
const GOLD = new Color(255, 207, 91, 255);
const MATERIAL_FAINT = new Color(91, 169, 91, 100);
const SOUL_FAINT = new Color(176, 75, 235, 100);

export class ResourceNodePresenter {
  public draw(graphics: Graphics, resource: LocalResourceSnapshot): void {
    const tier = depletionTier(resource.remaining, resource.maxAmount);
    if (tier === 'empty') {
      this.drawEmpty(graphics, resource);
      return;
    }
    const clusterCount = tier === 'full' ? 3 : tier === 'medium' ? 2 : 1;
    if (resource.type === 'soul') this.drawSoul(graphics, resource, clusterCount);
    else this.drawMaterial(graphics, resource, clusterCount);
  }

  private drawMaterial(
    graphics: Graphics,
    resource: LocalResourceSnapshot,
    clusterCount: number,
  ): void {
    const { x, y } = resource.position;
    graphics.fillColor = WOOD;
    graphics.roundRect(x - 17, y - 8, 34, 11, 4);
    graphics.fill();
    graphics.strokeColor = MATERIAL_DARK;
    graphics.lineWidth = 2;
    graphics.roundRect(x - 17, y - 8, 34, 11, 4);
    graphics.stroke();
    for (let index = 0; index < clusterCount; index += 1) {
      const offsetX = (index - (clusterCount - 1) / 2) * 13;
      const size = 9 + index % 2 * 3;
      graphics.fillColor = MATERIAL;
      graphics.moveTo(x + offsetX, y + size);
      graphics.lineTo(x + offsetX + size, y + 1);
      graphics.lineTo(x + offsetX + size * 0.35, y - size * 0.65);
      graphics.lineTo(x + offsetX - size * 0.7, y - size * 0.45);
      graphics.close();
      graphics.fill();
      graphics.strokeColor = MATERIAL_DARK;
      graphics.lineWidth = 2;
      graphics.moveTo(x + offsetX, y + size);
      graphics.lineTo(x + offsetX + size, y + 1);
      graphics.lineTo(x + offsetX + size * 0.35, y - size * 0.65);
      graphics.lineTo(x + offsetX - size * 0.7, y - size * 0.45);
      graphics.close();
      graphics.stroke();
    }
  }

  private drawSoul(
    graphics: Graphics,
    resource: LocalResourceSnapshot,
    clusterCount: number,
  ): void {
    const { x, y } = resource.position;
    for (let index = 0; index < clusterCount; index += 1) {
      const offsetX = (index - (clusterCount - 1) / 2) * 13;
      const size = 10 + index % 2 * 4;
      graphics.fillColor = SOUL;
      graphics.moveTo(x + offsetX, y + size * 1.3);
      graphics.lineTo(x + offsetX + size * 0.72, y);
      graphics.lineTo(x + offsetX, y - size);
      graphics.lineTo(x + offsetX - size * 0.72, y);
      graphics.close();
      graphics.fill();
      graphics.strokeColor = resource.rare ? GOLD : SOUL_DARK;
      graphics.lineWidth = resource.rare ? 3 : 2;
      graphics.moveTo(x + offsetX, y + size * 1.3);
      graphics.lineTo(x + offsetX + size * 0.72, y);
      graphics.lineTo(x + offsetX, y - size);
      graphics.lineTo(x + offsetX - size * 0.72, y);
      graphics.close();
      graphics.stroke();
      graphics.strokeColor = SOUL;
      graphics.moveTo(x + offsetX - 2, y - size);
      graphics.bezierCurveTo(x + offsetX - 10, y - size - 8, x + offsetX + 8, y - size - 10, x + offsetX + 3, y - size - 17);
      graphics.stroke();
    }
  }

  private drawEmpty(graphics: Graphics, resource: LocalResourceSnapshot): void {
    const { x, y } = resource.position;
    graphics.strokeColor = resource.type === 'soul' ? SOUL_FAINT : MATERIAL_FAINT;
    graphics.lineWidth = 2;
    graphics.ellipse(x, y - 3, 15, 7);
    graphics.stroke();
    const respawnRatio = resource.respawnRemaining <= 0
      ? 1
      : 1 - Math.min(1, resource.respawnRemaining / 12);
    graphics.strokeColor = resource.type === 'soul' ? SOUL : MATERIAL;
    graphics.lineWidth = 3;
    graphics.arc(x, y - 3, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * respawnRatio, false);
    graphics.stroke();
  }
}
