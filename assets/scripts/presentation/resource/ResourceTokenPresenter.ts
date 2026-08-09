import { Color, Graphics, Node } from 'cc';

import type { VisualCue } from '../../domain/VisualCuePlanner';
import type { VisualEventPoint } from '../../domain/VisualEventTypes';
import { CocosNodePool } from '../CocosNodePool';

export class ResourceTokenPresenter {
  private readonly pool: CocosNodePool<ResourceTokenVisual>;

  public constructor(parent: Node) {
    this.pool = new CocosNodePool(
      () => new ResourceTokenVisual(parent),
      (visual, active) => { visual.node.active = active; },
      (visual) => visual.node.destroy(),
    );
  }

  public render(cues: readonly VisualCue[], now: number, reducedMotion: boolean): void {
    this.pool.sync(cues, (visual, cue) => {
      const progress = clamp01((now - cue.startedAt) / cue.duration);
      visual.configure(cue, progress, reducedMotion);
    });
  }

  public get createdCount(): number {
    return this.pool.createdCount;
  }

  public get activeCount(): number {
    return this.pool.activeCount;
  }

  public destroy(): void {
    this.pool.destroy();
  }
}

class ResourceTokenVisual {
  public readonly node: Node;
  private readonly graphics: Graphics;
  private readonly fill = new Color();
  private readonly stroke = new Color();

  public constructor(parent: Node) {
    this.node = new Node('ResourceTransferToken');
    parent.addChild(this.node);
    this.graphics = this.node.addComponent(Graphics);
  }

  public configure(cue: VisualCue, progress: number, reducedMotion: boolean): void {
    const position = cuePosition(cue, progress, reducedMotion);
    this.node.setPosition(position.x, position.y);
    const arrival = clamp01((progress - 0.82) / 0.18);
    const scale = 1 - arrival * 0.3;
    this.node.setScale(scale, scale, 1);
    this.graphics.clear();

    if (cue.kind === 'build-complete') {
      this.drawCompletion(cue, progress);
      return;
    }

    const alpha = reducedMotion ? Math.round(255 * (1 - progress * 0.45)) : 255;
    const size = 7 + Math.min(5, Math.log2(Math.max(1, cue.amount) + 1));
    if (cue.resourceType === 'soul') this.drawSoul(size, alpha);
    else this.drawMaterial(size, alpha);

    if (progress >= 0.82) {
      const rimAlpha = Math.round(210 * (1 - arrival));
      setColor(this.stroke, cue.resourceType === 'soul' ? 194 : 255, cue.resourceType === 'soul' ? 99 : 207, cue.resourceType === 'soul' ? 255 : 91, rimAlpha);
      this.graphics.strokeColor = this.stroke;
      this.graphics.lineWidth = 3;
      this.graphics.circle(cue.to.x - position.x, cue.to.y - position.y, 16 + arrival * 10);
      this.graphics.stroke();
    }
  }

  private drawMaterial(size: number, alpha: number): void {
    setColor(this.fill, 85, 169, 96, alpha);
    setColor(this.stroke, 28, 76, 47, alpha);
    this.graphics.fillColor = this.fill;
    this.graphics.roundRect(-size, -size * 0.7, size * 2, size * 1.4, 3);
    this.graphics.fill();
    this.graphics.strokeColor = this.stroke;
    this.graphics.lineWidth = 2;
    this.graphics.moveTo(-size * 0.45, -size * 0.7);
    this.graphics.lineTo(-size * 0.2, size * 0.7);
    this.graphics.moveTo(size * 0.25, -size * 0.7);
    this.graphics.lineTo(size * 0.5, size * 0.7);
    this.graphics.stroke();
  }

  private drawSoul(size: number, alpha: number): void {
    setColor(this.fill, 176, 75, 235, alpha);
    setColor(this.stroke, 74, 28, 111, alpha);
    this.graphics.fillColor = this.fill;
    this.graphics.moveTo(0, size * 1.2);
    this.graphics.lineTo(size, 0);
    this.graphics.lineTo(0, -size * 1.2);
    this.graphics.lineTo(-size, 0);
    this.graphics.close();
    this.graphics.fill();
    this.graphics.strokeColor = this.stroke;
    this.graphics.lineWidth = 2;
    this.graphics.moveTo(0, size * 1.2);
    this.graphics.lineTo(size, 0);
    this.graphics.lineTo(0, -size * 1.2);
    this.graphics.lineTo(-size, 0);
    this.graphics.close();
    this.graphics.stroke();
    this.graphics.moveTo(-size * 0.35, -size * 1.1);
    this.graphics.lineTo(-size * 0.8, -size * 1.7);
    this.graphics.lineTo(size * 0.15, -size * 1.25);
    this.graphics.stroke();
  }

  private drawCompletion(cue: VisualCue, progress: number): void {
    this.node.setPosition(cue.to.x, cue.to.y);
    const fade = 1 - progress;
    setColor(this.stroke, 255, 207, 91, Math.round(230 * fade));
    this.graphics.strokeColor = this.stroke;
    this.graphics.lineWidth = 5 * fade + 1;
    this.graphics.circle(0, 0, 24 + progress * 48);
    this.graphics.stroke();
    setColor(this.fill, 255, 232, 143, Math.round(210 * fade));
    this.graphics.fillColor = this.fill;
    for (let ray = 0; ray < 8; ray += 1) {
      const angle = ray * Math.PI / 4;
      const inner = 18 + progress * 20;
      const outer = inner + 9 + progress * 12;
      this.graphics.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
      this.graphics.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
    }
    this.graphics.stroke();
  }
}

export function cuePosition(
  cue: Pick<VisualCue, 'from' | 'to'>,
  progress: number,
  reducedMotion: boolean,
): VisualEventPoint {
  const t = clamp01(progress);
  const lift = reducedMotion ? 0 : Math.sin(Math.PI * t) * 24;
  return {
    x: cue.from.x + (cue.to.x - cue.from.x) * t,
    y: cue.from.y + (cue.to.y - cue.from.y) * t + lift,
  };
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function setColor(color: Color, r: number, g: number, b: number, a: number): void {
  color.r = r;
  color.g = g;
  color.b = b;
  color.a = a;
}
