import { BlockInputEvents, Color, Graphics, Node } from 'cc';

import type { LocalMatchSnapshot } from '../simulation/LocalMatchSimulation';
import {
  planResultPresentation,
  type ResultCauseGlyph,
  type ResultPresentationPlan,
} from '../domain/ResultPresentationPlanner';
import { addText, createButton, createLayer, drawPanel, UI_COLORS } from '../presentation/UiKit';

export class ResultPanel {
  public readonly root: Node;

  public constructor(parent: Node, snapshot: LocalMatchSnapshot, onRestart: () => void) {
    this.root = createLayer(parent, 'ResultPanel');
    this.root.addComponent(BlockInputEvents);
    const background = this.root.addComponent(Graphics);
    background.fillColor = new Color(3, 8, 13, 238);
    background.rect(-640, -360, 1280, 720);
    background.fill();

    const panel = new Node('ResultCard');
    this.root.addChild(panel);
    const blue = snapshot.players.blue;
    const plan = planResultPresentation({
      winnerId: snapshot.winnerId,
      teamId: 'blue',
      baseTier: blue.growth.baseTier,
      heroScale: blue.growth.heroScale,
      armyVisualCount: blue.armyVisualCount,
      totals: snapshot.playtestTelemetry.totals.blue,
      growthDecision: snapshot.playtestTelemetry.growthDecisions.blue,
    });
    const ceremony = drawPanel(
      panel,
      780,
      600,
      new Color(15, 26, 33, 248),
      30,
      outcomeColor(plan),
      5,
    );
    drawResultCeremony(ceremony, plan);

    addText(
      panel,
      'ResultTitle',
      resultTitle(plan),
      0,
      248,
      680,
      54,
      38,
      outcomeColor(plan),
    );
    const winner = snapshot.winnerId === null ? null : snapshot.players[snapshot.winnerId];
    addText(
      panel,
      'Winner',
      winner === null ? '界心封印，胜负未决' : `${winner.displayName} 成为最后一城`,
      0,
      207,
      610,
      30,
      19,
      UI_COLORS.ink,
      1,
    );
    addText(
      panel,
      'GrowthTrail',
      '英雄   →   军团   →   城池',
      0,
      -104,
      520,
      28,
      17,
      UI_COLORS.muted,
      1,
    );
    addText(
      panel,
      'CauseLabels',
      plan.causeGlyphs.map(causeGlyphLabel).join('    ·    '),
      0,
      -171,
      620,
      28,
      17,
      UI_COLORS.ink,
      1,
    );
    addText(
      panel,
      'NextHint',
      plan.outcome === 'victory' ? plan.nextHint : `下一局：${plan.nextHint}`,
      0,
      -211,
      600,
      32,
      20,
      plan.outcome === 'defeat' ? UI_COLORS.orange : UI_COLORS.gold,
      1,
    );
    createButton(panel, 'Restart', '再次守界', 0, -260, 280, 58, onRestart, UI_COLORS.blueDark);
  }

  public destroy(): void {
    this.root.destroy();
  }
}

function drawResultCeremony(g: Graphics, plan: ResultPresentationPlan): void {
  const color = outcomeColor(plan);
  g.fillColor = new Color(color.r, color.g, color.b, plan.outcome === 'victory' ? 34 : 25);
  g.circle(0, 72, 128);
  g.fill();
  g.strokeColor = new Color(color.r, color.g, color.b, 185);
  g.lineWidth = 5;
  g.circle(0, 72, 118);
  g.stroke();
  if (plan.outcome === 'victory') {
    g.lineWidth = 2;
    g.circle(0, 72, 136);
    g.stroke();
  }

  drawArmySilhouettes(g, plan, 0, 22);
  drawCoreEmblem(g, plan, 0, 86);
  drawGrowthBeats(g, plan, -150, -63);
  drawCauseGlyphs(g, plan, 0, -143);
}

function drawArmySilhouettes(
  g: Graphics,
  plan: ResultPresentationPlan,
  x: number,
  y: number,
): void {
  const color = plan.outcome === 'defeat' ? new Color(95, 76, 82, 210) : UI_COLORS.blue;
  const count = plan.armySilhouetteCount;
  for (let index = 0; index < count; index += 1) {
    const spreadX = x + (index - (count - 1) / 2) * 27;
    const rowOffset = index % 2 === 0 ? 0 : -8;
    g.fillColor = color;
    g.circle(spreadX, y + rowOffset + 9, 6);
    g.moveTo(spreadX - 8, y + rowOffset + 2);
    g.lineTo(spreadX, y + rowOffset - 13);
    g.lineTo(spreadX + 8, y + rowOffset + 2);
    g.close();
    g.fill();
  }
}

function drawCoreEmblem(
  g: Graphics,
  plan: ResultPresentationPlan,
  x: number,
  y: number,
): void {
  const color = outcomeColor(plan);
  if (plan.emblem === 'shattered-core') {
    g.fillColor = new Color(color.r, color.g, color.b, 235);
    g.moveTo(x - 8, y + 54);
    g.lineTo(x - 46, y + 4);
    g.lineTo(x - 7, y - 39);
    g.lineTo(x + 3, y + 2);
    g.close();
    g.fill();
    g.moveTo(x + 8, y + 46);
    g.lineTo(x + 47, y + 2);
    g.lineTo(x + 10, y - 44);
    g.lineTo(x + 2, y - 3);
    g.close();
    g.fill();
    g.strokeColor = UI_COLORS.outline;
    g.lineWidth = 6;
    g.moveTo(x - 4, y + 44);
    g.lineTo(x + 5, y + 16);
    g.lineTo(x - 4, y - 5);
    g.lineTo(x + 5, y - 38);
    g.stroke();
    return;
  }

  const width = 72 + plan.coreTier * 18;
  const height = 52 + plan.coreTier * 14;
  g.fillColor = new Color(24, 48, 61, 255);
  g.roundRect(x - width / 2, y - height / 2, width, height, 12);
  g.fill();
  g.strokeColor = color;
  g.lineWidth = 5;
  g.roundRect(x - width / 2, y - height / 2, width, height, 12);
  g.stroke();
  g.fillColor = color;
  const core = 19 + plan.coreTier * 5;
  g.moveTo(x, y + core);
  g.lineTo(x + core, y);
  g.lineTo(x, y - core);
  g.lineTo(x - core, y);
  g.close();
  g.fill();
  for (let index = 0; index < plan.bannerCount; index += 1) {
    const bannerX = x + (index - (plan.bannerCount - 1) / 2) * 33;
    const top = y + height / 2 + 31;
    g.strokeColor = new Color(82, 57, 34, 255);
    g.lineWidth = 4;
    g.moveTo(bannerX, y + height / 2 - 5);
    g.lineTo(bannerX, top);
    g.stroke();
    g.fillColor = UI_COLORS.blue;
    g.moveTo(bannerX, top);
    g.lineTo(bannerX + 22, top - 7);
    g.lineTo(bannerX, top - 15);
    g.close();
    g.fill();
  }
}

function drawGrowthBeats(
  g: Graphics,
  plan: ResultPresentationPlan,
  startX: number,
  y: number,
): void {
  for (let index = 0; index < plan.growthBeats.length; index += 1) {
    const beat = plan.growthBeats[index];
    const x = startX + index * 150;
    g.strokeColor = beat.tier >= 3 ? UI_COLORS.gold : UI_COLORS.blue;
    g.fillColor = new Color(38, 82, 103, 225);
    g.lineWidth = 3 + beat.tier;
    g.circle(x, y, 26 + beat.tier * 3);
    g.fill();
    g.stroke();
    if (beat.kind === 'hero') {
      g.fillColor = UI_COLORS.gold;
      g.circle(x, y + 8, 5 + beat.tier);
      g.roundRect(x - 7 - beat.tier, y - 13, 14 + beat.tier * 2, 17 + beat.tier * 2, 5);
      g.fill();
    } else if (beat.kind === 'army') {
      g.fillColor = UI_COLORS.blue;
      for (const [dx, dy] of [[0, 9], [-10, -7], [10, -7]] as const) {
        g.circle(x + dx, y + dy, 5 + beat.tier * 0.6);
        g.fill();
      }
    } else {
      g.fillColor = UI_COLORS.gold;
      g.rect(x - 13 - beat.tier, y - 13, 26 + beat.tier * 2, 24);
      g.fill();
      g.moveTo(x - 18, y + 10);
      g.lineTo(x, y + 24 + beat.tier * 2);
      g.lineTo(x + 18, y + 10);
      g.close();
      g.fill();
    }
    if (index < plan.growthBeats.length - 1) {
      g.strokeColor = UI_COLORS.gold;
      g.lineWidth = 4;
      g.moveTo(x + 37, y);
      g.lineTo(x + 112, y);
      g.stroke();
      g.fillColor = UI_COLORS.gold;
      g.moveTo(x + 116, y);
      g.lineTo(x + 105, y + 7);
      g.lineTo(x + 105, y - 7);
      g.close();
      g.fill();
    }
  }
}

function drawCauseGlyphs(g: Graphics, plan: ResultPresentationPlan, x: number, y: number): void {
  plan.causeGlyphs.forEach((glyph, index) => {
    const glyphX = x + (index - (plan.causeGlyphs.length - 1) / 2) * 160;
    drawCauseGlyph(g, glyph, glyphX, y);
  });
}

function drawCauseGlyph(g: Graphics, glyph: ResultCauseGlyph, x: number, y: number): void {
  const positive = glyph === 'built-defense' || glyph === 'formed-build' || glyph === 'fed-core';
  g.strokeColor = positive ? UI_COLORS.green : UI_COLORS.orange;
  g.fillColor = positive ? new Color(91, 186, 92, 160) : new Color(225, 74, 55, 165);
  g.lineWidth = 4;
  g.circle(x, y, 21);
  g.stroke();
  if (glyph === 'lost-cargo' || glyph === 'thin-economy' || glyph === 'fed-core') {
    g.rect(x - 11, y - 8, 22, 18);
    g.fill();
    if (glyph === 'lost-cargo') {
      g.moveTo(x - 15, y + 15);
      g.lineTo(x + 15, y - 15);
      g.stroke();
    }
    return;
  }
  if (glyph === 'broken-line' || glyph === 'formed-build') {
    for (const offset of [-9, 9]) {
      g.circle(x + offset, y + 6, 5);
      g.fill();
      g.moveTo(x + offset - 6, y - 1);
      g.lineTo(x + offset, y - 12);
      g.lineTo(x + offset + 6, y - 1);
      g.close();
      g.fill();
    }
    if (glyph === 'broken-line') {
      g.moveTo(x, y + 17);
      g.lineTo(x - 4, y + 4);
      g.lineTo(x + 4, y - 5);
      g.lineTo(x, y - 18);
      g.stroke();
    }
    return;
  }
  g.rect(x - 13, y - 12, 26, 22);
  g.fill();
  g.moveTo(x - 17, y + 9);
  g.lineTo(x, y + 20);
  g.lineTo(x + 17, y + 9);
  g.close();
  g.fill();
}

function outcomeColor(plan: ResultPresentationPlan): Color {
  if (plan.outcome === 'victory') return UI_COLORS.gold;
  if (plan.outcome === 'defeat') return UI_COLORS.red;
  return UI_COLORS.soul;
}

function resultTitle(plan: ResultPresentationPlan): string {
  if (plan.outcome === 'victory') return '最后一城 · 守界成功';
  if (plan.outcome === 'defeat') return '界心破碎 · 本局失守';
  return '界心封印 · 胜负未决';
}

function causeGlyphLabel(glyph: ResultCauseGlyph): string {
  switch (glyph) {
    case 'built-defense': return '防线成型';
    case 'formed-build': return '构筑成型';
    case 'fed-core': return '投放充足';
    case 'lost-cargo': return '资源掉落';
    case 'broken-line': return '多次倒地';
    case 'unfinished-defense': return '防线未成';
    case 'thin-economy': return '投放不足';
  }
}
