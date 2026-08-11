export function isQaMode(search: string): boolean {
  return new URLSearchParams(search).get('qa') === '1';
}

export interface QaOptions {
  readonly enabled: boolean;
  readonly autoplay: boolean;
  readonly fast: boolean;
  readonly playerCount: 2 | 4;
  readonly openSettings: boolean;
  readonly showInteractionText: boolean;
  readonly reducedMotion: boolean;
  readonly paceProfile: PaceProfile;
}

export function parseQaOptions(search: string, packagedPlayerCount?: number): QaOptions {
  const params = new URLSearchParams(search);
  const enabled = isQaMode(search);
  return {
    enabled,
    autoplay: enabled && params.get('autoplay') === '1',
    fast: enabled && params.get('fast') === '1',
    playerCount: packagedPlayerCount === 4 || (enabled && params.get('players') === '4') ? 4 : 2,
    openSettings: enabled && params.get('settings') === '1',
    showInteractionText: enabled && params.get('interactionText') === '1',
    reducedMotion: enabled && params.get('reducedMotion') === '1',
    paceProfile: parseQaPaceProfile(params.get('pace'), enabled),
  };
}
import { parseQaPaceProfile, type PaceProfile } from './PaceProfile';
