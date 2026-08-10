import { Color, Graphics, Label, Node } from 'cc';

import { MatchPhase } from '../battle/MatchPhase';
import { BATTLE_HUD_LAYOUT } from '../domain/BattleHudLayout';
import {
  growthSelectionAcceptanceProgress,
  planGrowthPreview,
  type GrowthEffectiveTarget,
  type GrowthOpportunityCost,
  type GrowthPreviewPlan,
} from '../domain/GrowthPreviewPlanner';
import type { GrowthChoice, GrowthRoute, GrowthState } from '../domain/GrowthRules';
import {
  deriveRiskPresentation,
  type RiskPresentation,
} from '../domain/RiskPresentationPlanner';
import type { LocalMatchSnapshot, TeamId, WorldPoint } from '../simulation/LocalMatchSimulation';
import {
  addText,
  createButton,
  createLayer,
  drawMaterialIcon,
  drawPanel,
  drawSoulIcon,
  UI_COLORS,
} from '../presentation/UiKit';
import {
  createAccessibilitySettings,
  toggleAccessibilitySetting,
  type AccessibilitySettingKey,
  type AccessibilitySettings,
} from './AccessibilitySettings';
import { SETTINGS_PANEL_LAYOUT } from './SettingsPanelLayout';

export interface BattleHudCallbacks {
  readonly chooseGrowth: (route: GrowthRoute) => void;
  readonly activateSkill: () => void;
  readonly requestRetreat: () => void;
  readonly updateAccessibility: (settings: AccessibilitySettings) => void;
  readonly accessibility?: Partial<AccessibilitySettings>;
  readonly openSettingsInitially?: boolean;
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

const EMPTY_BACKPACK_SEGMENT = new Color(8, 15, 20, 220);

export class BattleHud {
  public readonly root: Node;
  private readonly graphics: Graphics;
  private readonly resourceLabel;
  private readonly soulLabel;
  private readonly carriedLabel;
  private readonly lossLabel: Label;
  private readonly returnLabel: Label;
  private readonly waveLabel;
  private readonly threatLabel;
  private readonly blueCoreLabel;
  private readonly redCoreLabel;
  private readonly contextLabel;
  private readonly eventLabel;
  private readonly joystickLabel;
  private readonly skillButtonLabel: Label;
  private readonly retreatButtonLabel: Label;
  private readonly minimapGraphics: Graphics;
  private growthOverlay: Node | null = null;
  private growthAcceptanceGraphics: Graphics | null = null;
  private growthSelection: {
    readonly route: GrowthRoute;
    readonly cardX: number;
    readonly selectedAtSeconds: number;
  } | null = null;
  private growthSignature = '';
  private lastPresentationSeconds = 0;
  private joystickInput: WorldPoint = { x: 0, y: 0 };
  private joystickActive = false;
  private accessibility: AccessibilitySettings;
  private settingsOverlay: Node | null = null;
  private lastStoredMaterial: number | null = null;
  private lastStoredSoul: number | null = null;
  private materialPulseUntil = 0;
  private soulPulseUntil = 0;
  private materialSpentUntil = 0;
  private soulSpentUntil = 0;

  public constructor(parent: Node, private readonly callbacks: BattleHudCallbacks) {
    this.accessibility = createAccessibilitySettings(callbacks.accessibility);
    this.root = createLayer(parent, 'BattleHud');
    this.graphics = this.root.addComponent(Graphics);
    this.resourceLabel = addText(this.root, 'MaterialValue', '', -535, 306, 90, 40, 22);
    this.soulLabel = addText(this.root, 'SoulValue', '', -375, 306, 90, 40, 22);
    this.carriedLabel = addText(this.root, 'Carried', '', -338, 282, 100, 24, 15, UI_COLORS.muted, 1);
    this.lossLabel = addText(this.root, 'RiskLoss', '', -258, 282, 30, 24, 18, UI_COLORS.gold, 2);
    this.returnLabel = addText(this.root, 'RiskReturn', '', -197, 282, 32, 24, 18, UI_COLORS.gold, 2);
    this.waveLabel = addText(this.root, 'Wave', '', 0, 307, 260, 38, 24, UI_COLORS.gold);
    this.threatLabel = addText(this.root, 'Threat', '', 0, 279, 280, 24, 16, UI_COLORS.ink, 1);
    this.blueCoreLabel = addText(this.root, 'BlueCore', '', -535, 177, 150, 72, 18);
    this.redCoreLabel = addText(this.root, 'RedCore', '', 535, 177, 150, 72, 18);
    this.contextLabel = addText(
      this.root,
      'Context',
      '',
      BATTLE_HUD_LAYOUT.context.centerX,
      BATTLE_HUD_LAYOUT.context.centerY,
      BATTLE_HUD_LAYOUT.context.width - 20,
      34,
      18,
      UI_COLORS.ink,
    );
    this.eventLabel = addText(this.root, 'Event', '', 0, 232, 570, 34, 17, UI_COLORS.gold);
    this.joystickLabel = addText(this.root, 'JoystickHint', '', -520, -280, 180, 52, 15, UI_COLORS.muted, 1);
    const skillButton = createButton(
      this.root,
      'ActiveSkill',
      '印\n锁',
      BATTLE_HUD_LAYOUT.skill.centerX,
      BATTLE_HUD_LAYOUT.skill.centerY,
      BATTLE_HUD_LAYOUT.skill.width,
      BATTLE_HUD_LAYOUT.skill.height,
      () => this.callbacks.activateSkill(),
      new Color(52, 74, 118, 255),
    );
    const retreatButton = createButton(
      this.root,
      'Retreat',
      '撤\n✓',
      BATTLE_HUD_LAYOUT.retreat.centerX,
      BATTLE_HUD_LAYOUT.retreat.centerY,
      BATTLE_HUD_LAYOUT.retreat.width,
      BATTLE_HUD_LAYOUT.retreat.height,
      () => this.callbacks.requestRetreat(),
      new Color(70, 82, 72, 255),
    );
    this.skillButtonLabel = skillButton.getChildByName('ActiveSkill:Label')?.getComponent(Label) as Label;
    this.retreatButtonLabel = retreatButton.getChildByName('Retreat:Label')?.getComponent(Label) as Label;
    createButton(
      this.root,
      'Settings',
      '设置',
      BATTLE_HUD_LAYOUT.settings.centerX,
      BATTLE_HUD_LAYOUT.settings.centerY,
      BATTLE_HUD_LAYOUT.settings.width,
      BATTLE_HUD_LAYOUT.settings.height,
      () => this.toggleSettingsPanel(),
      new Color(35, 54, 61, 245),
    );
    const minimap = new Node('Minimap');
    minimap.setPosition(
      BATTLE_HUD_LAYOUT.minimap.centerX,
      BATTLE_HUD_LAYOUT.minimap.centerY,
    );
    this.root.addChild(minimap);
    this.minimapGraphics = drawPanel(
      minimap,
      BATTLE_HUD_LAYOUT.minimap.width,
      BATTLE_HUD_LAYOUT.minimap.height,
      new Color(20, 44, 40, 235),
      12,
    );
    if (callbacks.openSettingsInitially === true) this.rebuildSettingsPanel();
  }

  public get isGrowthChoiceVisible(): boolean {
    return this.growthOverlay !== null;
  }

  public get isSettingsVisible(): boolean {
    return this.settingsOverlay !== null;
  }

  public setAccessibility(settings: AccessibilitySettings): void {
    this.accessibility = createAccessibilitySettings(settings);
    if (this.settingsOverlay !== null) this.rebuildSettingsPanel();
  }

  public setJoystick(input: WorldPoint, active: boolean): void {
    this.joystickInput = { ...input };
    this.joystickActive = active;
  }

  public render(snapshot: LocalMatchSnapshot): void {
    this.lastPresentationSeconds = Date.now() / 1000;
    const blue = snapshot.players.blue;
    this.updateResourceDeltas(snapshot);
    const enemyIds = snapshot.teamIds.filter((teamId) => teamId !== 'blue');
    const survivingEnemies = enemyIds.filter((teamId) => !snapshot.players[teamId].eliminated).length;
    this.resourceLabel.string = `${Math.floor(blue.stored.material)}`;
    this.soulLabel.string = `${Math.floor(blue.stored.soul)}`;
    this.carriedLabel.string = `${Math.floor(blue.carried.material + blue.carried.soul)} / ${Math.floor(blue.carried.capacity)}`;
    const risk = this.riskPresentationFor(snapshot);
    this.lossLabel.string = risk.severity === 'empty' ? '' : `${risk.lossAmount}`;
    this.returnLabel.string = risk.severity === 'empty' ? '' : `${Math.ceil(risk.returnSeconds)}s`;
    this.lossLabel.color = riskColor(risk.severity);
    this.returnLabel.color = riskColor(risk.severity);
    this.waveLabel.string = `第 ${snapshot.match.waveNumber} 波 · ${Math.ceil(snapshot.match.remainingSeconds)}s`;
    this.threatLabel.string = `${PHASE_TEXT[snapshot.match.phase]}  ·  威胁 ${snapshot.match.threatLevel}`;
    this.blueCoreLabel.string = `我方界心\n${Math.ceil(blue.coreHp)} / ${blue.maxCoreHp}`;
    this.redCoreLabel.string = enemyIds.length === 1
      ? `敌方界心\n${Math.ceil(snapshot.players[enemyIds[0]].coreHp)} / ${snapshot.players[enemyIds[0]].maxCoreHp}`
      : `敌方界心\n${survivingEnemies} / ${enemyIds.length} 座存活`;
    this.contextLabel.string = this.contextText(snapshot);
    this.eventLabel.string = this.eventText(snapshot);
    this.joystickLabel.string = snapshot.elapsedSeconds < 5 || this.accessibility.showInteractionText
      ? this.accessibility.showInteractionText ? '拖动移动\n靠近即自动交互' : '拖动移动'
      : '';
    this.updateAbilityButtons(snapshot);
    this.drawHud(snapshot);
    this.drawMinimap(snapshot);
    this.renderGrowthChoices(
      snapshot.pendingGrowthChoices.blue,
      blue.growth,
      snapshot.nextThreatLevel ?? snapshot.match.threatLevel,
    );
  }

  public destroy(): void {
    this.root.destroy();
  }

  private toggleSettingsPanel(): void {
    if (this.settingsOverlay !== null) {
      this.settingsOverlay.destroy();
      this.settingsOverlay = null;
      return;
    }
    this.rebuildSettingsPanel();
  }

  private rebuildSettingsPanel(): void {
    this.settingsOverlay?.destroy();
    const overlay = createLayer(this.root, 'SettingsOverlay');
    const panel = new Node('SettingsPanel');
    panel.setPosition(SETTINGS_PANEL_LAYOUT.panelX, SETTINGS_PANEL_LAYOUT.panelY);
    overlay.addChild(panel);
    drawPanel(
      panel,
      SETTINGS_PANEL_LAYOUT.panelWidth,
      SETTINGS_PANEL_LAYOUT.panelHeight,
      new Color(15, 29, 38, 250),
      20,
      UI_COLORS.gold,
      4,
    );
    addText(
      overlay,
      'SettingsTitle',
      '辅助与性能',
      SETTINGS_PANEL_LAYOUT.panelX,
      264,
      280,
      46,
      28,
      UI_COLORS.gold,
    );

    const rows: ReadonlyArray<{
      readonly key: AccessibilitySettingKey;
      readonly label: string;
      readonly enabledText: string;
      readonly disabledText: string;
      readonly enabled: boolean;
    }> = [
      {
        key: 'musicMuted',
        label: '音乐',
        enabledText: '关闭',
        disabledText: '开启',
        enabled: this.accessibility.musicMuted,
      },
      {
        key: 'audioMuted',
        label: '音效',
        enabledText: '关闭',
        disabledText: '开启',
        enabled: this.accessibility.audioMuted,
      },
      {
        key: 'hapticsEnabled',
        label: '震动',
        enabledText: '开启',
        disabledText: '关闭',
        enabled: this.accessibility.hapticsEnabled,
      },
      {
        key: 'reducedMotion',
        label: '动态',
        enabledText: '减弱',
        disabledText: '标准',
        enabled: this.accessibility.reducedMotion,
      },
      {
        key: 'lowQuality',
        label: '画质',
        enabledText: '省电',
        disabledText: '标准',
        enabled: this.accessibility.lowQuality,
      },
      {
        key: 'showInteractionText',
        label: '提示',
        enabledText: '详细',
        disabledText: '精简',
        enabled: this.accessibility.showInteractionText,
      },
    ];
    rows.forEach((row, index) => {
      const value = row.enabled ? row.enabledText : row.disabledText;
      createButton(
        overlay,
        `Setting:${row.key}`,
        `${row.label}　${value}`,
        SETTINGS_PANEL_LAYOUT.panelX,
        SETTINGS_PANEL_LAYOUT.firstRowY - index * SETTINGS_PANEL_LAYOUT.rowGap,
        SETTINGS_PANEL_LAYOUT.rowWidth,
        SETTINGS_PANEL_LAYOUT.rowHeight,
        () => this.changeAccessibility(row.key),
        row.enabled ? new Color(33, 92, 104, 255) : new Color(39, 55, 62, 255),
      );
    });
    createButton(
      overlay,
      'SettingsClose',
      '完成',
      SETTINGS_PANEL_LAYOUT.panelX,
      SETTINGS_PANEL_LAYOUT.closeY,
      SETTINGS_PANEL_LAYOUT.closeWidth,
      SETTINGS_PANEL_LAYOUT.closeHeight,
      () => this.toggleSettingsPanel(),
      UI_COLORS.blueDark,
    );
    this.settingsOverlay = overlay;
  }

  private changeAccessibility(key: AccessibilitySettingKey): void {
    const settings = toggleAccessibilitySetting(this.accessibility, key);
    this.accessibility = settings;
    this.callbacks.updateAccessibility(settings);
  }

  private drawHud(snapshot: LocalMatchSnapshot): void {
    const g = this.graphics;
    g.clear();
    this.panel(g, -400, 298, 440, 66, UI_COLORS.panel);
    const phaseColor = snapshot.match.phase === MatchPhase.Warning
      ? UI_COLORS.threat
      : snapshot.match.phase === MatchPhase.FinalCollapse
        ? UI_COLORS.purple
        : UI_COLORS.panel;
    this.panel(g, 0, 298, 300, 66, phaseColor);
    this.panel(g, -535, 177, 158, 82, UI_COLORS.blueDark);
    this.panel(g, 535, 177, 158, 82, new Color(104, 37, 40, 245));
    if (this.contextLabel.string.length > 0) {
      this.panel(
        g,
        BATTLE_HUD_LAYOUT.context.centerX,
        BATTLE_HUD_LAYOUT.context.centerY,
        BATTLE_HUD_LAYOUT.context.width,
        BATTLE_HUD_LAYOUT.context.height,
        UI_COLORS.panelSoft,
      );
    }

    const materialScale = this.resourcePulseScale(
      snapshot.elapsedSeconds,
      this.materialPulseUntil,
    );
    const soulScale = this.resourcePulseScale(snapshot.elapsedSeconds, this.soulPulseUntil);
    drawMaterialIcon(g, -590, 306, 10 * materialScale);
    drawSoulIcon(g, -430, 306, 10 * soulScale);
    if (snapshot.elapsedSeconds < this.materialSpentUntil) {
      this.drawSpendNotch(g, -590, 288, UI_COLORS.green);
    }
    if (snapshot.elapsedSeconds < this.soulSpentUntil) {
      this.drawSpendNotch(g, -430, 288, UI_COLORS.soul);
    }

    const blue = snapshot.players.blue;
    const capacity = Math.max(1, blue.carried.capacity);
    const materialSegments = Math.round(Math.min(1, blue.carried.material / capacity) * 10);
    const filledSegments = Math.round(
      Math.min(1, (blue.carried.material + blue.carried.soul) / capacity) * 10,
    );
    for (let index = 0; index < 10; index += 1) {
      g.fillColor = index >= filledSegments
        ? EMPTY_BACKPACK_SEGMENT
        : index < materialSegments ? UI_COLORS.green : UI_COLORS.soul;
      g.roundRect(-596 + index * 18, 277, 14, 9, 3);
      g.fill();
    }
    const risk = this.riskPresentationFor(snapshot);
    g.strokeColor = riskColor(risk.severity);
    g.lineWidth = risk.severity === 'danger' ? 4 : 2;
    g.roundRect(-604, 272, 190, 19, 5);
    g.stroke();
    this.drawRiskVisual(g, risk);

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
    drawPanel(
      g.node,
      BATTLE_HUD_LAYOUT.minimap.width,
      BATTLE_HUD_LAYOUT.minimap.height,
      new Color(20, 44, 40, 235),
      12,
    );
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
      this.drawBotIntentGlyph(
        g,
        snapshot,
        teamId,
        player.position.x * 0.11,
        player.position.y * 0.11,
        color,
      );
    }
    g.fillColor = UI_COLORS.purple;
    for (const monster of snapshot.monsters) {
      g.circle(monster.position.x * 0.11, monster.position.y * 0.11, monster.archetype === 'boss' ? 5 : 2.5);
      g.fill();
    }
  }

  private drawBotIntentGlyph(
    g: Graphics,
    snapshot: LocalMatchSnapshot,
    teamId: TeamId,
    x: number,
    y: number,
    color: Color,
  ): void {
    const player = snapshot.players[teamId];
    const intent = player.botIntent;
    if (intent === null) return;
    g.strokeColor = color;
    g.fillColor = color;
    g.lineWidth = 2;
    if (intent === 'collect') {
      g.circle(x, y, 9);
      g.stroke();
      return;
    }
    if (intent === 'defend' || intent === 'defendBase' || intent === 'returnHome') {
      g.moveTo(x, y + 11);
      g.lineTo(x + 8, y + 6);
      g.lineTo(x + 6, y - 7);
      g.lineTo(x, y - 11);
      g.lineTo(x - 6, y - 7);
      g.lineTo(x - 8, y + 6);
      g.close();
      g.stroke();
      return;
    }
    if (intent !== 'raid') return;
    const targetId = player.botIntentTargetId as TeamId | 'center-objective' | null;
    const target = targetId === 'center-objective' || targetId === null
      ? { x: 0, y: 0 }
      : snapshot.players[targetId]?.homePosition ?? { x: 0, y: 0 };
    const dx = target.x * 0.11 - x;
    const dy = target.y * 0.11 - y;
    const length = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / length;
    const uy = dy / length;
    const sideX = -uy;
    const sideY = ux;
    g.moveTo(x + ux * 14, y + uy * 14);
    g.lineTo(x - ux * 3 + sideX * 6, y - uy * 3 + sideY * 6);
    g.lineTo(x - ux * 3 - sideX * 6, y - uy * 3 - sideY * 6);
    g.close();
    g.fill();
  }

  private renderGrowthChoices(
    choices: readonly GrowthChoice[],
    growth: GrowthState,
    threatLevel: number,
  ): void {
    if (this.growthSelection !== null) {
      const acceptanceProgress = growthSelectionAcceptanceProgress(
        this.growthSelection.selectedAtSeconds,
        this.lastPresentationSeconds,
      );
      if (
        acceptanceProgress > 0
        && this.growthOverlay !== null
        && this.growthAcceptanceGraphics !== null
      ) {
        drawGrowthSelectionAcceptance(
          this.growthAcceptanceGraphics,
          this.growthSelection.cardX,
          acceptanceProgress,
          this.accessibility.reducedMotion,
        );
        return;
      }
      this.clearGrowthOverlay();
    }

    const previews = choices.map((choice) => planGrowthPreview(choice, growth, threatLevel));
    const signature = previews
      .map((preview) => [
        preview.route,
        preview.beforeValue,
        preview.afterValue,
        preview.effectiveAgainst,
      ].join(':'))
      .join('|');
    if (signature === this.growthSignature) return;
    this.clearGrowthOverlay();
    if (choices.length === 0) return;
    this.growthSignature = signature;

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
      const preview = previews[index];
      const x = (index - 1) * 300;
      const card = createButton(
        overlay,
        `Growth:${choice.route}`,
        '',
        x,
        -20,
        254,
        320,
        () => this.acceptGrowthChoice(choice.route, x),
        choice.route === 'body' ? new Color(82, 58, 112, 255) : new Color(30, 65, 80, 255),
      );
      const icon = card.getComponent(Graphics) as Graphics;
      drawRouteIcon(icon, choice.route, choice.nextLevel);
      drawGrowthPreview(icon, preview);
      addText(
        card,
        `GrowthTitle:${choice.route}`,
        `${route.title}  Lv.${choice.nextLevel}`,
        0,
        130,
        220,
        32,
        22,
        UI_COLORS.ink,
      );
      addText(
        card,
        `GrowthMetric:${choice.route}`,
        growthMetricText(preview),
        0,
        -38,
        210,
        28,
        18,
        UI_COLORS.gold,
      );
    });
    const acceptance = new Node('GrowthSelectionAcceptance');
    overlay.addChild(acceptance);
    this.growthAcceptanceGraphics = acceptance.addComponent(Graphics);
    this.growthOverlay = overlay;
  }

  private acceptGrowthChoice(route: GrowthRoute, cardX: number): void {
    if (this.growthSelection !== null || this.growthOverlay === null) return;
    this.growthSelection = {
      route,
      cardX,
      selectedAtSeconds: Date.now() / 1000,
    };
    if (this.growthAcceptanceGraphics !== null) {
      drawGrowthSelectionAcceptance(
        this.growthAcceptanceGraphics,
        cardX,
        1,
        this.accessibility.reducedMotion,
      );
    }
    this.callbacks.chooseGrowth(route);
  }

  private clearGrowthOverlay(): void {
    this.growthOverlay?.destroy();
    this.growthOverlay = null;
    this.growthAcceptanceGraphics = null;
    this.growthSelection = null;
    this.growthSignature = '';
  }

  private contextText(snapshot: LocalMatchSnapshot): string {
    if (snapshot.match.phase === MatchPhase.FinalCollapse) {
      return snapshot.centerObjectiveOwnerId === 'blue'
        ? '已占领山海界心：对建筑伤害 +25%'
        : '最终归墟：夺取中央界心，摧毁敌方核心';
    }
    if (snapshot.match.phase === MatchPhase.Warning) return '箭头与兽影 = 来袭方向，立即回城';
    if (snapshot.match.phase === MatchPhase.Assault) return '守界战：英雄、军团与箭塔正在自动迎敌';
    if (!this.accessibility.showInteractionText) return '';
    const player = snapshot.players.blue;
    const nearHome = Math.hypot(player.position.x - player.homePosition.x, player.position.y - player.homePosition.y) <= 108;
    const nearResource = snapshot.resources.some(
      (resource) => resource.remaining > 0 && Math.hypot(player.position.x - resource.position.x, player.position.y - resource.position.y) <= 50,
    );
    if (nearHome && player.carried.material + player.carried.soul > 0) return '回城范围：正在自动投放并投入建设';
    if (nearResource) return '资源范围：正在自动采集，无需点击';
    return '拖动左下移动；靠近资源自动采集，回城自动投放';
  }

  private eventText(snapshot: LocalMatchSnapshot): string {
    for (let index = snapshot.events.length - 1; index >= 0; index -= 1) {
      const event = snapshot.events[index];
      if (snapshot.elapsedSeconds - event.atSeconds > 4) break;
      if (
        event.code === 'COLLECT'
        || event.code === 'DEPOSIT'
        || event.code === 'BUILD_FUNDED'
      ) continue;
      return event.message;
    }
    return '';
  }

  private riskPresentationFor(snapshot: LocalMatchSnapshot): RiskPresentation {
    const player = snapshot.players.blue;
    return deriveRiskPresentation({
      carriedAmount: player.carried.material + player.carried.soul,
      capacity: player.carried.capacity,
      distanceToHome: Math.hypot(
        player.position.x - player.homePosition.x,
        player.position.y - player.homePosition.y,
      ),
      remainingSeconds: snapshot.match.remainingSeconds,
      dropRate: player.growth.defeatDropRate,
    });
  }

  private drawRiskVisual(g: Graphics, risk: RiskPresentation): void {
    if (risk.packState === 'empty') return;
    const color = riskColor(risk.severity);

    g.strokeColor = color;
    g.lineWidth = risk.packState === 'breaking' ? 4 : 3;
    g.roundRect(-290, 274, 20, 16, 4);
    g.stroke();
    g.arc(-280, 274, 6, 0, Math.PI, false);
    g.stroke();

    if (risk.packState === 'cracked' || risk.packState === 'breaking') {
      g.lineWidth = 2;
      g.moveTo(-284, 288);
      g.lineTo(-279, 283);
      g.lineTo(-283, 278);
      g.stroke();
    }
    if (risk.packState === 'breaking') {
      g.moveTo(-276, 288);
      g.lineTo(-281, 282);
      g.lineTo(-276, 276);
      g.stroke();
    }

    const homeX = -226;
    const homeY = 282;
    g.lineWidth = 3;
    g.moveTo(homeX, homeY + 8);
    g.lineTo(homeX + 8, homeY);
    g.lineTo(homeX, homeY - 8);
    g.lineTo(homeX - 8, homeY);
    g.close();
    g.stroke();
    g.arc(
      homeX,
      homeY,
      14,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * risk.returnProgress,
      false,
    );
    g.stroke();

    if (risk.routeState === 'tight') {
      g.lineWidth = 4;
      g.moveTo(homeX + 9, homeY - 11);
      g.lineTo(homeX + 14, homeY - 16);
      g.stroke();
    } else if (risk.routeState === 'late') {
      g.fillColor = color;
      g.moveTo(homeX + 12, homeY + 15);
      g.lineTo(homeX + 20, homeY + 2);
      g.lineTo(homeX + 4, homeY + 2);
      g.close();
      g.fill();
    }
  }

  private updateResourceDeltas(snapshot: LocalMatchSnapshot): void {
    const stored = snapshot.players.blue.stored;
    if (this.lastStoredMaterial !== null && stored.material !== this.lastStoredMaterial) {
      this.materialPulseUntil = snapshot.elapsedSeconds + 0.18;
      if (stored.material < this.lastStoredMaterial) {
        this.materialSpentUntil = snapshot.elapsedSeconds + 0.18;
      }
    }
    if (this.lastStoredSoul !== null && stored.soul !== this.lastStoredSoul) {
      this.soulPulseUntil = snapshot.elapsedSeconds + 0.18;
      if (stored.soul < this.lastStoredSoul) {
        this.soulSpentUntil = snapshot.elapsedSeconds + 0.18;
      }
    }
    this.lastStoredMaterial = stored.material;
    this.lastStoredSoul = stored.soul;
  }

  private updateAbilityButtons(snapshot: LocalMatchSnapshot): void {
    const player = snapshot.players.blue;
    this.skillButtonLabel.string = player.growth.mainRoute === null
      ? '印\n锁'
      : player.activeSkillCooldown > 0
        ? `印\n${Math.ceil(player.activeSkillCooldown)}`
        : '印\n✓';
    this.retreatButtonLabel.string = player.retreatState === 'charging'
      ? '撤\n蓄'
      : player.retreatState === 'traveling'
        ? '撤\n疾'
        : player.retreatCooldown > 0
          ? `撤\n${Math.ceil(player.retreatCooldown)}`
          : '撤\n✓';
  }

  private resourcePulseScale(now: number, pulseUntil: number): number {
    if (this.accessibility.reducedMotion || this.accessibility.lowQuality || now >= pulseUntil) return 1;
    const progress = 1 - (pulseUntil - now) / 0.18;
    return 1 + Math.sin(Math.PI * Math.max(0, progress)) * 0.12;
  }

  private drawSpendNotch(graphics: Graphics, x: number, y: number, color: Color): void {
    graphics.fillColor = color;
    graphics.moveTo(x - 5, y + 4);
    graphics.lineTo(x + 5, y + 4);
    graphics.lineTo(x, y - 5);
    graphics.close();
    graphics.fill();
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

function riskColor(severity: RiskPresentation['severity']): Color {
  switch (severity) {
    case 'danger': return UI_COLORS.red;
    case 'caution': return new Color(244, 143, 55, 255);
    case 'safe': return UI_COLORS.gold;
    case 'empty': return new Color(190, 210, 194, 120);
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

function growthMetricText(preview: GrowthPreviewPlan): string {
  const before = preview.metric === 'hero-scale-percent'
    ? `${preview.beforeValue}%`
    : `${preview.beforeValue}`;
  const after = preview.metric === 'hero-scale-percent'
    ? `${preview.afterValue}%`
    : `${preview.afterValue}`;
  const label = preview.metric === 'weapon-tier'
    ? '神兵'
    : preview.metric === 'hero-scale-percent'
      ? '体型'
      : preview.metric === 'squad-count'
        ? '军势'
        : preview.metric === 'cart-tier'
          ? '载具'
          : '界域';
  return `${label}  ${before} → ${after}`;
}

function drawGrowthPreview(g: Graphics, preview: GrowthPreviewPlan): void {
  const y = 20;
  drawGrowthSilhouette(g, preview, -52, y, preview.beforeValue, false);
  drawGrowthSilhouette(g, preview, 52, y, preview.afterValue, true);

  g.strokeColor = UI_COLORS.gold;
  g.fillColor = UI_COLORS.gold;
  g.lineWidth = 5;
  g.moveTo(-14, y);
  g.lineTo(15, y);
  g.stroke();
  g.moveTo(17, y);
  g.lineTo(7, y + 8);
  g.lineTo(7, y - 8);
  g.close();
  g.fill();

  drawEffectiveTargetIcon(g, preview.effectiveAgainst, -62, -104);
  drawOpportunityCostIcon(g, preview.opportunityCost, 62, -104);
}

function drawGrowthSelectionAcceptance(
  g: Graphics,
  cardX: number,
  acceptanceProgress: number,
  reducedMotion: boolean,
): void {
  g.clear();
  const closure = reducedMotion
    ? 1
    : Math.max(0.15, Math.min(1, 1 - acceptanceProgress));
  const badgeX = cardX + 132;
  const badgeY = 132;
  g.strokeColor = UI_COLORS.gold;
  g.lineWidth = 7;
  g.arc(
    badgeX,
    badgeY,
    20,
    -Math.PI / 2,
    -Math.PI / 2 + Math.PI * 2 * closure,
    false,
  );
  g.stroke();
  if (closure < 0.7) return;
  g.moveTo(badgeX - 9, badgeY);
  g.lineTo(badgeX - 2, badgeY - 7);
  g.lineTo(badgeX + 11, badgeY + 8);
  g.stroke();
}

function drawGrowthSilhouette(
  g: Graphics,
  preview: GrowthPreviewPlan,
  x: number,
  y: number,
  value: number,
  after: boolean,
): void {
  g.strokeColor = after ? UI_COLORS.gold : new Color(159, 181, 186, 225);
  g.fillColor = after ? new Color(245, 197, 79, 190) : new Color(101, 126, 132, 190);
  g.lineWidth = after ? 4 : 3;
  if (preview.metric === 'weapon-tier') {
    const length = 20 + value * 4;
    g.moveTo(x - length * 0.45, y - length * 0.45);
    g.lineTo(x + length * 0.45, y + length * 0.45);
    g.stroke();
    g.moveTo(x + length * 0.28, y + length * 0.56);
    g.lineTo(x + length * 0.58, y + length * 0.26);
    g.lineTo(x + length * 0.45, y + length * 0.45);
    g.close();
    g.fill();
    return;
  }
  if (preview.metric === 'hero-scale-percent') {
    const radius = 13 * Math.max(0.8, value / 100);
    g.circle(x, y + radius * 0.55, radius * 0.45);
    g.fill();
    g.ellipse(x, y - radius * 0.35, radius * 1.35, radius * 1.05);
    g.fill();
    return;
  }
  if (preview.metric === 'squad-count') {
    const dots = Math.max(1, Math.min(8, Math.ceil(value / 2)));
    for (let index = 0; index < dots; index += 1) {
      const column = index % 4;
      const row = Math.floor(index / 4);
      g.circle(x + (column - 1.5) * 10, y + (0.5 - row) * 13, 4.5);
      g.fill();
    }
    return;
  }
  if (preview.metric === 'cart-tier') {
    const width = 24 + value * 7;
    g.roundRect(x - width / 2, y - 7, width, 18, 4);
    g.fill();
    g.circle(x - width * 0.28, y - 12, 5);
    g.circle(x + width * 0.28, y - 12, 5);
    g.fill();
    if (value > 0) {
      g.moveTo(x, y + 20);
      g.lineTo(x + 10, y + 7);
      g.lineTo(x - 10, y + 7);
      g.close();
      g.fill();
    }
    return;
  }
  const radius = 14 + Math.max(0, value - 180) * 0.08;
  g.circle(x, y, radius);
  g.stroke();
  g.rect(x - 8, y - 9, 16, 18);
  g.fill();
}

function drawEffectiveTargetIcon(
  g: Graphics,
  target: GrowthEffectiveTarget,
  x: number,
  y: number,
): void {
  g.strokeColor = UI_COLORS.green;
  g.fillColor = new Color(91, 186, 92, 185);
  g.lineWidth = 3;
  g.circle(x, y, 24);
  g.stroke();
  if (target === 'elite') {
    g.moveTo(x, y + 14);
    g.lineTo(x + 12, y);
    g.lineTo(x, y - 14);
    g.lineTo(x - 12, y);
    g.close();
    g.fill();
  } else if (target === 'boss') {
    g.circle(x, y - 1, 11);
    g.fill();
    g.moveTo(x - 9, y + 8);
    g.lineTo(x - 18, y + 17);
    g.lineTo(x - 4, y + 13);
    g.moveTo(x + 9, y + 8);
    g.lineTo(x + 18, y + 17);
    g.lineTo(x + 4, y + 13);
    g.stroke();
  } else if (target === 'swarm') {
    for (const [dx, dy] of [[0, 9], [-10, -7], [10, -7]] as const) {
      g.circle(x + dx, y + dy, 6);
      g.fill();
    }
  } else if (target === 'resource') {
    const size = 11;
    g.moveTo(x - size + 4, y + size);
    g.lineTo(x + size, y + size);
    g.lineTo(x + size, y - size + 4);
    g.lineTo(x + size - 4, y - size);
    g.lineTo(x - size, y - size);
    g.lineTo(x - size, y + size - 4);
    g.close();
    g.fill();
  } else {
    g.rect(x - 11, y - 12, 22, 20);
    g.fill();
    g.moveTo(x - 15, y + 8);
    g.lineTo(x, y + 17);
    g.lineTo(x + 15, y + 8);
    g.close();
    g.fill();
  }
}

function drawOpportunityCostIcon(
  g: Graphics,
  cost: GrowthOpportunityCost,
  x: number,
  y: number,
): void {
  g.strokeColor = UI_COLORS.soul;
  g.fillColor = new Color(171, 92, 214, 145);
  g.lineWidth = 3;
  g.circle(x, y, 24);
  g.stroke();
  if (cost === 'defense') {
    g.moveTo(x, y + 14);
    g.lineTo(x + 12, y + 7);
    g.lineTo(x + 9, y - 10);
    g.lineTo(x, y - 16);
    g.lineTo(x - 9, y - 10);
    g.lineTo(x - 12, y + 7);
    g.close();
    g.fill();
  } else if (cost === 'range') {
    g.circle(x, y, 13);
    g.stroke();
    g.circle(x, y, 5);
    g.stroke();
  } else if (cost === 'hero') {
    g.circle(x, y + 8, 7);
    g.fill();
    g.ellipse(x, y - 8, 22, 13);
    g.fill();
  } else if (cost === 'immediate-combat') {
    g.moveTo(x + 3, y + 16);
    g.lineTo(x - 10, y + 1);
    g.lineTo(x, y + 1);
    g.lineTo(x - 4, y - 16);
    g.lineTo(x + 11, y + 4);
    g.lineTo(x + 2, y + 4);
    g.close();
    g.fill();
  } else {
    g.moveTo(x - 14, y - 7);
    g.lineTo(x + 6, y - 7);
    g.lineTo(x + 6, y - 15);
    g.lineTo(x + 18, y);
    g.lineTo(x + 6, y + 15);
    g.lineTo(x + 6, y + 7);
    g.lineTo(x - 14, y + 7);
    g.close();
    g.fill();
  }

  g.strokeColor = UI_COLORS.outline;
  g.lineWidth = 4;
  g.moveTo(x - 17, y + 17);
  g.lineTo(x + 17, y - 17);
  g.stroke();
}
