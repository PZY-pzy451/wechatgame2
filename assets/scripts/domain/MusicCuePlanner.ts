import { MatchPhase } from '../battle/MatchPhase';
import type { TeamId } from '../simulation/LocalMatchSimulation';

export type MusicCueId =
  | 'bgm-gather'
  | 'bgm-warning'
  | 'bgm-assault'
  | 'bgm-growth'
  | 'bgm-final'
  | 'bgm-victory'
  | 'bgm-defeat';

export function selectMusicCue(
  phase: MatchPhase,
  threatLevel: number,
  winnerId: TeamId | null,
  localTeamId: TeamId,
): MusicCueId {
  if (phase === MatchPhase.Finished) {
    return winnerId === localTeamId ? 'bgm-victory' : 'bgm-defeat';
  }
  if (phase === MatchPhase.FinalCollapse || threatLevel >= 7) return 'bgm-final';
  switch (phase) {
    case MatchPhase.Gather: return 'bgm-gather';
    case MatchPhase.Warning: return 'bgm-warning';
    case MatchPhase.Assault: return 'bgm-assault';
    case MatchPhase.GrowthChoice: return 'bgm-growth';
  }
}

export function musicCrossfadeSeconds(from: MusicCueId, to: MusicCueId): number {
  if (from === to) return 0;
  return to === 'bgm-warning'
    || to === 'bgm-final'
    || to === 'bgm-victory'
    || to === 'bgm-defeat'
    ? 0.2
    : 0.8;
}

export function musicCueLoops(cue: MusicCueId): boolean {
  return cue !== 'bgm-victory' && cue !== 'bgm-defeat';
}
