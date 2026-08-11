import { describe, expect, it } from 'vitest';

import { MatchPhase } from '../../assets/scripts/battle/MatchPhase';
import {
  musicCrossfadeSeconds,
  musicCueLoops,
  selectMusicCue,
} from '../../assets/scripts/domain/MusicCuePlanner';

describe('music cue planner', () => {
  it('maps the full match arc to distinct adaptive music cues', () => {
    expect(selectMusicCue(MatchPhase.Gather, 1, null, 'blue')).toBe('bgm-gather');
    expect(selectMusicCue(MatchPhase.Warning, 4, null, 'blue')).toBe('bgm-warning');
    expect(selectMusicCue(MatchPhase.Assault, 4, null, 'blue')).toBe('bgm-assault');
    expect(selectMusicCue(MatchPhase.GrowthChoice, 4, null, 'blue')).toBe('bgm-growth');
    expect(selectMusicCue(MatchPhase.Assault, 7, null, 'blue')).toBe('bgm-final');
    expect(selectMusicCue(MatchPhase.FinalCollapse, 7, null, 'blue')).toBe('bgm-final');
    expect(selectMusicCue(MatchPhase.Finished, 7, 'blue', 'blue')).toBe('bgm-victory');
    expect(selectMusicCue(MatchPhase.Finished, 7, 'red', 'blue')).toBe('bgm-defeat');
  });

  it('uses urgent transitions for danger and non-looping result cues', () => {
    expect(musicCrossfadeSeconds('bgm-gather', 'bgm-warning')).toBe(0.2);
    expect(musicCrossfadeSeconds('bgm-assault', 'bgm-final')).toBe(0.2);
    expect(musicCrossfadeSeconds('bgm-gather', 'bgm-assault')).toBe(0.8);
    expect(musicCueLoops('bgm-victory')).toBe(false);
    expect(musicCueLoops('bgm-defeat')).toBe(false);
    expect(musicCueLoops('bgm-gather')).toBe(true);
  });
});
