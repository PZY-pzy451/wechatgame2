import { Color, Graphics, Node } from 'cc';

import { MatchPhase } from '../battle/MatchPhase';
import type { GrowthChoice, GrowthRoute } from '../domain/GrowthRules';
import type { LocalMatchSnapshot, TeamId, WorldPoint } from '../simulation/LocalMatchSimulation';
import { addText, createButton, createLayer, drawPanel, UI_COLORS } from '../presentation/UiKit';

export interface BattleHudCallbacks {
  readonly chooseGrowth: (route: GrowthRoute) => void;
}

const ROUTE_TEXT: Readonly<Record<GrowthRoute, { readonly title: string; readonly description: string }>> = {
  equipment: { title: '神兵', description: '武器轮廓扩大\n攻击与射程成长' },
  body: { title: '神躯', description: '英雄体型跃升\n近战压迫增强' },
  army: { title: '军团', description: '士兵编队扩展\n2 → 6 → 12 → 20' },
  economy: { title: '灵运', description: '采集与载量提升\n运输外观升级' },
  territory: { title: '界域', description: '领地与城池扩张\n解锁固定工地' },
};

const PHASE_TEXT: Readonly<Record<MatchPhase, string>> = {
  [MatchPhase.Gather]: '搜集期',
  [MatchPhase.Warning]: '妖潮预警',
  [MatchPhase.Assault]: '守界战',
  [MatchPhase.GrowthChoice]: '天命三选一',
  [MatchPhase.FinalCollapse]: '最终归墟',
  [MatchPhase.Finished]: '对局结束',
};

export class BattleHud {
  public readonly root: Node;
  private readonly graphics: Graphics;
  private readonly resourceLabel;
  private readonly carriedLabel;
  private readonly waveLabel;
  private readonly threatLabel;
  private readonly blueCoreLabel;
  private readonly redCoreLabel;
  private readonly contextLabel;
  private readonly eventLabel;
  private readonly joystickLabel;
  private readonly minimapGraphics: Graphics;
  private growthOverlay: Node | null = null;
  private growthSignature = '';
  private joystickInput: WorldPoint = { x: 0, y: 0 };
  private joystickActive = false;

  public constructor(parent: Node, private readonly callbacks: BattleHudCallbacks) {
    this.root = createLayer(parent, 'BattleHud');
    this.graphics = this.root.addComponent(Graphics);
    this.resourceLabel = addText(this.root, 'Resources', '', -440, 306, 330, 40, 22);
    this.carriedLabel = addText(this.root, 'Carried', '', -440, 282, 330, 24, 15, UI_COLORS.muted, 1);
    this.waveLabel = addText(this.root, 'Wave', '', 0, 307, 260, 38, 24, UI_COLORS.gold);
    this.threatLabel = addText(this.root, 'Threat', '', 0, 279, 280, 24, 16, UI_COLORS.ink, 1);
    this.blueCoreLabel = addText(this.root, 'BlueCore', '', -535, 177, 150, 72, 18);
    this.redCoreLabel = addText(this.root, 'RedCore', '', 535, 177, 150, 72, 18);
    this.contextLabel = addText(this.root, 'Context', '', 0, -316, 540, 34, 18, UI_COLORS.ink);
    this.eventLabel = addText(this.root, 'Event', '', 0, 232, 570, 34, 17, UI_COLORS.gold);
    this.joystickLabel = addText(this.root, 'JoystickHint', '拖动这里移动\n采集·投放·战斗全自动', -520, -280, 180, 52, 15, UI_COLORS.muted, 1);
    const minimap = new Node('Minimap');
    minimap.setPosition(515, -260);
    this.root.addChild(minimap);
    this.minimapGraphics = drawPanel(minimap, 150, 104, new Color(20, 44, 40, 235), 12);
  }

  public get isGrowthChoiceVisible(): boolean {
    return this.growthOverlay !== null;
  }

  public setJoystick(input: WorldPoint, active: boolean): void {
    this.joystickInput = { ...input };
    this.joystickActive = active;
  }

  public render(snapshot: LocalMatchSnapshot): void {
    const blue = snapshot.players.blue;
    const enemyIds = snapshot.teamIds.filter((teamId) => teamId !== 'blue');
    const survivingEnemies = enemyIds.filter((teamId) => !snapshot.players[teamId].eliminated).length;
    this.resourceLabel.string = `灵材 ${Math.floor(blue.stored.material)}   兽魂 ${Math.floor(blue.stored.soul)}`;
    this.carriedLabel.string = `随身 ${Math.floor(blue.carried.material + blue.carried.soul)} / ${Math.floor(blue.carried.capacity)}`;
    this.waveLabel.string = `第 ${snapshot.match.waveNumber} 波 · ${Math.ceil(snapshot.match.remainingSeconds)}s`;
    this.threatLabel.string = `${PHASE_TEXT[snapshot.match.phase]}  ·  威胁 ${snapshot.match.threatLevel}`;
    this.blueCoreLabel.string = `我方界心\n${Math.ceil(blue.coreHp)} / ${blue.maxCoreHp}`;
    this.redCoreLabel.string = enemyIds.length === 1
      ? `敌方界心\n${Math.ceil(snapshot.players[enemyIds[0]].coreHp)} / ${snapshot.players[enemyIds[0]].maxCoreHp}`
      : `敌方界心\n${survivingEnemies} / ${enemyIds.length} 座存活`;
    this.contextLabel.string = this.contextText(snapshot);
    this.eventLabel.string = snapshot.events[snapshot.events.length - 1]?.message ?? '妖潮正在逼近，先出门搜集灵材';
    this.drawHud(snapshot);
    this.drawMinimap(snapshot);
    this.renderGrowthChoices(snapshot.pendingGrowthChoices.blue);
  }

  public destroy(): void {
    this.root.destroy();
  }

  private drawHud(snapshot: LocalMatchSnapshot): void {
    const g = this.graphics;
    g.clear();
    this.panel(g, -440, 298, 360, 66, UI_COLORS.panel);
    const phaseColor = snapshot.match.phase === MatchPhase.Warning
      ? UI_COLORS.threat
      : snapshot.match.phase === MatchPhase.FinalCollapse
        ? UI_COLORS.purple
        : UI_COLORS.panel;
    this.panel(g, 0, 298, 300, 66, phaseColor);
    this.panel(g, -535, 177, 158, 82, UI_COLORS.blueDark);
    this.panel(g, 535, 177, 158, 82, new Color(104, 37, 40, 245));
    this.panel(g, 0, -316, 560, 38, UI_COLORS.panelSoft);

    this.healthBar(g, -585, 126, 100, snapshot.players.blue.coreHp / snapshot.players.blue.maxCoreHp, UI_COLORS.blue);
    const enemyIds = snapshot.teamIds.filter((teamId) => teamId !== 'blue');
    const enemyBarWidth = enemyIds.length === 1 ? 100 : 30;
    enemyIds.forEach((teamId, index) => {
      const player = snapshot.players[teamId];
      this.healthBar(
        g,
        485 + index * (enemyBarWidth + 5),
        126,
        enemyBarWidth,
        player.coreHp / player.maxCoreHp,
        teamColor(teamId),
      );
    });

    g.lineWidth = 3;
    g.strokeColor = this.joystickActive ? UI_COLORS.gold : new Color(190, 210, 194, 120);
    g.circle(-520, -228, 48);
    g.stroke();
    g.fillColor = this.joystickActive ? UI_COLORS.gold : new Color(120, 150, 132, 150);
    g.circle(-520 + this.joystickInput.x * 28, -228 + this.joystickInput.y * 28, 18);
    g.fill();

    if (snapshot.match.phase === MatchPhase.Warning) {
      g.lineWidth = 9;
      g.strokeColor = new Color(230, 46, 61, 180);
      g.rect(-632, -352, 1264, 704);
      g.stroke();
    }
  }

  private drawMinimap(snapshot: LocalMatchSnapshot): void {
    const g = this.minimapGraphics;
    drawPanel(g.node, 150, 104, new Color(20, 44, 40, 235), 12);
    g.fillColor = UI_COLORS.gold;
    g.circle(0, 0, 8);
    g.fill();
    for (const teamId of snapshot.teamIds) {
      const player = snapshot.players[teamId];
      const color = teamColor(teamId);
      g.fillColor = color;
      g.circle(player.position.x * 0.11, player.position.y * 0.11, 5);
      g.fill();
      g.strokeColor = color;
      g.lineWidth = 2;
      g.circle(player.homePosition.x * 0.11, player.homePosition.y * 0.11, 9);
      g.stroke();
    }
    g.fillColor = UI_COLORS.purple;
    for (const monster of snapshot.monsters) {
      g.circle(monster.position.x * 0.11, monster.position.y * 0.11, monster.archetype === 'boss' ? 5 : 2.5);
      g.fill();
    }
  }

  private renderGrowthChoices(choices: readonly GrowthChoice[]): void {
    const signature = choices.map((choice) => `${choice.route}:${choice.nextLevel}`).join('|');
    if (signature === this.growthSignature) return;
    this.growthSignature = signature;
    this.growthOverlay?.destroy();
    this.growthOverlay = null;
    if (choices.length === 0) return;

    const overlay = createLayer(this.root, 'GrowthChoiceOverlay');
    overlay.addComponent(Graphics);
    const backdrop = overlay.getComponent(Graphics) as Graphics;
    backdrop.fillColor = new Color(7, 13, 20, 215);
    backdrop.rect(-640, -360, 1280, 720);
    backdrop.fill();
    addText(overlay, 'GrowthTitle', '选择一条天命成长', 0, 236, 620, 58, 34, UI_COLORS.gold);
    addText(overlay, 'GrowthHint', '三选一 · 选择必须改变战场与轮廓', 0, 194, 620, 34, 18, UI_COLORS.muted, 1);

    choices.forEach((choice, index) => {
      const route = ROUTE_TEXT[choice.route];
      const x = (index - 1) * 300;
      const card = createButton(
        overlay,
        `Growth:${choice.route}`,
        `${route.title}  Lv.${choice.nextLevel}\n\n${route.description}`,
        x,
        -20,
        254,
        320,
        () => this.callbacks.chooseGrowth(choice.route),
        choice.route === 'body' ? new Color(82, 58, 112, 255) : new Color(30, 65, 80, 255),
      );
      const icon = card.getComponent(Graphics) as Graphics;
      drawRouteIcon(icon, choice.route, choice.nextLevel);
    });
    this.growthOverlay = overlay;
  }

  private contextText(snapshot: LocalMatchSnapshot): string {
    if (snapshot.match.phase === MatchPhase.FinalCollapse) {
      return snapshot.centerObjectiveOwnerId === 'blue'
        ? '已占领山海界心：对建筑伤害 +25%'
        : '最终归墟：夺取中央界心，摧毁敌方核心';
    }
    const player = snapshot.players.blue;
    const nearHome = Math.hypot(player.position.x - player.homePosition.x, player.position.y - player.homePosition.y) <= 108;
    const nearResource = snapshot.resources.some(
      (resource) => resource.remaining > 0 && Math.hypot(player.position.x - resource.position.x, player.position.y - resource.position.y) <= 50,
    );
    if (nearHome && player.carried.material + player.carried.soul > 0) return '回城范围：正在自动投放并投入建设';
    if (nearResource) return '资源范围：正在自动采集，无需点击';
    if (snapshot.match.phase === MatchPhase.Warning) return '红色边框 = 妖潮预警，立即回城';
    if (snapshot.match.phase === MatchPhase.Assault) return '守界战：英雄、军团与箭塔正在自动攻击';
    return '拖动左下移动；靠近资源自动采集，回城自动投放';
  }

  private panel(g: Graphics, x: number, y: number, width: number, height: number, color: Color): void {
    g.fillColor = color;
    g.roundRect(x - width / 2, y - height / 2, width, height, 14);
    g.fill();
    g.lineWidth = 2;
    g.strokeColor = UI_COLORS.outline;
    g.roundRect(x - width / 2, y - height / 2, width, height, 14);
    g.stroke();
  }

  private healthBar(g: Graphics, x: number, y: number, width: number, ratio: number, color: Color): void {
    g.fillColor = new Color(8, 15, 20, 220);
    g.roundRect(x, y, width, 10, 5);
    g.fill();
    g.fillColor = color;
    g.roundRect(x, y, Math.max(0, width * ratio), 10, 5);
    g.fill();
  }
}

function teamColor(teamId: TeamId): Color {
  switch (teamId) {
    case 'blue': return UI_COLORS.blue;
    case 'red': return UI_COLORS.red;
    case 'amber': return UI_COLORS.amber;
    case 'violet': return UI_COLORS.violet;
  }
}

function drawRouteIcon(g: Graphics, route: GrowthRoute, level: number): void {
  const y = 108;
  const scale = 1 + level * 0.04;
  g.fillColor = new Color(12, 25, 34, 235);
  g.circle(0, y, 34);
  g.fill();
  g.strokeColor = route === 'body' ? UI_COLORS.soul : UI_COLORS.gold;
  g.fillColor = route === 'army' ? UI_COLORS.blue : UI_COLORS.gold;
  g.lineWidth = 5;

  if (route === 'equipment') {
    g.moveTo(-18 * scale, y - 19 * scale);
    g.lineTo(17 * scale, y + 16 * scale);
    g.stroke();
    g.moveTo(10 * scale, y + 22 * scale);
    g.lineTo(23 * scale, y + 9 * scale);
    g.lineTo(17 * scale, y + 16 * scale);
    g.close();
    g.fill();
    g.moveTo(-22, y - 8);
    g.lineTo(-7, y - 23);
    g.stroke();
    return;
  }
  if (route === 'body') {
    g.circle(0, y + 13, 10 * scale);
    g.fill();
    g.moveTo(-24 * scale, y - 20 * scale);
    g.bezierCurveTo(-18, y, 18, y, 24 * scale, y - 20 * scale);
    g.lineTo(15, y - 25);
    g.lineTo(-15, y - 25);
    g.close();
    g.fill();
    return;
  }
  if (route === 'army') {
    for (const [x, offsetY] of [[0, 13], [-18, -8], [18, -8]] as const) {
      g.circle(x, y + offsetY, 8 * scale);
      g.fill();
    }
    g.moveTo(-25, y - 23);
    g.lineTo(25, y - 23);
    g.stroke();
    return;
  }
  if (route === 'economy') {
    g.moveTo(-8, y + 23);
    g.lineTo(13, y + 5);
    g.lineTo(-8, y - 13);
    g.lineTo(-26, y + 5);
    g.close();
    g.fill();
    g.rect(-13, y - 20, 34, 14);
    g.fill();
    g.circle(-5, y - 25, 5);
    g.circle(16, y - 25, 5);
    g.fill();
    return;
  }

  g.lineWidth = 4 + level;
  g.circle(0, y, 22 * scale);
  g.stroke();
  g.rect(-9, y - 16, 18, 32);
  g.fill();
  for (const [x1, y1, x2, y2] of [[0, 27, 0, 36], [0, -27, 0, -36], [-27, 0, -36, 0], [27, 0, 36, 0]] as const) {
    g.moveTo(x1, y + y1);
    g.lineTo(x2, y + y2);
    g.stroke();
  }
}
