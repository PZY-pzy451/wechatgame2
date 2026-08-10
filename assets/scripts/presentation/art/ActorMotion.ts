import type { ActorAction, Facing } from '../../domain/PresentationState';

export interface ActorMotionSample {
  readonly offsetX: number;
  readonly offsetY: number;
  readonly rotationDegrees: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly opacity: number;
}

const NEUTRAL: ActorMotionSample = {
  offsetX: 0,
  offsetY: 0,
  rotationDegrees: 0,
  scaleX: 1,
  scaleY: 1,
  opacity: 1,
};

export function resolveActorMotion(
  action: ActorAction,
  facing: Facing,
  actionStartedAt: number,
  now: number,
  reducedMotion: boolean,
): ActorMotionSample {
  const elapsed = Math.max(0, now - actionStartedAt);
  if (reducedMotion) {
    if (action === 'dissolve') return { ...NEUTRAL, opacity: elapsed >= 0.5 ? 0 : 1 };
    return NEUTRAL;
  }
  const direction = facing === 'left' ? -1 : 1;

  switch (action) {
    case 'idle': {
      const wave = Math.sin(elapsed * Math.PI * 1.6);
      return { ...NEUTRAL, offsetY: wave * 1.2, scaleY: 1 + wave * 0.015 };
    }
    case 'move': {
      const wave = Math.sin(elapsed * Math.PI * 10);
      const contact = Math.abs(wave);
      return {
        ...NEUTRAL,
        offsetY: contact * 3.2,
        rotationDegrees: wave * 3 * direction,
        scaleX: 1 + contact * 0.025,
        scaleY: 1 - contact * 0.045,
      };
    }
    case 'attack':
      return attackMotion(elapsed, direction);
    case 'hurt': {
      const progress = clamp01(elapsed / 0.2);
      const recoil = 1 - progress;
      return {
        ...NEUTRAL,
        offsetX: -direction * (5 * recoil + Math.sin(progress * Math.PI * 5) * 1.5),
        rotationDegrees: -direction * 8 * recoil,
        scaleX: 1.07 - progress * 0.07,
        scaleY: 0.9 + progress * 0.1,
      };
    }
    case 'defeat': {
      const progress = clamp01(elapsed / 0.8);
      return {
        ...NEUTRAL,
        offsetY: -8 * progress,
        rotationDegrees: direction * 18 * progress,
        scaleX: 1 - progress * 0.12,
        scaleY: 1 - progress * 0.22,
        opacity: 1 - progress * 0.35,
      };
    }
    case 'respawn': {
      const progress = clamp01(elapsed / 0.7);
      const eased = easeOutBack(progress);
      return { ...NEUTRAL, offsetY: -8 * (1 - progress), scaleX: eased, scaleY: eased, opacity: progress };
    }
    case 'dissolve': {
      const progress = clamp01(elapsed / 0.5);
      return { ...NEUTRAL, offsetY: progress * 6, scaleX: 1 - progress * 0.2, scaleY: 1 + progress * 0.1, opacity: 1 - progress };
    }
    case 'skill': {
      const progress = clamp01(elapsed / 0.7);
      const pulse = Math.sin(progress * Math.PI);
      return { ...NEUTRAL, offsetY: pulse * 3, rotationDegrees: direction * pulse * 5, scaleX: 1 + pulse * 0.13, scaleY: 1 - pulse * 0.06 };
    }
    case 'retreatCharge': {
      const pulse = (Math.sin(elapsed * Math.PI * 7) + 1) * 0.5;
      return { ...NEUTRAL, offsetY: pulse * 2, scaleX: 1 + pulse * 0.09, scaleY: 1 - pulse * 0.05 };
    }
    case 'retreat': {
      const stride = Math.abs(Math.sin(elapsed * Math.PI * 12));
      return { ...NEUTRAL, offsetY: stride * 3.5, rotationDegrees: direction * 10, scaleX: 1.07, scaleY: 0.94 };
    }
    case 'quake': {
      const progress = clamp01(elapsed / 1.2);
      if (progress < 0.62) {
        const anticipation = progress / 0.62;
        return { ...NEUTRAL, offsetY: -5 * anticipation, scaleX: 1 + anticipation * 0.12, scaleY: 1 - anticipation * 0.16 };
      }
      const impact = 1 - clamp01((progress - 0.62) / 0.38);
      return { ...NEUTRAL, offsetY: -2 * impact, scaleX: 1 + impact * 0.2, scaleY: 1 - impact * 0.22 };
    }
  }
}

function attackMotion(elapsed: number, direction: number): ActorMotionSample {
  const progress = clamp01(elapsed / 0.6);
  if (progress < 0.32) {
    const anticipation = easeOutCubic(progress / 0.32);
    return {
      ...NEUTRAL,
      offsetX: -direction * 4 * anticipation,
      rotationDegrees: -direction * 9 * anticipation,
      scaleX: 1 - anticipation * 0.06,
      scaleY: 1 + anticipation * 0.07,
    };
  }
  if (progress < 0.55) {
    const contact = easeOutCubic((progress - 0.32) / 0.23);
    return {
      ...NEUTRAL,
      offsetX: direction * (-4 + contact * 16),
      rotationDegrees: direction * (-9 + contact * 24),
      scaleX: 0.94 + contact * 0.2,
      scaleY: 1.07 - contact * 0.17,
    };
  }
  const recovery = easeOutCubic((progress - 0.55) / 0.45);
  return {
    ...NEUTRAL,
    offsetX: direction * 12 * (1 - recovery),
    rotationDegrees: direction * 15 * (1 - recovery),
    scaleX: 1 + 0.14 * (1 - recovery),
    scaleY: 1 - 0.1 * (1 - recovery),
  };
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function easeOutCubic(value: number): number {
  return 1 - (1 - clamp01(value)) ** 3;
}

function easeOutBack(value: number): number {
  const progress = clamp01(value);
  const overshoot = 1.70158;
  return Math.max(0, 1 + (overshoot + 1) * (progress - 1) ** 3 + overshoot * (progress - 1) ** 2);
}
