import {
  _decorator,
  Component,
  EventKeyboard,
  EventTouch,
  input,
  Input,
  KeyCode,
  Node,
  ResolutionPolicy,
  UITransform,
  view,
} from 'cc';
import type { SpriteFrame } from 'cc';

import type { GrowthRoute } from '../domain/GrowthRules';
import {
  createAccessibilitySettings,
  loadAccessibilitySettings,
  saveAccessibilitySettings,
  type AccessibilitySettings,
} from '../ui/AccessibilitySettings';
import {
  LocalMatchSimulation,
  type LocalMatchSnapshot,
  type TeamId,
  type WorldPoint,
} from '../simulation/LocalMatchSimulation';
import { BattleView } from './BattleView';
import { FeedbackController } from './feedback/FeedbackController';
import type { ArtMode, SpritePoolCounts } from './art/ActorPresenter';
import type { RuntimeArtCatalog } from './art/RuntimeArtCatalog';
import { loadArtBundle } from './art/ArtBundleLoader';

const { ccclass } = _decorator;

interface QaBridge {
  readonly snapshot: LocalMatchSnapshot;
  readonly pooledNodes: {
    readonly monster: number;
    readonly squad: number;
    readonly resourceToken: number;
    readonly visualCue: number;
    readonly staticSprite: number;
  };
  readonly spritePools: SpritePoolCounts;
  readonly artMode: ArtMode;
  readonly artError: string | null;
  readonly feedbackAudio: {
    readonly loadedClips: number;
    readonly error: string | null;
  };
}

@ccclass('Boot')
export class Boot extends Component {
  private simulation!: LocalMatchSimulation;
  private battleView!: BattleView;
  private readonly pressedKeys = new Set<KeyCode>();
  private artCatalog: RuntimeArtCatalog<SpriteFrame> | null = null;
  private artError: string | null = null;
  private accessibility = createAccessibilitySettings();
  private feedbackController!: FeedbackController;
  private destroyed = false;
  private touchJoystickActive = false;
  private touchOrigin: WorldPoint = { x: 0, y: 0 };
  private touchId: number | null = null;

  protected start(): void {
    view.setDesignResolutionSize(1280, 720, ResolutionPolicy.SHOW_ALL);
    const transform = this.node.getComponent(UITransform) ?? this.node.addComponent(UITransform);
    transform.setContentSize(1280, 720);
    this.node.on(Node.EventType.TOUCH_START, this.onTouchStart, this);
    this.node.on(Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
    this.node.on(Node.EventType.TOUCH_END, this.onTouchEnd, this);
    this.node.on(Node.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
    input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);
    input.on(Input.EventType.KEY_UP, this.onKeyUp, this);
    this.accessibility = readInitialAccessibility();
    this.feedbackController = new FeedbackController(this.node, this.accessibility);
    this.startMatch();
    this.loadProductionArt();
  }

  protected update(deltaSeconds: number): void {
    if (!this.touchJoystickActive) this.applyKeyboardMovement();
    this.simulation.update(Math.min(deltaSeconds, 0.2));
    const snapshot = this.simulation.getSnapshot();
    this.feedbackController.consume(snapshot);
    this.battleView.render(snapshot, deltaSeconds);
    (globalThis as typeof globalThis & { __SHANHAI_QA__?: QaBridge }).__SHANHAI_QA__ = {
      snapshot,
      pooledNodes: this.battleView.pooledNodeCounts,
      spritePools: this.battleView.spritePoolCounts,
      artMode: this.battleView.artMode,
      artError: this.artError,
      feedbackAudio: {
        loadedClips: this.feedbackController.loadedClipCount,
        error: this.feedbackController.loadError,
      },
    };
  }

  protected onDestroy(): void {
    this.destroyed = true;
    this.node.off(Node.EventType.TOUCH_START, this.onTouchStart, this);
    this.node.off(Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
    this.node.off(Node.EventType.TOUCH_END, this.onTouchEnd, this);
    this.node.off(Node.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
    input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
    input.off(Input.EventType.KEY_UP, this.onKeyUp, this);
    this.feedbackController?.destroy();
    this.battleView?.destroy();
  }

  private startMatch(): void {
    this.battleView?.destroy();
    this.feedbackController?.reset();
    const qa = readQaOptions();
    const teams: TeamId[] = qa.playerCount === 4
      ? ['blue', 'red', 'amber', 'violet']
      : ['blue', 'red'];
    this.simulation = new LocalMatchSimulation({
      seed: 20260809,
      playerCount: qa.playerCount,
      botTeams: qa.autoplay ? teams : teams.filter((teamId) => teamId !== 'blue'),
      phaseDurationScale: qa.fast ? 0.05 : 1,
    });
    this.battleView = new BattleView(this.node, {
      chooseGrowth: (route) => this.chooseGrowth(route),
      activateSkill: () => this.simulation.activateSkill('blue'),
      requestRetreat: () => this.simulation.requestRetreat('blue'),
      restart: () => this.startMatch(),
      accessibilityChanged: (settings) => this.updateAccessibility(settings),
      accessibility: this.accessibility,
    });
    if (this.artCatalog !== null) this.battleView.setArtCatalog(this.artCatalog);
    this.battleView.render(this.simulation.getSnapshot());
  }

  private loadProductionArt(): void {
    loadArtBundle((result) => {
      if (this.destroyed) return;
      if (!result.ok) {
        this.artError = result.error;
        return;
      }
      this.artCatalog = result.catalog;
      this.artError = null;
      this.battleView.setArtCatalog(result.catalog);
    });
  }

  private chooseGrowth(route: GrowthRoute): void {
    this.simulation.chooseGrowth('blue', route);
  }

  private updateAccessibility(settings: AccessibilitySettings): void {
    this.accessibility = createAccessibilitySettings(settings);
    this.feedbackController.updateSettings(this.accessibility);
    if (typeof window === 'undefined') return;
    try {
      saveAccessibilitySettings(window.localStorage, this.accessibility);
    } catch {
      // Storage may be unavailable in privacy mode; live settings still apply.
    }
  }

  private readonly onKeyDown = (event: EventKeyboard): void => {
    this.pressedKeys.add(event.keyCode);
    if (event.keyCode === KeyCode.KEY_Q) this.simulation.activateSkill('blue');
    if (event.keyCode === KeyCode.KEY_R) this.simulation.requestRetreat('blue');
  };

  private readonly onKeyUp = (event: EventKeyboard): void => {
    this.pressedKeys.delete(event.keyCode);
  };

  private applyKeyboardMovement(): void {
    const x = Number(this.isPressed(KeyCode.KEY_D, KeyCode.ARROW_RIGHT)) - Number(this.isPressed(KeyCode.KEY_A, KeyCode.ARROW_LEFT));
    const y = Number(this.isPressed(KeyCode.KEY_W, KeyCode.ARROW_UP)) - Number(this.isPressed(KeyCode.KEY_S, KeyCode.ARROW_DOWN));
    this.simulation.setMoveInput('blue', normalize({ x, y }));
  }

  private isPressed(primary: KeyCode, alternate: KeyCode): boolean {
    return this.pressedKeys.has(primary) || this.pressedKeys.has(alternate);
  }

  private readonly onTouchStart = (event: EventTouch): void => {
    if (
      this.battleView.hud.isGrowthChoiceVisible
      || this.battleView.hud.isSettingsVisible
      || this.simulation.getSnapshot().winnerId !== null
    ) return;
    const point = this.toDesignPoint(event);
    if (point.x > -280 || point.y > 40) return;
    this.touchJoystickActive = true;
    this.touchOrigin = point;
    this.touchId = event.getID();
    this.updateTouchInput(point);
  };

  private readonly onTouchMove = (event: EventTouch): void => {
    if (!this.touchJoystickActive || event.getID() !== this.touchId) return;
    this.updateTouchInput(this.toDesignPoint(event));
  };

  private readonly onTouchEnd = (event: EventTouch): void => {
    if (!this.touchJoystickActive || event.getID() !== this.touchId) return;
    this.touchJoystickActive = false;
    this.touchId = null;
    this.simulation.setMoveInput('blue', { x: 0, y: 0 });
    this.battleView.hud.setJoystick({ x: 0, y: 0 }, false);
  };

  private updateTouchInput(point: WorldPoint): void {
    const inputVector = normalize({
      x: point.x - this.touchOrigin.x,
      y: point.y - this.touchOrigin.y,
    });
    this.simulation.setMoveInput('blue', inputVector);
    this.battleView.hud.setJoystick(inputVector, true);
  }

  private toDesignPoint(event: EventTouch): WorldPoint {
    const location = event.getUILocation();
    const viewport = view.getViewportRect();
    return {
      x: ((location.x - viewport.x) / viewport.width) * 1280 - 640,
      y: ((location.y - viewport.y) / viewport.height) * 720 - 360,
    };
  }
}

function normalize(point: WorldPoint): WorldPoint {
  const length = Math.hypot(point.x, point.y);
  return length <= 0.001 ? { x: 0, y: 0 } : { x: point.x / Math.max(1, length), y: point.y / Math.max(1, length) };
}

function readQaOptions(): {
  readonly autoplay: boolean;
  readonly fast: boolean;
  readonly playerCount: 2 | 4;
  readonly showInteractionText: boolean;
  readonly reducedMotion: boolean;
} {
  const packagedPlayerCount = (globalThis as typeof globalThis & {
    __SHANHAI_PLAYER_COUNT__?: number;
  }).__SHANHAI_PLAYER_COUNT__;
  if (typeof window === 'undefined') {
    return {
      autoplay: false,
      fast: false,
      playerCount: packagedPlayerCount === 4 ? 4 : 2,
      showInteractionText: false,
      reducedMotion: false,
    };
  }
  const params = new URLSearchParams(window.location.search);
  return {
    autoplay: params.get('autoplay') === '1',
    fast: params.get('fast') === '1',
    playerCount: packagedPlayerCount === 4 || params.get('players') === '4' ? 4 : 2,
    showInteractionText: params.get('interactionText') === '1',
    reducedMotion: params.get('reducedMotion') === '1',
  };
}

function readInitialAccessibility(): AccessibilitySettings {
  if (typeof window === 'undefined') return createAccessibilitySettings();
  let stored = createAccessibilitySettings();
  try {
    stored = loadAccessibilitySettings(window.localStorage);
  } catch {
    // Some embedded browsers expose localStorage but reject access.
  }
  const params = new URLSearchParams(window.location.search);
  return createAccessibilitySettings({
    ...stored,
    showInteractionText: params.has('interactionText')
      ? params.get('interactionText') === '1'
      : stored.showInteractionText,
    reducedMotion: params.has('reducedMotion')
      ? params.get('reducedMotion') === '1'
      : stored.reducedMotion,
    audioMuted: params.has('muted') ? params.get('muted') === '1' : stored.audioMuted,
    hapticsEnabled: params.has('haptics')
      ? params.get('haptics') !== '0'
      : stored.hapticsEnabled,
    lowQuality: params.has('lowQuality')
      ? params.get('lowQuality') === '1'
      : stored.lowQuality,
  });
}
