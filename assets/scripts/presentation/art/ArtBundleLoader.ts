import { assetManager, JsonAsset, SpriteFrame } from 'cc';

import type { RuntimeArtManifest } from './ArtManifest';
import { RuntimeArtCatalog } from './RuntimeArtCatalog';

export type ArtBundleLoadResult =
  | { readonly ok: true; readonly catalog: RuntimeArtCatalog<SpriteFrame> }
  | { readonly ok: false; readonly error: string };

export function loadArtBundle(done: (result: ArtBundleLoadResult) => void): void {
  assetManager.loadBundle('art', (bundleError, bundle) => {
    if (bundleError || !bundle) {
      done({ ok: false, error: `art bundle: ${formatError(bundleError)}` });
      return;
    }

    bundle.load('runtime/manifests/art-manifest', JsonAsset, (manifestError, manifestAsset) => {
      if (manifestError || !manifestAsset) {
        done({ ok: false, error: `art manifest: ${formatError(manifestError)}` });
        return;
      }

      bundle.loadDir('runtime', SpriteFrame, (framesError, frames) => {
        if (framesError) {
          done({ ok: false, error: `art sprite frames: ${formatError(framesError)}` });
          return;
        }

        try {
          const manifest = manifestAsset.json as unknown as RuntimeArtManifest;
          done({ ok: true, catalog: RuntimeArtCatalog.from(manifest, frames) });
        } catch (error) {
          done({ ok: false, error: `art manifest validation: ${formatError(error)}` });
        }
      });
    });
  });
}

function formatError(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error === null || error === undefined) return 'unknown error';
  return String(error);
}
