import {
  assetManager,
  AudioClip,
  AudioSource,
  Node,
  resources,
} from 'cc';

import {
  musicCrossfadeSeconds,
  musicCueLoops,
  selectMusicCue,
  type MusicCueId,
} from '../../domain/MusicCuePlanner';
import type { LocalMatchSnapshot, TeamId } from '../../simulation/LocalMatchSimulation';
import {
  createAccessibilitySettings,
  type AccessibilitySettings,
} from '../../ui/AccessibilitySettings';

const MUSIC_VOLUME = 0.52;
const AMBIENCE_VOLUMES = [0.13, 0.08, 0.06] as const;

interface MusicVoice {
  readonly node: Node;
  readonly source: AudioSource;
  cue: MusicCueId | null;
}

export class AdaptiveMusicController {
  private readonly musicVoices: MusicVoice[] = [];
  private readonly ambienceSources: AudioSource[] = [];
  private readonly musicClips = new Map<MusicCueId, AudioClip>();
  private readonly ambienceClips: AudioClip[] = [];
  private settings: AccessibilitySettings;
  private currentVoiceIndex = 0;
  private outgoingVoiceIndex: number | null = null;
  private requestedCue: MusicCueId | null = null;
  private transitionElapsed = 0;
  private transitionDuration = 0;
  private suspended = false;
  private destroyed = false;
  private musicLoadError: string | null = null;
  private ambienceLoadError: string | null = null;

  public constructor(
    parent: Node,
    settings: AccessibilitySettings,
    private readonly localTeamId: TeamId,
  ) {
    this.settings = createAccessibilitySettings(settings);
    for (let index = 0; index < 2; index += 1) {
      const node = new Node(`AdaptiveMusicVoice:${index}`);
      parent.addChild(node);
      const source = node.addComponent(AudioSource);
      source.playOnAwake = false;
      source.loop = true;
      source.volume = 0;
      this.musicVoices.push({ node, source, cue: null });
    }
    for (let index = 0; index < AMBIENCE_VOLUMES.length; index += 1) {
      const node = new Node(`AmbienceVoice:${index}`);
      parent.addChild(node);
      const source = node.addComponent(AudioSource);
      source.playOnAwake = false;
      source.loop = true;
      source.volume = AMBIENCE_VOLUMES[index];
      this.ambienceSources.push(source);
    }
    this.loadMusic();
    this.loadAmbience();
  }

  public consume(snapshot: LocalMatchSnapshot, deltaSeconds: number): void {
    const cue = selectMusicCue(
      snapshot.match.phase,
      snapshot.match.threatLevel,
      snapshot.winnerId,
      this.localTeamId,
    );
    this.requestedCue = cue;
    if (!this.settings.musicMuted && !this.suspended) this.ensureCue(cue);
    this.advanceTransition(deltaSeconds);
  }

  public updateSettings(settings: AccessibilitySettings): void {
    const wasMuted = this.settings.musicMuted;
    this.settings = createAccessibilitySettings(settings);
    if (this.settings.musicMuted) {
      this.pauseAll();
      return;
    }
    if (wasMuted && !this.suspended) this.resumeAll();
  }

  public setSuspended(suspended: boolean): void {
    if (this.suspended === suspended) return;
    this.suspended = suspended;
    if (suspended) this.pauseAll();
    else if (!this.settings.musicMuted) this.resumeAll();
  }

  public unlockPlayback(): void {
    if (!this.settings.musicMuted && !this.suspended) this.resumeAll();
  }

  public get loadedClipCount(): number {
    return this.musicClips.size + this.ambienceClips.length;
  }

  public get loadError(): string | null {
    return [this.musicLoadError, this.ambienceLoadError].filter((value) => value !== null).join('; ') || null;
  }

  public get currentCue(): MusicCueId | null {
    return this.musicVoices[this.currentVoiceIndex]?.cue ?? null;
  }

  public get isSuspended(): boolean {
    return this.suspended;
  }

  public reset(): void {
    for (const voice of this.musicVoices) {
      voice.source.stop();
      voice.source.clip = null;
      voice.source.volume = 0;
      voice.cue = null;
    }
    this.currentVoiceIndex = 0;
    this.outgoingVoiceIndex = null;
    this.requestedCue = null;
    this.transitionElapsed = 0;
    this.transitionDuration = 0;
  }

  public destroy(): void {
    this.destroyed = true;
    for (const voice of this.musicVoices) {
      voice.source.stop();
      voice.node.destroy();
    }
    for (const source of this.ambienceSources) {
      source.stop();
      source.node.destroy();
    }
    for (const clip of this.musicClips.values()) assetManager.releaseAsset(clip);
    for (const clip of this.ambienceClips) assetManager.releaseAsset(clip);
    this.musicClips.clear();
    this.ambienceClips.length = 0;
  }

  private loadMusic(): void {
    resources.loadDir('audio/music', AudioClip, (error, clips) => {
      if (this.destroyed) return;
      if (error) {
        this.musicLoadError = String(error);
        return;
      }
      this.musicLoadError = null;
      for (const clip of clips) {
        const cue = musicCueId(clip.name);
        if (cue !== null) this.musicClips.set(cue, clip);
      }
      if (this.requestedCue !== null && !this.settings.musicMuted && !this.suspended) {
        this.ensureCue(this.requestedCue);
      }
    });
  }

  private loadAmbience(): void {
    resources.loadDir('audio/ambience', AudioClip, (error, clips) => {
      if (this.destroyed) return;
      if (error) {
        this.ambienceLoadError = String(error);
        return;
      }
      this.ambienceLoadError = null;
      this.ambienceClips.push(...clips.sort((left, right) => left.name.localeCompare(right.name)));
      for (let index = 0; index < this.ambienceSources.length; index += 1) {
        const source = this.ambienceSources[index];
        source.clip = this.ambienceClips[index] ?? null;
        source.loop = true;
        source.volume = AMBIENCE_VOLUMES[index];
        if (source.clip !== null && !this.settings.musicMuted && !this.suspended) source.play();
      }
    });
  }

  private ensureCue(cue: MusicCueId): void {
    const current = this.musicVoices[this.currentVoiceIndex];
    if (current.cue === cue) return;
    const clip = this.musicClips.get(cue);
    if (clip === undefined) return;
    if (current.cue === null) {
      current.cue = cue;
      current.source.clip = clip;
      current.source.loop = musicCueLoops(cue);
      current.source.volume = MUSIC_VOLUME;
      current.source.play();
      return;
    }

    const incomingIndex = this.currentVoiceIndex === 0 ? 1 : 0;
    const incoming = this.musicVoices[incomingIndex];
    incoming.source.stop();
    incoming.cue = cue;
    incoming.source.clip = clip;
    incoming.source.loop = musicCueLoops(cue);
    incoming.source.volume = 0;
    incoming.source.play();
    this.outgoingVoiceIndex = this.currentVoiceIndex;
    this.currentVoiceIndex = incomingIndex;
    this.transitionElapsed = 0;
    this.transitionDuration = musicCrossfadeSeconds(current.cue, cue);
  }

  private advanceTransition(deltaSeconds: number): void {
    if (this.outgoingVoiceIndex === null || this.settings.musicMuted || this.suspended) return;
    this.transitionElapsed += Math.max(0, deltaSeconds);
    const progress = this.transitionDuration <= 0
      ? 1
      : Math.min(1, this.transitionElapsed / this.transitionDuration);
    const incoming = this.musicVoices[this.currentVoiceIndex].source;
    const outgoing = this.musicVoices[this.outgoingVoiceIndex].source;
    incoming.volume = Math.sin(progress * Math.PI / 2) * MUSIC_VOLUME;
    outgoing.volume = Math.cos(progress * Math.PI / 2) * MUSIC_VOLUME;
    if (progress < 1) return;
    outgoing.stop();
    outgoing.clip = null;
    this.musicVoices[this.outgoingVoiceIndex].cue = null;
    this.outgoingVoiceIndex = null;
  }

  private pauseAll(): void {
    for (const voice of this.musicVoices) voice.source.pause();
    for (const source of this.ambienceSources) source.pause();
  }

  private resumeAll(): void {
    if (this.requestedCue !== null) this.ensureCue(this.requestedCue);
    for (const voice of this.musicVoices) {
      if (voice.source.clip !== null) voice.source.play();
    }
    for (const source of this.ambienceSources) {
      if (source.clip !== null) source.play();
    }
  }
}

function musicCueId(name: string): MusicCueId | null {
  const normalized = name.toLowerCase().replace(/_/g, '-');
  return normalized === 'bgm-gather'
    || normalized === 'bgm-warning'
    || normalized === 'bgm-assault'
    || normalized === 'bgm-growth'
    || normalized === 'bgm-final'
    || normalized === 'bgm-victory'
    || normalized === 'bgm-defeat'
    ? normalized
    : null;
}
