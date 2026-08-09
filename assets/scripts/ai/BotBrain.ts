export type BotPersonality = 'economy' | 'raider';
export type BotAction = 'collect' | 'returnHome' | 'defendBase' | 'raid' | 'patrol';

export interface ObservedResource {
  readonly id: string;
  readonly kind: 'normal' | 'rare';
  readonly distance: number;
  readonly value: number;
  readonly enabled: boolean;
}

export interface ObservedEnemy {
  readonly id: string;
  readonly distance: number;
  readonly carriedAmount: number;
  readonly healthRatio: number;
  readonly eliminated: boolean;
}

export interface BotObservation {
  readonly carriedAmount: number;
  readonly carryCapacity: number;
  readonly healthRatio: number;
  readonly distanceToHome: number;
  readonly secondsUntilAssault: number;
  readonly baseThreat: number;
  readonly visibleResources: readonly ObservedResource[];
  readonly visibleEnemies: readonly ObservedEnemy[];
}

export interface BotBrainConfig {
  readonly visionRadius: number;
}

export interface ScoredBotOption {
  readonly action: BotAction;
  readonly targetId: string;
  readonly score: number;
  readonly reasons: readonly string[];
}

export interface BotDecision extends ScoredBotOption {
  readonly interactionMode: 'proximity-only';
  readonly scoredOptions: readonly ScoredBotOption[];
}

function assertFiniteNonNegative(name: string, value: number): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be finite and non-negative; received ${value}`);
  }
}

export class BotBrain {
  public constructor(
    public readonly personality: BotPersonality,
    private readonly config: BotBrainConfig,
  ) {
    if (!Number.isFinite(config.visionRadius) || config.visionRadius <= 0) {
      throw new RangeError(`visionRadius must be finite and positive; received ${config.visionRadius}`);
    }
  }

  public decide(observation: BotObservation): BotDecision {
    this.validateObservation(observation);
    const fillRatio = Math.min(1, observation.carriedAmount / observation.carryCapacity);
    const waveUrgency = Math.max(0, 18 - observation.secondsUntilAssault);
    const options: ScoredBotOption[] = [
      {
        action: 'returnHome',
        targetId: 'own-deposit',
        score:
          fillRatio * 100 +
          observation.carriedAmount * 0.2 +
          waveUrgency * 3 +
          (1 - observation.healthRatio) * 55 -
          observation.distanceToHome * 0.05,
        reasons: [
          ...(fillRatio >= 0.7 ? ['backpack-risk'] : []),
          ...(waveUrgency > 0 ? ['wave-clock-risk'] : []),
          ...(observation.healthRatio < 0.45 ? ['low-health'] : []),
        ],
      },
      {
        action: 'defendBase',
        targetId: 'own-core',
        score: observation.baseThreat * 120 + waveUrgency * observation.baseThreat * 2,
        reasons: observation.baseThreat > 0 ? ['observed-base-threat'] : [],
      },
      {
        action: 'patrol',
        targetId: 'safe-patrol-anchor',
        score: 5,
        reasons: ['no-better-visible-option'],
      },
    ];

    for (const resource of observation.visibleResources) {
      if (!resource.enabled || !this.isPerceived(resource.distance)) continue;
      options.push({
        action: 'collect',
        targetId: resource.id,
        score: (resource.value / Math.max(50, resource.distance)) * 100 - waveUrgency * 1.5,
        reasons: [resource.kind === 'rare' ? 'visible-rare-resource' : 'visible-resource-value'],
      });
    }

    if (this.personality === 'raider') {
      for (const enemy of observation.visibleEnemies) {
        if (enemy.eliminated || !this.isPerceived(enemy.distance)) continue;
        options.push({
          action: 'raid',
          targetId: enemy.id,
          score:
            enemy.carriedAmount * 1.2 +
            (1 - Math.min(1, Math.max(0, enemy.healthRatio))) * 20 -
            enemy.distance * 0.15 -
            waveUrgency,
          reasons: ['visible-carried-value'],
        });
      }
    }

    const scoredOptions = [...options].sort(
      (left, right) =>
        right.score - left.score ||
        left.action.localeCompare(right.action) ||
        left.targetId.localeCompare(right.targetId),
    );
    const winner = scoredOptions[0];
    return {
      ...winner,
      interactionMode: 'proximity-only',
      scoredOptions,
    };
  }

  private isPerceived(distance: number): boolean {
    return Number.isFinite(distance) && distance >= 0 && distance <= this.config.visionRadius;
  }

  private validateObservation(observation: BotObservation): void {
    assertFiniteNonNegative('carriedAmount', observation.carriedAmount);
    if (!Number.isFinite(observation.carryCapacity) || observation.carryCapacity <= 0) {
      throw new RangeError('carryCapacity must be finite and positive');
    }
    assertFiniteNonNegative('distanceToHome', observation.distanceToHome);
    assertFiniteNonNegative('secondsUntilAssault', observation.secondsUntilAssault);
    if (observation.healthRatio < 0 || observation.healthRatio > 1) {
      throw new RangeError('healthRatio must be between 0 and 1');
    }
    if (observation.baseThreat < 0 || observation.baseThreat > 1) {
      throw new RangeError('baseThreat must be between 0 and 1');
    }
  }
}
