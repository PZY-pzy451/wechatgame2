import { Color, Graphics, Node } from 'cc';
import type { SpriteFrame } from 'cc';

import {
  createReadableFormationAnchors,
  positionActorOutsideHome,
  positionFormationOutsideHome,
} from '../army/SquadFormation';
import type { MonsterArchetype } from '../ai/MonsterBrain';
import { MatchPhase } from '../battle/MatchPhase';
import {
  planBuildFeedback,
  type BuildFeedbackPlan,
} from '../domain/BuildFeedbackPlanner';
import { planCorePresentation } from '../domain/CorePresentationPlanner';
import {
  planMonsterCombatCue,
  type MonsterCombatCuePlan,
} from '../domain/CombatCuePlanner';
import type { GrowthRoute } from '../domain/GrowthRules';
import { planFtueCue, type FtueCue } from '../domain/FtueCuePlanner';
import { planHeroProgressionAppearance } from '../domain/HeroProgressionPresentation';
import { divineWeaponProfile } from '../domain/DivineWeaponRules';
import {
  planRegionArt,
  planResourceEcology,
  type RegionVisualZone,
  type ThreatGateVisual,
} from '../domain/RegionArtPlanner';
import {
  planTargetCues,
  type TargetCuePlan,
} from '../domain/TargetCuePlanner';
import type {
  LocalBuildingSnapshot,
  LocalMatchSnapshot,
  LocalMonsterSnapshot,
  LocalPlayerSnapshot,
  LocalResourceSnapshot,
  TeamId,
} from '../simulation/LocalMatchSimulation';
import { BattleHud } from '../ui/BattleHud';
import {
  createAccessibilitySettings,
  type AccessibilitySettings,
} from '../ui/AccessibilitySettings';
import { ResultPanel } from '../ui/ResultPanel';
import { CocosNodePool, setNodeActive } from './CocosNodePool';
import {
  ActorPresenter,
  type ArtMode,
  type SpritePoolCounts,
  type SquadPresentationState,
} from './art/ActorPresenter';
import { sortedStringSet } from './art/ActorArtCoverage';
import type { RuntimeArtCatalog } from './art/RuntimeArtCatalog';
import {
  StaticWorldPresenter,
  type StaticWorldPresentationResult,
} from './art/StaticWorldPresenter';
import { CarryPresenter } from './resource/CarryPresenter';
import { BuildFundingPresenter } from './resource/BuildFundingPresenter';
import { ResourceTokenPresenter } from './resource/ResourceTokenPresenter';
import { ResourceNodePresenter } from './resource/ResourceNodePresenter';
import { VisualEventBridge } from './resource/VisualEventBridge';
import { createLayer, UI_COLORS } from './UiKit';
import {
  createThreatArrowTriangle,
  createThreatWarningBeacons,
  threatSilhouetteStyle,
} from './ThreatWarningLayout';

export interface BattleViewCallbacks {
  readonly chooseGrowth: (route: GrowthRoute) => void;
  readonly activateSkill: () => void;
  readonly requestRetreat: () => void;
  readonly restart: () => void;
  readonly accessibilityChanged?: (settings: AccessibilitySettings) => void;
  readonly accessibility?: Partial<AccessibilitySettings>;
  readonly openSettingsInitially?: boolean;
}

export class BattleView {
  public readonly root: Node;
  public readonly hud: BattleHud;
  private readonly world: Node;
  private readonly staticGroundLayer: Node;
  private readonly staticArtLayer: Node;
  private readonly worldGraphics: Graphics;
  private readonly combatCueGraphics: Graphics;
  private readonly targetCueGraphics: Graphics;
  private readonly heroOverlayGraphics: Graphics;
  private readonly monsterPool: CocosNodePool<Node>;
  private readonly squadPool: CocosNodePool<Node>;
  private readonly monsterFallback: LocalMonsterSnapshot[] = [];
  private readonly squadData: SquadPresentationState[] = [];
  private readonly squadFallback: SquadPresentationState[] = [];
  private readonly visualEventBridge = new VisualEventBridge();
  private readonly resourceNodePresenter = new ResourceNodePresenter();
  private readonly carryPresenter = new CarryPresenter();
  private readonly buildFundingPresenter = new BuildFundingPresenter();
  private readonly resourceTokenPresenter: ResourceTokenPresenter;
  private accessibility: AccessibilitySettings;
  private resultPanel: ResultPanel | null = null;
  private actorPresenter: ActorPresenter | null = null;
  private staticWorldPresenter: StaticWorldPresenter | null = null;
  private lastEventSerial = 0;
  private pulseSeconds = 0;
  private presentationNow = 0;

  public constructor(parent: Node, private readonly callbacks: BattleViewCallbacks) {
    this.accessibility = createAccessibilitySettings(callbacks.accessibility);
    this.root = createLayer(parent, 'BattleView');
    this.world = createLayer(this.root, 'World');
    this.staticGroundLayer = createLayer(this.world, 'StaticGround');
    const worldGraphicsLayer = createLayer(this.world, 'WorldGraphics');
    this.worldGraphics = worldGraphicsLayer.addComponent(Graphics);
    this.staticArtLayer = createLayer(this.world, 'StaticArt');
    this.combatCueGraphics = createLayer(this.world, 'CombatCues').addComponent(Graphics);
    this.targetCueGraphics = createLayer(this.world, 'TargetCues').addComponent(Graphics);
    this.heroOverlayGraphics = createLayer(this.world, 'HeroProgressionOverlays').addComponent(Graphics);
    this.resourceTokenPresenter = new ResourceTokenPresenter(this.world);
    this.monsterPool = new CocosNodePool(
      () => this.createPooledGraphicsNode('MonsterVisual'),
      setNodeActive,
      (node) => node.destroy(),
    );
    this.squadPool = new CocosNodePool(
      () => this.createPooledGraphicsNode('SquadMemberVisual'),
      setNodeActive,
      (node) => node.destroy(),
    );
    this.hud = new BattleHud(this.root, {
      chooseGrowth: callbacks.chooseGrowth,
      activateSkill: callbacks.activateSkill,
      requestRetreat: callbacks.requestRetreat,
      updateAccessibility: (settings) => {
        this.setAccessibility(settings);
        this.callbacks.accessibilityChanged?.(settings);
      },
      accessibility: this.accessibility,
      openSettingsInitially: callbacks.openSettingsInitially,
    });
  }

  public render(snapshot: LocalMatchSnapshot, deltaSeconds = 0): void {
    this.presentationNow = Math.max(snapshot.elapsedSeconds, this.presentationNow + deltaSeconds);
    this.pulseSeconds += deltaSeconds;
    const newestSerial = snapshot.events[snapshot.events.length - 1]?.serial ?? 0;
    if (newestSerial > this.lastEventSerial) {
      this.pulseSeconds = 0;
      this.lastEventSerial = newestSerial;
    }
    const squads = this.buildSquadPresentation(snapshot);
    const staticPresentation = this.staticWorldPresenter?.render(snapshot);
    const presentation = this.actorPresenter?.render(snapshot, squads);
    this.drawWorld(snapshot, presentation?.heroTeamIds, staticPresentation);
    this.drawCombatCues(snapshot);
    this.drawTargetCues(snapshot);
    this.renderMonsters(snapshot.monsters, presentation?.monsterIds);
    this.renderSquads(squads, presentation?.squadIds);
    this.drawHeroProgressionOverlays(snapshot);
    const visualCues = this.visualEventBridge.consume(snapshot, this.presentationNow);
    this.resourceTokenPresenter.render(
      visualCues,
      this.presentationNow,
      this.effectsReduced,
    );
    this.hud.render(snapshot);
    if (snapshot.winnerId !== null && this.resultPanel === null) {
      this.resultPanel = new ResultPanel(this.root, snapshot, this.callbacks.restart);
    }
  }

  public get pooledNodeCounts(): {
    readonly monster: number;
    readonly squad: number;
    readonly resourceToken: number;
    readonly visualCue: number;
    readonly staticSprite: number;
  } {
    return {
      monster: this.monsterPool.createdCount,
      squad: this.squadPool.createdCount,
      resourceToken: this.resourceTokenPresenter.createdCount,
      visualCue: this.visualEventBridge.activeCueCount,
      staticSprite: this.staticWorldPresenter?.createdCount ?? 0,
    };
  }

  public get spritePoolCounts(): SpritePoolCounts {
    return this.actorPresenter?.poolCounts ?? { hero: 0, monster: 0, squad: 0 };
  }

  public get artMode(): ArtMode {
    const actorMode = this.actorPresenter?.mode ?? 'graybox';
    if (actorMode === 'full') return 'full';
    if (actorMode === 'hybrid') return 'hybrid';
    if (actorMode === 'partial' || this.staticWorldPresenter !== null) return 'partial';
    return 'graybox';
  }

  public get animationFallbacks(): readonly string[] {
    return this.actorPresenter === null
      ? []
      : sortedStringSet(this.actorPresenter.animationFallbacks);
  }

  public get animationHybrids(): readonly string[] {
    return this.actorPresenter === null
      ? []
      : sortedStringSet(this.actorPresenter.animationHybrids);
  }

  public setArtCatalog(catalog: RuntimeArtCatalog<SpriteFrame>): void {
    this.actorPresenter?.destroy();
    this.staticWorldPresenter?.destroy();
    this.staticWorldPresenter = new StaticWorldPresenter(
      this.staticGroundLayer,
      this.staticArtLayer,
      catalog,
    );
    this.actorPresenter = new ActorPresenter(
      this.world,
      catalog,
      this.effectsReduced,
    );
  }

  public setAccessibility(settings: AccessibilitySettings): void {
    this.accessibility = createAccessibilitySettings(settings);
    this.hud.setAccessibility(this.accessibility);
    this.actorPresenter?.setReducedMotion(this.effectsReduced);
  }

  public destroy(): void {
    this.monsterPool.destroy();
    this.squadPool.destroy();
    this.actorPresenter?.destroy();
    this.staticWorldPresenter?.destroy();
    this.resourceTokenPresenter.destroy();
    this.visualEventBridge.clear();
    this.hud.destroy();
    this.resultPanel?.destroy();
    this.root.destroy();
  }

  private drawWorld(
    snapshot: LocalMatchSnapshot,
    spriteHeroTeamIds?: ReadonlySet<TeamId>,
    staticPresentation?: StaticWorldPresentationResult,
  ): void {
    const g = this.worldGraphics;
    g.clear();
    if (!(staticPresentation?.groundPresented ?? false)) {
      g.fillColor = new Color(19, 34, 30, 255);
      g.rect(-640, -360, 1280, 720);
      g.fill();

      g.fillColor = new Color(71, 111, 66, 255);
      g.roundRect(-606, -278, 1212, 528, 34);
      g.fill();
      g.lineWidth = 6;
      g.strokeColor = new Color(39, 71, 49, 255);
      g.roundRect(-606, -278, 1212, 528, 34);
      g.stroke();
    }

    this.drawRegionArt(g, snapshot);

    g.strokeColor = new Color(169, 133, 70, 125);
    g.lineWidth = 54;
    g.moveTo(-500, -160);
    g.bezierCurveTo(-260, -130, -180, 20, 0, 0);
    g.bezierCurveTo(180, -20, 260, 130, 500, 160);
    g.stroke();
    if (snapshot.teamIds.length === 4) {
      g.moveTo(-500, 160);
      g.bezierCurveTo(-260, 130, -180, -20, 0, 0);
      g.bezierCurveTo(180, 20, 260, -130, 500, -160);
      g.stroke();
    }

    if (!(staticPresentation?.centerPresented ?? false)) this.drawCenterObjective(g, snapshot);
    for (const teamId of snapshot.teamIds) {
      this.drawTerritory(g, snapshot.players[teamId], teamColor(teamId));
      this.drawCoreGrowthAccent(
        g,
        snapshot.players[teamId],
        teamColor(teamId),
        teamAccent(teamId),
      );
    }

    for (const resource of snapshot.resources) {
      this.drawResourceEcology(g, resource);
      this.resourceNodePresenter.drawCatchupRing(
        g,
        resource,
        snapshot.players.blue.catchupActive,
      );
      if (!(staticPresentation?.resourceIds.has(resource.id) ?? false)) {
        this.resourceNodePresenter.draw(g, resource);
      }
    }

    for (const teamId of snapshot.teamIds) {
      if (!(staticPresentation?.coreTeamIds.has(teamId) ?? false)) {
        this.drawCore(g, snapshot.players[teamId], teamColor(teamId), teamAccent(teamId));
      }
    }
    const ftueCue = this.planFtueCue(snapshot);
    for (const building of snapshot.buildings) {
      const feedback = planBuildFeedback({
        buildingId: building.id,
        isOwned: building.teamId === 'blue',
        isPreferred: building.buildingType === snapshot.players.blue.buildPriority,
        isDelayed: snapshot.players.blue.delayedBuildTypes.includes(building.buildingType),
        phase: building.phase,
        level: building.level,
        progressRatio: building.progressRatio,
        ftueCue,
        events: snapshot.events,
        nowSeconds: snapshot.elapsedSeconds,
      });
      if (!(staticPresentation?.buildingIds.has(building.id) ?? false)) {
        this.drawBuilding(g, building);
      }
      this.buildFundingPresenter.draw(g, building, feedback.constructionStage);
      this.drawBuildingHealth(g, building);
      this.drawBuildPriorityBeacon(g, building, feedback);
    }
    const bluePresentationPosition = positionActorOutsideHome(
      snapshot.players.blue.position,
      snapshot.players.blue.homePosition,
      76,
    );
    this.drawFtueCue(g, bluePresentationPosition, ftueCue);
    this.drawRecoveryObjective(g, snapshot, bluePresentationPosition);
    for (const teamId of snapshot.teamIds) {
      this.drawPlayer(
        g,
        snapshot.players[teamId],
        teamColor(teamId),
        teamAccent(teamId),
        spriteHeroTeamIds?.has(teamId) ?? false,
      );
    }

    const blue = snapshot.players.blue;
    const carried = blue.carried.material + blue.carried.soul;
    const interactionColor = carried > 0 ? UI_COLORS.gold : new Color(228, 245, 232, 130);
    g.strokeColor = interactionColor;
    g.lineWidth = 3;
    const interactionPulse = this.effectsReduced ? 0 : Math.sin(snapshot.elapsedSeconds * 4) * 3;
    g.circle(bluePresentationPosition.x, bluePresentationPosition.y, 49 + interactionPulse);
    g.stroke();

    if (snapshot.match.phase === MatchPhase.Warning) this.drawThreatWarning(g, snapshot);
  }

  private drawRegionArt(g: Graphics, snapshot: LocalMatchSnapshot): void {
    const plan = planRegionArt({
      homes: snapshot.teamIds.map((teamId) => snapshot.players[teamId].homePosition),
      resources: snapshot.resources
        .filter((resource) => resource.sourceKind === 'world')
        .map((resource) => resource.position),
      threatDirections: snapshot.incomingWave?.directions ?? [],
    });
    for (const zone of plan.zones) this.drawRegionZone(g, zone);
    for (const gate of plan.threatGates) this.drawThreatGate(g, gate);
  }

  private drawRegionZone(g: Graphics, zone: RegionVisualZone): void {
    const { x, y } = zone.position;
    if (zone.kind === 'safe-home') {
      g.fillColor = new Color(42, 111, 92, 38);
      g.strokeColor = new Color(83, 161, 126, 84);
      g.lineWidth = 3;
      g.ellipse(x, y, zone.radiusX * 2, zone.radiusY * 2);
      g.fill();
      g.stroke();
      return;
    }
    if (zone.kind === 'resource-ecosystem') {
      g.fillColor = new Color(139, 119, 47, 24);
      g.strokeColor = new Color(183, 151, 61, 48);
      g.lineWidth = 2;
      g.ellipse(x, y, zone.radiusX * 2, zone.radiusY * 2);
      g.fill();
      g.stroke();
      return;
    }
    g.fillColor = new Color(52, 89, 108, 42);
    g.strokeColor = new Color(245, 197, 79, 105);
    g.lineWidth = 5;
    g.ellipse(x, y, zone.radiusX * 2, zone.radiusY * 2);
    g.fill();
    g.stroke();
    g.lineWidth = 2;
    g.ellipse(x, y, zone.radiusX * 1.65, zone.radiusY * 1.65);
    g.stroke();
  }

  private drawThreatGate(g: Graphics, gate: ThreatGateVisual): void {
    const dx = Math.cos(gate.rotationRadians);
    const dy = Math.sin(gate.rotationRadians);
    const sideX = -dy;
    const sideY = dx;
    const { x, y } = gate.position;
    g.fillColor = new Color(117, 42, 127, 115);
    g.strokeColor = new Color(203, 83, 191, 205);
    g.lineWidth = 5;
    g.moveTo(x + sideX * 52, y + sideY * 52);
    g.lineTo(x + dx * 56 + sideX * 25, y + dy * 56 + sideY * 25);
    g.lineTo(x + dx * 86, y + dy * 86);
    g.lineTo(x + dx * 56 - sideX * 25, y + dy * 56 - sideY * 25);
    g.lineTo(x - sideX * 52, y - sideY * 52);
    g.close();
    g.fill();
    g.stroke();
    g.fillColor = new Color(230, 103, 198, 230);
    g.moveTo(x + dx * 18, y + dy * 18);
    g.lineTo(x - dx * 12 + sideX * 12, y - dy * 12 + sideY * 12);
    g.lineTo(x - dx * 12 - sideX * 12, y - dy * 12 - sideY * 12);
    g.close();
    g.fill();
  }

  private drawResourceEcology(g: Graphics, resource: LocalResourceSnapshot): void {
    const ecology = planResourceEcology(resource.remaining, resource.maxAmount);
    const { x, y } = resource.position;
    const color = resource.type === 'material' ? UI_COLORS.green : UI_COLORS.soul;
    g.fillColor = new Color(color.r, color.g, color.b, ecology.auraAlpha);
    g.ellipse(x, y - 5, 86, 49);
    g.fill();
    for (let index = 0; index < ecology.satelliteCount; index += 1) {
      const angle = (index / Math.max(1, ecology.satelliteCount)) * Math.PI * 2;
      const satelliteX = x + Math.cos(angle) * 35;
      const satelliteY = y - 4 + Math.sin(angle) * 19;
      g.fillColor = new Color(color.r, color.g, color.b, 185);
      if (resource.type === 'material') {
        g.moveTo(satelliteX, satelliteY + 5);
        g.lineTo(satelliteX + 5, satelliteY);
        g.lineTo(satelliteX, satelliteY - 5);
        g.lineTo(satelliteX - 5, satelliteY);
        g.close();
        g.fill();
      } else {
        g.circle(satelliteX, satelliteY, 3.5);
        g.fill();
      }
    }
    if (ecology.crackCount > 0) {
      g.strokeColor = new Color(89, 61, 49, 190);
      g.lineWidth = 2;
      for (let index = 0; index < ecology.crackCount; index += 1) {
        const angle = (index / ecology.crackCount) * Math.PI * 2 + 0.35;
        const startX = x + Math.cos(angle) * 12;
        const startY = y - 5 + Math.sin(angle) * 7;
        g.moveTo(startX, startY);
        g.lineTo(startX + Math.cos(angle) * 12 - Math.sin(angle) * 4, startY + Math.sin(angle) * 7 + Math.cos(angle) * 4);
        g.lineTo(startX + Math.cos(angle) * 22, startY + Math.sin(angle) * 13);
        g.stroke();
      }
    }
  }

  private planFtueCue(snapshot: LocalMatchSnapshot): FtueCue | null {
    const blue = snapshot.players.blue;
    return planFtueCue({
      elapsedSeconds: snapshot.elapsedSeconds,
      player: {
        position: blue.position,
        homePosition: blue.homePosition,
        carriedMaterial: blue.carried.material,
        carriedSoul: blue.carried.soul,
        preferredBuildingType: blue.buildPriority,
      },
      milestones: snapshot.playtestTelemetry.milestones.blue,
      resources: snapshot.resources,
      buildings: snapshot.buildings,
    });
  }

  private drawFtueCue(
    g: Graphics,
    playerPosition: LocalPlayerSnapshot['position'],
    cue: FtueCue | null,
  ): void {
    if (cue === null) return;

    const dx = cue.target.x - playerPosition.x;
    const dy = cue.target.y - playerPosition.y;
    const length = Math.hypot(dx, dy);
    const color = ftueColor(cue);
    const pulse = this.effectsReduced ? 0 : Math.sin(this.presentationNow * 5) * 4;
    g.strokeColor = color;
    g.lineWidth = 5;
    g.circle(cue.target.x, cue.target.y, 31 + pulse);
    g.stroke();
    g.lineWidth = 2;
    g.circle(cue.target.x, cue.target.y, 42 + pulse);
    g.stroke();
    if (length < 72) return;

    const ux = dx / length;
    const uy = dy / length;
    const startX = playerPosition.x + ux * 54;
    const startY = playerPosition.y + uy * 54;
    const endX = cue.target.x - ux * 48;
    const endY = cue.target.y - uy * 48;
    g.lineWidth = 7;
    g.moveTo(startX, startY);
    g.lineTo(endX, endY);
    g.stroke();

    const sideX = -uy;
    const sideY = ux;
    g.fillColor = color;
    g.moveTo(cue.target.x - ux * 30, cue.target.y - uy * 30);
    g.lineTo(cue.target.x - ux * 58 + sideX * 16, cue.target.y - uy * 58 + sideY * 16);
    g.lineTo(cue.target.x - ux * 58 - sideX * 16, cue.target.y - uy * 58 - sideY * 16);
    g.close();
    g.fill();
  }

  private drawRecoveryObjective(
    g: Graphics,
    snapshot: LocalMatchSnapshot,
    playerPosition: LocalPlayerSnapshot['position'],
  ): void {
    const objective = snapshot.players.blue.recoveryObjective;
    if (objective === null) return;
    const { x, y } = objective.position;
    const pulse = this.effectsReduced ? 0 : Math.sin(this.presentationNow * 6) * 3;
    g.strokeColor = new Color(78, 218, 224, 235);
    g.fillColor = new Color(78, 218, 224, 215);
    g.lineWidth = 4;
    g.circle(x, y, 34 + pulse);
    g.stroke();
    g.lineWidth = 2;
    g.circle(x, y, 43 + pulse);
    g.stroke();
    g.moveTo(x - 9, y + 10);
    g.lineTo(x, y + 18);
    g.lineTo(x + 9, y + 10);
    g.lineTo(x + 6, y - 12);
    g.lineTo(x - 6, y - 12);
    g.close();
    g.fill();

    const dx = x - playerPosition.x;
    const dy = y - playerPosition.y;
    const length = Math.hypot(dx, dy);
    if (length <= 78) return;
    const ux = dx / length;
    const uy = dy / length;
    g.lineWidth = 3;
    g.moveTo(playerPosition.x + ux * 48, playerPosition.y + uy * 48);
    g.lineTo(x - ux * 52, y - uy * 52);
    g.stroke();
    const tipX = x - ux * 46;
    const tipY = y - uy * 46;
    g.moveTo(tipX, tipY);
    g.lineTo(tipX - ux * 14 - uy * 7, tipY - uy * 14 + ux * 7);
    g.lineTo(tipX - ux * 14 + uy * 7, tipY - uy * 14 - ux * 7);
    g.close();
    g.fill();
  }

  private drawThreatWarning(g: Graphics, snapshot: LocalMatchSnapshot): void {
    if (snapshot.incomingWave === null) return;
    const beacons = createThreatWarningBeacons(
      snapshot.incomingWave.directions,
      snapshot.elapsedSeconds,
      this.effectsReduced,
    );
    for (const beacon of beacons) {
      const perpendicularX = -beacon.inwardY;
      const perpendicularY = beacon.inwardX;
      const archetypes = snapshot.incomingWave.featuredArchetypes;
      for (let index = 0; index < archetypes.length; index += 1) {
        const offset = (index - (archetypes.length - 1) / 2) * 38;
        const iconX = beacon.x + perpendicularX * offset;
        const iconY = beacon.y + perpendicularY * offset;
        this.drawThreatSilhouette(g, iconX, iconY, archetypes[index], beacon.pulseScale);
      }
      const [tip, left, right] = createThreatArrowTriangle(beacon);
      g.fillColor = new Color(230, 46, 61, 235);
      g.moveTo(tip.x, tip.y);
      g.lineTo(left.x, left.y);
      g.lineTo(right.x, right.y);
      g.close();
      g.fill();
      g.strokeColor = new Color(255, 205, 87, 230);
      g.lineWidth = 3;
      g.moveTo(tip.x, tip.y);
      g.lineTo(left.x, left.y);
      g.lineTo(right.x, right.y);
      g.close();
      g.stroke();
    }
  }

  private drawThreatSilhouette(
    g: Graphics,
    x: number,
    y: number,
    archetype: MonsterArchetype,
    pulseScale: number,
  ): void {
    const style = threatSilhouetteStyle(archetype);
    const scale = style.scale * pulseScale;
    g.fillColor = new Color(39, 14, 48, 240);
    g.strokeColor = new Color(255, 205, 87, 235);
    g.lineWidth = archetype === 'boss' ? 4 : 3;
    g.circle(x, y, 21 * scale);
    g.fill();
    g.circle(x, y, 21 * scale);
    g.stroke();
    g.fillColor = new Color(195, 67, 177, 255);
    if (style.shape === 'slab') {
      g.roundRect(x - 13 * scale, y - 9 * scale, 26 * scale, 18 * scale, 4 * scale);
      g.fill();
      g.fillColor = new Color(91, 48, 95, 255);
      g.rect(x - 9 * scale, y + 6 * scale, 18 * scale, 6 * scale);
      g.fill();
      return;
    }
    if (style.shape === 'shield') {
      g.moveTo(x, y + 14 * scale);
      g.lineTo(x + 13 * scale, y + 5 * scale);
      g.lineTo(x + 9 * scale, y - 13 * scale);
      g.lineTo(x, y - 18 * scale);
      g.lineTo(x - 9 * scale, y - 13 * scale);
      g.lineTo(x - 13 * scale, y + 5 * scale);
      g.close();
      g.fill();
      return;
    }
    g.circle(x, y - 2 * scale, 10 * scale);
    g.fill();
    if (style.shape === 'nozzle') {
      g.fillColor = new Color(255, 115, 199, 255);
      g.roundRect(x + 6 * scale, y, 13 * scale, 6 * scale, 3 * scale);
      g.fill();
      return;
    }
    const hornHeight = style.shape === 'crown' ? 18 : 12;
    const hornSpread = style.shape === 'crown' ? 13 : 9;
    for (const sign of [-1, 1]) {
      g.moveTo(x + sign * 4 * scale, y + 5 * scale);
      g.lineTo(x + sign * hornSpread * scale, y + hornHeight * scale);
      g.lineTo(x + sign * 10 * scale, y + 2 * scale);
      g.close();
      g.fill();
    }
  }

  private drawCenterObjective(g: Graphics, snapshot: LocalMatchSnapshot): void {
    const ownerColor = snapshot.centerObjectiveOwnerId === null
      ? UI_COLORS.gold
      : teamColor(snapshot.centerObjectiveOwnerId);
    g.fillColor = new Color(120, 91, 49, 255);
    g.circle(0, 0, 78);
    g.fill();
    g.strokeColor = ownerColor;
    g.lineWidth = snapshot.match.phase === MatchPhase.FinalCollapse ? 8 : 3;
    g.circle(0, 0, snapshot.match.phase === MatchPhase.FinalCollapse ? 88 : 78);
    g.stroke();
    if (snapshot.centerCaptureTeamId !== null && snapshot.centerCaptureProgress > 0) {
      g.strokeColor = teamColor(snapshot.centerCaptureTeamId);
      g.lineWidth = 12;
      g.arc(
        0,
        0,
        98,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * snapshot.centerCaptureProgress,
        false,
      );
      g.stroke();
    }
    g.fillColor = ownerColor;
    g.moveTo(0, 38);
    g.lineTo(28, 0);
    g.lineTo(0, -38);
    g.lineTo(-28, 0);
    g.close();
    g.fill();
  }

  private drawTerritory(g: Graphics, player: LocalPlayerSnapshot, color: Color): void {
    const radius = player.growth.territoryRadius * 0.58;
    const plan = planCorePresentation(player.growth.baseTier);
    g.strokeColor = new Color(color.r, color.g, color.b, 125);
    g.lineWidth = plan.territoryLineWidth;
    g.circle(player.homePosition.x, player.homePosition.y, radius);
    g.stroke();
  }

  private drawCoreGrowthAccent(
    g: Graphics,
    player: LocalPlayerSnapshot,
    color: Color,
    accent: Color,
  ): void {
    const { x, y } = player.homePosition;
    const plan = planCorePresentation(player.growth.baseTier);
    if (plan.glowRadius > 0) {
      g.fillColor = new Color(accent.r, accent.g, accent.b, plan.glowAlpha);
      g.circle(x, y, plan.glowRadius);
      g.fill();
      g.strokeColor = new Color(accent.r, accent.g, accent.b, plan.glowAlpha + 42);
      g.lineWidth = plan.tier === 3 ? 5 : 3;
      g.circle(x, y, plan.glowRadius + 8);
      g.stroke();
    }

    for (let index = 0; index < plan.bannerCount; index += 1) {
      const spread = plan.bannerCount === 1 ? -0.42 : (index - 1) * 0.46;
      const poleX = x + plan.coreWidth * spread;
      const poleBottom = y + plan.coreHeight * 0.04;
      const poleTop = poleBottom + 34 + plan.tier * 4;
      g.strokeColor = new Color(67, 49, 33, 255);
      g.lineWidth = 4;
      g.moveTo(poleX, poleBottom);
      g.lineTo(poleX, poleTop);
      g.stroke();
      g.fillColor = color;
      g.moveTo(poleX, poleTop);
      g.lineTo(poleX + 20, poleTop - 7);
      g.lineTo(poleX, poleTop - 15);
      g.close();
      g.fill();
    }
  }

  private drawCombatCues(snapshot: LocalMatchSnapshot): void {
    const g = this.combatCueGraphics;
    g.clear();
    for (const monster of snapshot.monsters) {
      if (monster.hp <= 0) continue;
      const target = this.monsterTargetPosition(snapshot, monster);
      const cue = planMonsterCombatCue({
        archetype: monster.archetype,
        actionState: monster.actionState,
        elapsedSeconds: snapshot.elapsedSeconds - monster.actionStartedAt,
        source: monster.position,
        target,
        targetKind: monster.targetKind,
        reducedMotion: this.accessibility.reducedMotion,
        lowQuality: this.accessibility.lowQuality,
      });
      if (cue !== null) this.drawCombatCue(g, cue, monster.archetype === 'boss');
    }
  }

  private drawTargetCues(snapshot: LocalMatchSnapshot): void {
    const g = this.targetCueGraphics;
    g.clear();
    const cues = planTargetCues({
      players: snapshot.teamIds.map((teamId) => {
        const player = snapshot.players[teamId];
        return {
          id: player.id,
          position: positionActorOutsideHome(player.position, player.homePosition, 76),
          homePosition: player.homePosition,
          eliminated: player.eliminated,
          respawnRemaining: player.respawnRemaining,
          combatTargetId: player.combatTargetId,
          botIntentTargetId: player.botIntentTargetId,
        };
      }),
      monsters: snapshot.monsters,
      buildings: snapshot.buildings,
    }, 'blue');
    for (const cue of cues) this.drawTargetCue(g, cue, snapshot.elapsedSeconds);
  }

  private drawTargetCue(g: Graphics, cue: TargetCuePlan, elapsedSeconds: number): void {
    const pulse = this.effectsReduced ? 0 : Math.sin(elapsedSeconds * 5.5) * 2;
    const radius = 31 + pulse;
    const { x, y } = cue.position;
    if (cue.shape === 'solid-crescent') {
      g.strokeColor = new Color(255, 207, 76, 245);
      g.lineWidth = 7;
      g.arc(x, y, radius, Math.PI * 0.16, Math.PI * 1.44, false);
      g.stroke();
      if (!this.effectsReduced) {
        g.strokeColor = new Color(82, 224, 255, 235);
        g.lineWidth = 3;
        g.arc(x, y, radius + 7, Math.PI * 0.18, Math.PI * 1.42, false);
        g.stroke();
      }
      g.fillColor = new Color(255, 207, 76, 245);
      g.moveTo(x + radius * 0.2, y - radius * 0.92);
      g.lineTo(x - 5, y - radius * 0.52);
      g.lineTo(x + 13, y - radius * 0.58);
      g.close();
      g.fill();
      return;
    }

    if (cue.shape === 'notched-horns') {
      g.strokeColor = new Color(239, 78, 51, 240);
      g.lineWidth = 6;
      g.arc(x, y, radius, Math.PI * 0.12, Math.PI * 0.82, false);
      g.stroke();
      g.arc(x, y, radius, Math.PI * 1.18, Math.PI * 1.88, false);
      g.stroke();
      g.fillColor = new Color(255, 143, 48, 245);
      for (const side of [-1, 1]) {
        g.moveTo(x + side * (radius - 5), y + radius * 0.35);
        g.lineTo(x + side * (radius + 14), y + radius * 0.72);
        g.lineTo(x + side * (radius + 3), y + radius * 0.05);
        g.close();
        g.fill();
      }
      return;
    }

    g.strokeColor = new Color(173, 78, 214, 245);
    g.fillColor = new Color(97, 27, 115, 220);
    g.lineWidth = 5;
    g.moveTo(x - radius - 7, y);
    g.quadraticCurveTo(x, y + radius, x + radius + 7, y);
    g.quadraticCurveTo(x, y - radius, x - radius - 7, y);
    g.close();
    g.fill();
    g.stroke();
    g.fillColor = new Color(236, 112, 255, 245);
    g.circle(x, y, 7);
    g.fill();
    if (cue.targetKind !== 'core') return;
    g.strokeColor = new Color(115, 31, 133, 255);
    g.lineWidth = 3;
    g.moveTo(x - 11, y + 20);
    g.lineTo(x + 3, y + 5);
    g.lineTo(x - 5, y - 5);
    g.lineTo(x + 12, y - 22);
    g.stroke();
  }

  private monsterTargetPosition(
    snapshot: LocalMatchSnapshot,
    monster: LocalMonsterSnapshot,
  ): { readonly x: number; readonly y: number } {
    if (monster.targetKind === 'core') return snapshot.players[monster.targetTeamId].homePosition;
    if (monster.targetKind === 'hero' || monster.targetKind === 'squad') {
      const player = snapshot.players[monster.targetTeamId];
      return positionActorOutsideHome(player.position, player.homePosition, 76);
    }
    return snapshot.buildings.find((building) => building.id === monster.targetId)?.position
      ?? snapshot.players[monster.targetTeamId].homePosition;
  }

  private drawCombatCue(g: Graphics, cue: MonsterCombatCuePlan, boss: boolean): void {
    const base = boss ? new Color(167, 74, 207, 230) : new Color(190, 61, 72, 220);
    const alpha = cue.phase === 'anticipation' ? 145 : cue.phase === 'travel' ? 210 : 245;
    g.strokeColor = new Color(base.r, base.g, base.b, alpha);
    g.fillColor = new Color(base.r, base.g, base.b, Math.max(95, alpha - 55));
    g.lineWidth = cue.lineWidth;

    const dx = cue.target.x - cue.source.x;
    const dy = cue.target.y - cue.source.y;
    const length = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / length;
    const uy = dy / length;
    const sideX = -uy;
    const sideY = ux;
    if (cue.phase === 'anticipation') {
      const radius = 12 + cue.lineWidth;
      g.circle(cue.source.x, cue.source.y, radius);
      g.stroke();
      g.moveTo(cue.source.x + ux * radius, cue.source.y + uy * radius);
      g.lineTo(cue.source.x + ux * (radius + 18) + sideX * 7, cue.source.y + uy * (radius + 18) + sideY * 7);
      g.lineTo(cue.source.x + ux * (radius + 18) - sideX * 7, cue.source.y + uy * (radius + 18) - sideY * 7);
      g.close();
      g.fill();
      return;
    }

    if (cue.phase === 'travel') {
      if (cue.shape === 'arc' || cue.shape === 'crown') {
        g.moveTo(cue.source.x, cue.source.y);
        g.quadraticCurveTo(cue.control.x, cue.control.y, cue.target.x, cue.target.y);
        g.stroke();
        if (cue.shape === 'crown') {
          g.moveTo(cue.source.x + sideX * 9, cue.source.y + sideY * 9);
          g.quadraticCurveTo(cue.control.x + sideX * 12, cue.control.y + sideY * 12, cue.target.x, cue.target.y);
          g.stroke();
        }
      } else {
        g.moveTo(cue.source.x, cue.source.y);
        g.lineTo(cue.target.x, cue.target.y);
        g.stroke();
      }
      if (cue.shape === 'slash') {
        g.moveTo(cue.target.x - ux * 22 + sideX * 14, cue.target.y - uy * 22 + sideY * 14);
        g.lineTo(cue.target.x + ux * 8 - sideX * 14, cue.target.y + uy * 8 - sideY * 14);
        g.stroke();
      } else if (cue.shape === 'ram') {
        for (const offset of [0.42, 0.68]) {
          const x = cue.source.x + dx * offset;
          const y = cue.source.y + dy * offset;
          g.moveTo(x + sideX * 12, y + sideY * 12);
          g.lineTo(x - sideX * 12, y - sideY * 12);
          g.stroke();
        }
      } else if (cue.shape === 'chevron') {
        g.moveTo(cue.target.x - ux * 24 + sideX * 14, cue.target.y - uy * 24 + sideY * 14);
        g.lineTo(cue.target.x, cue.target.y);
        g.lineTo(cue.target.x - ux * 24 - sideX * 14, cue.target.y - uy * 24 - sideY * 14);
        g.stroke();
      }
    }

    if (cue.phase === 'impact') {
      for (let index = 0; index < cue.ringCount; index += 1) {
        g.circle(cue.target.x, cue.target.y, cue.impactRadius + index * 14);
        g.stroke();
      }
      g.moveTo(cue.target.x - cue.impactRadius, cue.target.y);
      g.lineTo(cue.target.x + cue.impactRadius, cue.target.y);
      g.moveTo(cue.target.x, cue.target.y - cue.impactRadius);
      g.lineTo(cue.target.x, cue.target.y + cue.impactRadius);
      g.stroke();
    }

    if (cue.targetEmphasis === 'core-diamond') {
      const radius = cue.impactRadius * 0.55;
      g.moveTo(cue.target.x, cue.target.y + radius);
      g.lineTo(cue.target.x + radius, cue.target.y);
      g.lineTo(cue.target.x, cue.target.y - radius);
      g.lineTo(cue.target.x - radius, cue.target.y);
      g.close();
      g.stroke();
    }
  }

  private drawCore(g: Graphics, player: LocalPlayerSnapshot, color: Color, accent: Color): void {
    const { x, y } = player.homePosition;
    const plan = planCorePresentation(player.growth.baseTier);
    const tier = plan.tier;
    const width = plan.coreWidth;
    const height = plan.coreHeight;
    g.fillColor = new Color(20, 29, 36, 255);
    g.roundRect(x - width / 2, y - height / 2, width, height, 14);
    g.fill();
    g.strokeColor = color;
    g.lineWidth = 5;
    g.roundRect(x - width / 2, y - height / 2, width, height, 14);
    g.stroke();
    g.fillColor = accent;
    const coreSize = 18 + tier * 4;
    g.moveTo(x, y + coreSize);
    g.lineTo(x + coreSize, y);
    g.lineTo(x, y - coreSize);
    g.lineTo(x - coreSize, y);
    g.close();
    g.fill();
    if (tier >= 2) {
      g.strokeColor = accent;
      g.lineWidth = 4;
      g.moveTo(x - width / 2, y + height / 2);
      g.lineTo(x - width / 2, y + height / 2 + 35);
      g.lineTo(x - width / 2 + 25, y + height / 2 + 25);
      g.stroke();
    }
  }

  private drawBuilding(g: Graphics, building: LocalBuildingSnapshot): void {
    const color = teamColor(building.teamId);
    const { x, y } = building.position;
    if (building.level <= 0) {
      g.strokeColor = new Color(color.r, color.g, color.b, 155);
      g.lineWidth = 3;
      g.roundRect(x - 24, y - 18, 48, 36, 8);
      g.stroke();
      if (building.phase === 'building') {
        g.fillColor = new Color(color.r, color.g, color.b, 150);
        g.rect(x - 22, y - 16, 44 * building.progressRatio, 32);
        g.fill();
      }
      return;
    }
    g.fillColor = new Color(25, 35, 41, 255);
    g.roundRect(x - 28, y - 24, 56, 48, 8);
    g.fill();
    g.strokeColor = color;
    g.lineWidth = 4;
    g.roundRect(x - 28, y - 24, 56, 48, 8);
    g.stroke();
    g.fillColor = color;
    if (building.buildingType === 'tower') {
      g.rect(x - 10, y - 8, 20, 38);
      g.fill();
      g.moveTo(x - 18, y + 24);
      g.lineTo(x, y + 42);
      g.lineTo(x + 18, y + 24);
      g.close();
      g.fill();
    } else if (building.buildingType === 'barracks') {
      g.moveTo(x - 28, y + 15);
      g.lineTo(x, y + 38);
      g.lineTo(x + 28, y + 15);
      g.close();
      g.fill();
    } else {
      g.rect(x - 7, y - 8, 14, 54);
      g.fill();
      g.fillColor = teamAccent(building.teamId);
      g.rect(x + 7, y + 22, 28, 18);
      g.fill();
    }
  }

  private drawBuildingHealth(g: Graphics, building: LocalBuildingSnapshot): void {
    if (building.level <= 0 || building.maxHp <= 0 || building.hp >= building.maxHp) return;
    const ratio = Math.max(0, building.hp / building.maxHp);
    const width = 54;
    g.fillColor = new Color(24, 24, 27, 210);
    g.roundRect(building.position.x - width / 2, building.position.y + 48, width, 7, 3);
    g.fill();
    g.fillColor = ratio > 0.45 ? UI_COLORS.green : UI_COLORS.red;
    g.roundRect(building.position.x - width / 2, building.position.y + 48, width * ratio, 7, 3);
    g.fill();
  }

  private drawBuildPriorityBeacon(
    g: Graphics,
    building: LocalBuildingSnapshot,
    feedback: BuildFeedbackPlan,
  ): void {
    if (feedback.beacon === 'hidden') return;
    const active = feedback.beacon === 'primary' || feedback.beacon === 'accepted';
    const accepted = feedback.beacon === 'accepted';
    const delayed = feedback.beacon === 'delayed';
    const { x, y } = building.position;
    g.strokeColor = active
      ? UI_COLORS.gold
      : delayed ? UI_COLORS.orange : new Color(102, 186, 255, 155);
    g.fillColor = active
      ? UI_COLORS.gold
      : delayed ? UI_COLORS.orange : new Color(102, 186, 255, 190);
    g.lineWidth = active ? 5 : 2;
    if (!active) {
      g.circle(x, y, 32);
      g.stroke();
      if (delayed) {
        g.lineWidth = 5;
        g.moveTo(x - 7, y - 10);
        g.lineTo(x - 7, y + 10);
        g.moveTo(x + 7, y - 10);
        g.lineTo(x + 7, y + 10);
        g.stroke();
      }
      return;
    }

    const acceptedScale = accepted ? 1 + feedback.acceptedProgress * 0.12 : 1;
    g.circle(x, y, 36 * acceptedScale);
    g.stroke();
    g.circle(x, y, 43 * acceptedScale);
    g.stroke();
    if (accepted) {
      const closure = 1 - feedback.acceptedProgress;
      g.lineWidth = 3;
      g.arc(x, y, 49, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * closure, false);
      g.stroke();
    }
    if (building.level > 0) return;
    const glyphScale = acceptedScale;
    if (building.buildingType === 'tower') {
      g.moveTo(x, y + 18 * glyphScale);
      g.lineTo(x + 12 * glyphScale, y - 8 * glyphScale);
      g.lineTo(x - 12 * glyphScale, y - 8 * glyphScale);
      g.close();
      g.fill();
      return;
    }
    if (building.buildingType === 'barracks') {
      for (const offset of [-11, 0, 11]) {
        g.circle(
          x + offset * glyphScale,
          y + (offset === 0 ? 7 : -2) * glyphScale,
          5 * glyphScale,
        );
        g.fill();
      }
      return;
    }
    g.moveTo(x - 6 * glyphScale, y - 15 * glyphScale);
    g.lineTo(x - 6 * glyphScale, y + 17 * glyphScale);
    g.stroke();
    g.moveTo(x - 5 * glyphScale, y + 15 * glyphScale);
    g.lineTo(x + 14 * glyphScale, y + 8 * glyphScale);
    g.lineTo(x - 5 * glyphScale, y + 2 * glyphScale);
    g.close();
    g.fill();
  }

  private drawPlayer(
    g: Graphics,
    player: LocalPlayerSnapshot,
    color: Color,
    accent: Color,
    spritePresented: boolean,
  ): void {
    if (player.eliminated || player.respawnRemaining > 0) return;
    const appearance = planHeroProgressionAppearance(player.resourceContribution.formStage);
    const scale = player.growth.heroScale * appearance.scale;
    const visualPosition = positionActorOutsideHome(player.position, player.homePosition, 76);
    const x = visualPosition.x;
    const y = visualPosition.y;
    const bodyWidth = 30 * scale;
    const bodyHeight = 38 * scale;
    const directionSign = player.homePosition.x < 0 ? 1 : -1;
    if (!spritePresented) {
      g.fillColor = new Color(16, 24, 31, 255);
      g.roundRect(x - bodyWidth / 2 - 3, y - bodyHeight / 2 - 3, bodyWidth + 6, bodyHeight + 6, 12);
      g.fill();
      g.fillColor = appearance.damaged
        ? new Color(110, 124, 132, 255)
        : color;
      g.roundRect(x - bodyWidth / 2, y - bodyHeight / 2, bodyWidth, bodyHeight, 10);
      g.fill();
      g.fillColor = new Color(247, 206, 159, 255);
      g.circle(x, y + bodyHeight * 0.55, 13 * scale);
      g.fill();
      g.fillColor = accent;
      g.moveTo(x - 13 * scale, y + bodyHeight * 0.63);
      g.lineTo(x, y + bodyHeight * 0.98);
      g.lineTo(x + 13 * scale, y + bodyHeight * 0.63);
      g.close();
      g.fill();

    }

    this.carryPresenter.draw(g, player, directionSign);
    const hpRatio = player.hp / player.maxHp;
    g.fillColor = new Color(20, 28, 31, 230);
    g.roundRect(x - 24, y + 48 * scale, 48, 6, 3);
    g.fill();
    g.fillColor = color;
    g.roundRect(x - 24, y + 48 * scale, 48 * hpRatio, 6, 3);
    g.fill();
  }

  private drawHeroProgressionOverlays(snapshot: LocalMatchSnapshot): void {
    const g = this.heroOverlayGraphics;
    g.node.setSiblingIndex(this.world.children.length - 1);
    g.clear();
    for (const teamId of snapshot.teamIds) {
      const player = snapshot.players[teamId];
      if (player.eliminated || player.respawnRemaining > 0) continue;
      const appearance = planHeroProgressionAppearance(player.resourceContribution.formStage);
      const scale = player.growth.heroScale * appearance.scale;
      const position = positionActorOutsideHome(player.position, player.homePosition, 76);
      const color = teamColor(teamId);
      const accent = teamAccent(teamId);
      if (appearance.auraRings > 0) {
        for (let ring = 0; ring < appearance.auraRings; ring += 1) {
          const pulse = this.effectsReduced ? 0 : Math.sin(snapshot.elapsedSeconds * 3.2 + ring) * 3;
          g.strokeColor = ring === 0
            ? new Color(color.r, color.g, color.b, 170)
            : new Color(255, 211, 82, 205);
          g.lineWidth = ring === 0 ? 4 : 3;
          g.ellipse(position.x, position.y - 27 * scale, 37 * scale + ring * 10 + pulse, 13 + ring * 4);
          g.stroke();
        }
      }
      if (appearance.damaged) {
        g.strokeColor = new Color(60, 68, 73, 235);
        g.lineWidth = 5;
        g.moveTo(position.x - 19 * scale, position.y + 8 * scale);
        g.lineTo(position.x - 30 * scale, position.y - 11 * scale);
        g.moveTo(position.x + 18 * scale, position.y - 1 * scale);
        g.lineTo(position.x + 27 * scale, position.y - 20 * scale);
        g.stroke();
        g.fillColor = new Color(87, 98, 105, 225);
        for (const side of [-1, 1]) {
          g.moveTo(position.x + side * 17 * scale, position.y - 13 * scale);
          g.lineTo(position.x + side * 31 * scale, position.y - 25 * scale);
          g.lineTo(position.x + side * 22 * scale, position.y - 30 * scale);
          g.close();
          g.fill();
        }
      }
      if (appearance.armorTier > 0) {
        g.fillColor = appearance.armorTier === 2 ? accent : color;
        g.strokeColor = new Color(45, 43, 38, 245);
        g.lineWidth = 3;
        for (const side of [-1, 1]) {
          const shoulderX = position.x + side * 26 * scale;
          g.moveTo(shoulderX, position.y + 18 * scale);
          g.lineTo(shoulderX + side * (11 + appearance.armorTier * 4) * scale, position.y + 9 * scale);
          g.lineTo(shoulderX + side * 8 * scale, position.y - 1 * scale);
          g.lineTo(shoulderX - side * 5 * scale, position.y + 7 * scale);
          g.close();
          g.fill();
          g.stroke();
        }
        if (appearance.armorTier === 2) {
          g.strokeColor = new Color(255, 229, 139, 235);
          g.lineWidth = 3;
          g.moveTo(position.x - 13 * scale, position.y + 3 * scale);
          g.lineTo(position.x, position.y - 15 * scale);
          g.lineTo(position.x + 13 * scale, position.y + 3 * scale);
          g.stroke();
        }
      }
      this.drawDivineWeapon(g, player, position, scale, accent, snapshot.elapsedSeconds);
    }
  }

  private drawDivineWeapon(
    g: Graphics,
    player: LocalPlayerSnapshot,
    position: { readonly x: number; readonly y: number },
    heroScale: number,
    accent: Color,
    elapsedSeconds: number,
  ): void {
    const profile = divineWeaponProfile(player.growth.weaponTier);
    const facingAngle = player.facing === 'right'
      ? 0.34
      : player.facing === 'left'
        ? Math.PI - 0.34
        : player.facing === 'up' ? Math.PI * 0.42 : -Math.PI * 0.42;
    const attackAge = elapsedSeconds - player.actionStartedAt;
    const attackProgress = player.actionState === 'attack'
      ? Math.min(1, Math.max(0, attackAge / 0.6))
      : 0.5;
    const sweepRadians = profile.arcDegrees * Math.PI / 180;
    const angle = facingAngle + (0.5 - attackProgress) * sweepRadians * 0.76;
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    const px = -uy;
    const py = ux;
    const gripX = position.x + ux * 8 * heroScale;
    const gripY = position.y + uy * 8 * heroScale;
    const bladeStartX = gripX + ux * 10;
    const bladeStartY = gripY + uy * 10;
    const length = profile.length * (0.88 + heroScale * 0.12);
    const tipX = bladeStartX + ux * length;
    const tipY = bladeStartY + uy * length;

    if (player.actionState === 'attack' && profile.trailAlpha > 0) {
      const trailAlpha = Math.round(
        205 * profile.trailAlpha * (player.weaponEmpowered ? 1 : 0.62) * Math.sin(Math.PI * attackProgress),
      );
      g.strokeColor = player.weaponEmpowered
        ? new Color(255, 219, 91, trailAlpha)
        : new Color(accent.r, accent.g, accent.b, trailAlpha);
      g.lineWidth = profile.width * (player.weaponEmpowered ? 1.35 : 0.75);
      const start = angle - sweepRadians * (player.weaponEmpowered ? 0.72 : 0.42);
      g.arc(position.x, position.y, length + 18, start, angle, false);
      g.stroke();
    }

    g.strokeColor = new Color(39, 34, 30, 255);
    g.lineWidth = Math.max(5, profile.width * 0.46);
    g.moveTo(position.x - ux * 7, position.y - uy * 7);
    g.lineTo(bladeStartX, bladeStartY);
    g.stroke();
    g.strokeColor = accent;
    g.lineWidth = 5;
    g.moveTo(gripX + px * 10, gripY + py * 10);
    g.lineTo(gripX - px * 10, gripY - py * 10);
    g.stroke();

    const halfWidth = profile.width / 2;
    g.fillColor = profile.tier === 4
      ? new Color(243, 230, 188, 255)
      : new Color(195, 221, 229, 255);
    g.strokeColor = new Color(41, 47, 51, 255);
    g.lineWidth = 3;
    g.moveTo(bladeStartX + px * halfWidth, bladeStartY + py * halfWidth);
    if (profile.silhouette === 'broken') {
      const brokenX = bladeStartX + ux * length * 0.72;
      const brokenY = bladeStartY + uy * length * 0.72;
      g.lineTo(brokenX + px * halfWidth, brokenY + py * halfWidth);
      g.lineTo(brokenX - ux * 5, brokenY - uy * 5);
      g.lineTo(brokenX - px * halfWidth, brokenY - py * halfWidth);
    } else {
      g.lineTo(tipX + px * halfWidth * 0.55, tipY + py * halfWidth * 0.55);
      g.lineTo(tipX + ux * (profile.tier >= 3 ? 12 : 8), tipY + uy * (profile.tier >= 3 ? 12 : 8));
      if (profile.tier >= 3) {
        const notchX = bladeStartX + ux * length * 0.62;
        const notchY = bladeStartY + uy * length * 0.62;
        g.lineTo(notchX - px * halfWidth * 0.18, notchY - py * halfWidth * 0.18);
      }
      g.lineTo(tipX - px * halfWidth * 0.65, tipY - py * halfWidth * 0.65);
    }
    g.lineTo(bladeStartX - px * halfWidth, bladeStartY - py * halfWidth);
    g.close();
    g.fill();
    g.stroke();

    if (profile.tier >= 2) {
      g.strokeColor = profile.tier === 4 ? new Color(255, 205, 68, 250) : accent;
      g.lineWidth = profile.tier === 4 ? 4 : 2;
      g.moveTo(bladeStartX, bladeStartY);
      g.lineTo(tipX + ux * 4, tipY + uy * 4);
      g.stroke();
    }
  }

  private renderMonsters(
    monsters: readonly LocalMonsterSnapshot[],
    spriteMonsterIds?: ReadonlySet<string>,
  ): void {
    this.monsterFallback.length = 0;
    for (const monster of monsters) {
      if (!(spriteMonsterIds?.has(monster.id) ?? false)) this.monsterFallback.push(monster);
    }
    this.monsterPool.sync(this.monsterFallback, (node, monster) => {
      node.setPosition(monster.position.x, monster.position.y);
      const g = node.getComponent(Graphics) as Graphics;
      g.clear();
      const scale = monster.visualScale;
      const radius = (monster.archetype === 'boss' ? 28 : monster.archetype === 'elite' ? 18 : 12) * scale * (monster.archetype === 'boss' ? 0.45 : 1);
      g.fillColor = monster.archetype === 'boss'
        ? new Color(82, 25, 91, 255)
        : monster.archetype === 'siege'
          ? new Color(104, 37, 51, 255)
          : UI_COLORS.purple;
      g.circle(0, 0, radius);
      g.fill();
      g.strokeColor = monster.archetype === 'boss' ? UI_COLORS.threat : new Color(46, 16, 52, 255);
      g.lineWidth = monster.archetype === 'boss' ? 8 : 3;
      g.circle(0, 0, radius);
      g.stroke();
      g.fillColor = UI_COLORS.threat;
      const horn = radius * 0.65;
      g.moveTo(-radius * 0.6, radius * 0.5);
      g.lineTo(-radius * 0.25, radius + horn);
      g.lineTo(0, radius * 0.6);
      g.close();
      g.fill();
      g.moveTo(radius * 0.6, radius * 0.5);
      g.lineTo(radius * 0.25, radius + horn);
      g.lineTo(0, radius * 0.6);
      g.close();
      g.fill();
      if (monster.archetype === 'ranged') {
        g.strokeColor = UI_COLORS.soul;
        g.lineWidth = 3;
        g.circle(0, 0, radius + 7);
        g.stroke();
      }
      if (monster.archetype === 'siege') {
        g.fillColor = new Color(36, 31, 35, 255);
        g.rect(-radius - 8, -6, radius * 2 + 16, 12);
        g.fill();
      }
      const hpRatio = monster.hp / monster.maxHp;
      g.fillColor = new Color(18, 17, 22, 230);
      g.rect(-radius, radius + 8, radius * 2, 4);
      g.fill();
      g.fillColor = UI_COLORS.threat;
      g.rect(-radius, radius + 8, radius * 2 * hpRatio, 4);
      g.fill();
    });
  }

  private buildSquadPresentation(snapshot: LocalMatchSnapshot): readonly SquadPresentationState[] {
    this.squadData.length = 0;
    for (const teamId of snapshot.teamIds) {
      const player = snapshot.players[teamId];
      if (player.eliminated || player.respawnRemaining > 0) continue;
      const anchors = createReadableFormationAnchors(player.armyVisualCount);
      const orientedAnchors = anchors.map((anchor) => ({
        x: anchor.x,
        y: anchor.y * (player.homePosition.y < 0 ? 1 : -1),
      }));
      const positions = positionFormationOutsideHome(
        positionActorOutsideHome(player.position, player.homePosition, 76),
        player.homePosition,
        orientedAnchors,
        84,
      );
      for (let index = 0; index < positions.length; index += 1) {
        this.squadData.push({
          id: `${teamId}-squad-${index}`,
          teamId,
          position: positions[index],
          slotIndex: index,
          tier: player.growth.levels.army,
          visualMemberCount: player.armyVisualCount,
          facing: player.facing,
          actionState: player.actionState,
          actionStartedAt: player.actionStartedAt,
        });
      }
    }
    return this.squadData;
  }

  private renderSquads(
    squads: readonly SquadPresentationState[],
    spriteSquadIds?: ReadonlySet<string>,
  ): void {
    this.squadFallback.length = 0;
    for (const member of squads) {
      if (!(spriteSquadIds?.has(member.id) ?? false)) this.squadFallback.push(member);
    }
    this.squadPool.sync(this.squadFallback, (node, member) => {
      node.setPosition(member.position.x, member.position.y);
      const g = node.getComponent(Graphics) as Graphics;
      g.clear();
      const size = 5 + Math.min(3, member.tier * 0.5);
      const color = teamColor(member.teamId);
      g.fillColor = new Color(15, 22, 28, 255);
      g.circle(0, 0, size + 2);
      g.fill();
      g.fillColor = color;
      g.circle(0, 0, size);
      g.fill();
      g.strokeColor = teamAccent(member.teamId);
      g.lineWidth = 2;
      g.moveTo(size, 0);
      g.lineTo(size + 7, 4);
      g.stroke();
    });
  }

  private createPooledGraphicsNode(name: string): Node {
    const node = new Node(name);
    this.world.addChild(node);
    node.addComponent(Graphics);
    return node;
  }

  private get effectsReduced(): boolean {
    return this.accessibility.reducedMotion || this.accessibility.lowQuality;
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

function ftueColor(cue: FtueCue): Color {
  switch (cue.stage) {
    case 'resource': return new Color(106, 220, 128, 235);
    case 'home': return new Color(255, 205, 87, 235);
    case 'building': return new Color(102, 186, 255, 235);
  }
}

function teamAccent(teamId: TeamId): Color {
  switch (teamId) {
    case 'blue': return UI_COLORS.gold;
    case 'red': return UI_COLORS.orange;
    case 'amber': return new Color(255, 220, 105, 255);
    case 'violet': return UI_COLORS.soul;
  }
}
