import {
  assetManager,
  AudioClip,
  AudioSource,
  Node,
  resources,
} from 'cc';

import {
  FeedbackEventBridge,
  selectFeedbackVoice,
} from '../../domain/FeedbackEventBridge';
import { canDispatchHaptic } from '../../domain/HapticGate';
import type {
  FeedbackCue,
  FeedbackCueId,
  HapticKind,
} from '../../domain/FeedbackCuePlanner';
import type { LocalMatchSnapshot } from '../../simulation/LocalMatchSimulation';
import {
  createAccessibilitySettings,
  type AccessibilitySettings,
} from '../../ui/AccessibilitySettings';

const VOICE_COUNT = 8;
const EXPECTED_DURATION: Readonly<Record<FeedbackCueId, number>> = {
  collect: 0.16,
  deposit: 0.24,
  'build-complete': 0.58,
  skill: 0.38,
  retreat: 0.36,
  warning: 0.68,
  wave: 0.52,
  growth: 0.64,
  defeat: 0.62,
  drop: 0.26,
  'core-damaged': 0.42,
  'core-destroyed': 0.72,
  'center-claimed': 0.48,
  'final-pressure': 0.68,
  victory: 0.78,
  loss: 0.78,
};

interface FeedbackVoice {
  readonly node: Node;
  readonly source: AudioSource;
  availableAt: number;
  priority: number;
  startedAt: number;
}

export class FeedbackController {
  private readonly bridge = new FeedbackEventBridge('blue');
  private readonly voices: FeedbackVoice[] = [];
  private readonly clips = new Map<FeedbackCueId, AudioClip>();
  private settings: AccessibilitySettings;
  private lastHapticAt = Number.NEGATIVE_INFINITY;
  private destroyed = false;
  private audioLoadError: string | null = null;
  private suspended = false;
  private hapticsUnlocked = false;

  public constructor(parent: Node, settings: AccessibilitySettings) {
    this.settings = createAccessibilitySettings(settings);
    for (let index = 0; index < VOICE_COUNT; index += 1) {
      const node = new Node(`FeedbackVoice:${index}`);
      parent.addChild(node);
      const source = node.addComponent(AudioSource);
      source.playOnAwake = false;
      source.loop = false;
      source.volume = 1;
      this.voices.push({
        node,
        source,
        availableAt: 0,
        priority: 0,
        startedAt: Number.NEGATIVE_INFINITY,
      });
    }
    this.loadClips();
  }

  public consume(snapshot: LocalMatchSnapshot): void {
    if (this.suspended) return;
    const cues = this.bridge.consume(snapshot.events);
    for (const cue of cues) {
      this.playHaptic(cue, snapshot.elapsedSeconds);
      if (!this.settings.audioMuted) this.playSound(cue, snapshot.elapsedSeconds);
    }
  }

  public updateSettings(settings: AccessibilitySettings): void {
    this.settings = createAccessibilitySettings(settings);
    if (this.settings.audioMuted) {
      for (const voice of this.voices) {
        voice.source.stop();
        voice.availableAt = 0;
        voice.priority = 0;
      }
    }
  }

  public get loadedClipCount(): number {
    return this.clips.size;
  }

  public get loadError(): string | null {
    return this.audioLoadError;
  }

  public reset(): void {
    this.bridge.clear();
    this.lastHapticAt = Number.NEGATIVE_INFINITY;
    for (const voice of this.voices) {
      voice.source.stop();
      voice.availableAt = 0;
      voice.priority = 0;
    }
  }

  public unlockHaptics(): void {
    this.hapticsUnlocked = true;
  }

  public setSuspended(suspended: boolean): void {
    this.suspended = suspended;
    if (!suspended) return;
    for (const voice of this.voices) {
      voice.source.stop();
      voice.availableAt = 0;
      voice.priority = 0;
    }
  }

  public destroy(): void {
    this.destroyed = true;
    for (const voice of this.voices) {
      voice.source.stop();
      voice.node.destroy();
    }
    this.voices.length = 0;
    for (const clip of this.clips.values()) assetManager.releaseAsset(clip);
    this.clips.clear();
  }

  private loadClips(): void {
    resources.loadDir('audio/sfx', AudioClip, (error, clips) => {
      if (this.destroyed) return;
      if (error) {
        this.audioLoadError = String(error);
        return;
      }
      this.audioLoadError = null;
      for (const clip of clips) {
        const id = feedbackCueId(clip.name);
        if (id !== null) this.clips.set(id, clip);
      }
    });
  }

  private playSound(cue: FeedbackCue, now: number): void {
    const clip = this.clips.get(cue.id);
    if (clip === undefined) return;
    const voiceIndex = selectFeedbackVoice(this.voices, cue.priority, now);
    if (voiceIndex === null) return;
    const voice = this.voices[voiceIndex];
    if (voice.availableAt > now) voice.source.stop();
    voice.source.playOneShot(clip, cue.volume);
    voice.availableAt = now + EXPECTED_DURATION[cue.id];
    voice.priority = cue.priority;
    voice.startedAt = now;
  }

  private playHaptic(cue: FeedbackCue, now: number): void {
    if (
      cue.haptic === null
      || !canDispatchHaptic(this.settings.hapticsEnabled, this.hapticsUnlocked, this.suspended)
    ) return;
    if (cue.haptic !== 'heavy' && now - this.lastHapticAt < 0.12) return;
    this.lastHapticAt = now;
    vibrate(cue.haptic);
  }
}

function feedbackCueId(name: string): FeedbackCueId | null {
  const normalized = name.toLowerCase().replace(/_/g, '-');
  return normalized in EXPECTED_DURATION ? normalized as FeedbackCueId : null;
}

function vibrate(kind: HapticKind): void {
  const wxApi = (globalThis as typeof globalThis & {
    wx?: {
      vibrateShort?: (options: {
        type: HapticKind;
        fail?: () => void;
      }) => void;
    };
  }).wx;
  if (wxApi?.vibrateShort !== undefined) {
    wxApi.vibrateShort({ type: kind, fail: () => undefined });
    return;
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(kind === 'heavy' ? 45 : kind === 'medium' ? 28 : 14);
  }
}
