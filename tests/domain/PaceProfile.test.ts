import { describe, expect, it } from 'vitest';

import {
  paceProfileScale,
  parseQaPaceProfile,
} from '../../assets/scripts/domain/PaceProfile';

describe('PaceProfile', () => {
  it('keeps standard pacing unchanged and defines one compact experiment', () => {
    expect(paceProfileScale('standard')).toBe(1);
    expect(paceProfileScale('compact')).toBe(0.72);
  });

  it('accepts compact pacing only behind explicit QA mode', () => {
    expect(parseQaPaceProfile('compact', true)).toBe('compact');
    expect(parseQaPaceProfile('compact', false)).toBe('standard');
    expect(parseQaPaceProfile('turbo', true)).toBe('standard');
    expect(parseQaPaceProfile(null, true)).toBe('standard');
  });
});
