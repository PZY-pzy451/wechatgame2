import { BlockInputEvents, Color, Graphics, Node } from 'cc';

import type { LocalMatchSnapshot } from '../simulation/LocalMatchSimulation';
import { planResultInsights } from '../domain/ResultInsightPlanner';
import { addText, createButton, createLayer, drawPanel, UI_COLORS } from '../presentation/UiKit';

export class ResultPanel {
  public readonly root: Node;

  public constructor(parent: Node, snapshot: LocalMatchSnapshot, onRestart: () => void) {
    this.root = createLayer(parent, 'ResultPanel');
    this.root.addComponent(BlockInputEvents);
    const background = this.root.addComponent(Graphics);
    background.fillColor = new Color(3, 8, 13, 232);
    background.rect(-640, -360, 1280, 720);
    background.fill();

    const panel = new Node('ResultCard');
    this.root.addChild(panel);
    drawPanel(panel, 720, 500, UI_COLORS.panel, 26, UI_COLORS.gold, 4);
    const winner = snapshot.winnerId === null ? null : snapshot.players[snapshot.winnerId];
    const humanWon = snapshot.winnerId === 'blue';
    addText(panel, 'ResultTitle', humanWon ? '最后一城 · 守界成功' : '界心失守 · 再战山海', 0, 178, 620, 72, 38, humanWon ? UI_COLORS.gold : UI_COLORS.red);
    addText(panel, 'Winner', winner === null ? '未决胜负' : `${winner.displayName} 获胜`, 0, 116, 560, 42, 22, UI_COLORS.ink);
    const blue = snapshot.players.blue;
    addText(
      panel,
      'GrowthRecap',
      `成长回顾\n英雄体型 ${blue.growth.heroScale.toFixed(2)}×   军团 ${blue.armyVisualCount} 人   城池 ${blue.growth.baseTier} 阶\n主路线：${routeName(blue.mainRoute)}   自动投放：${Math.floor(blue.totalDeposited)}`,
      0,
      5,
      610,
      150,
      22,
      UI_COLORS.ink,
    );
    const insights = planResultInsights(snapshot, 'blue');
    addText(
      panel,
      'ResultInsights',
      `本局转折\n${insights.map((line) => `· ${line}`).join('\n')}`,
      0,
      -108,
      610,
      92,
      18,
      UI_COLORS.muted,
      1,
    );
    createButton(panel, 'Restart', '重新守界', 0, -198, 280, 64, onRestart, UI_COLORS.blueDark);
  }

  public destroy(): void {
    this.root.destroy();
  }
}

function routeName(route: LocalMatchSnapshot['players']['blue']['mainRoute']): string {
  if (route === 'equipment') return '神兵';
  if (route === 'body') return '神躯';
  if (route === 'army') return '军团';
  if (route === 'economy') return '灵运';
  if (route === 'territory') return '界域';
  return '尚未定型';
}
