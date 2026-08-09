export interface ResolvableAnimation {
  readonly fps: number;
  readonly loop: boolean;
  readonly frames: readonly string[];
}

export function resolveFrame(
  definition: ResolvableAnimation,
  actionStartedAt: number,
  now: number,
): string {
  if (definition.frames.length === 0) throw new Error('animation has no frames');
  const elapsed = Math.max(0, now - actionStartedAt);
  const rawIndex = Math.floor(elapsed * definition.fps);
  const frameIndex = definition.loop
    ? rawIndex % definition.frames.length
    : Math.min(rawIndex, definition.frames.length - 1);
  return definition.frames[frameIndex];
}
