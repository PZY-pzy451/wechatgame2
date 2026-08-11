import { readFile, writeFile } from 'node:fs/promises';

const ledgerPath = new URL('../art_source/asset-ledger.json', import.meta.url);
const ledger = JSON.parse(await readFile(ledgerPath, 'utf8'));

const codeNative = new Map([
  ['VFX-BUILD-001', ['assets/scripts/presentation/resource/BuildFundingPresenter.ts']],
  ['VFX-BUILD-COMPLETE-001', ['assets/scripts/presentation/resource/ResourceTokenPresenter.ts']],
  ['VFX-COLLECT-001', ['assets/scripts/presentation/resource/ResourceTokenPresenter.ts']],
  ['VFX-DEFEAT-001', ['assets/scripts/presentation/art/ActorMotion.ts', 'assets/scripts/presentation/resource/ResourceTokenPresenter.ts']],
  ['VFX-DEPOSIT-001', ['assets/scripts/presentation/resource/ResourceTokenPresenter.ts']],
  ['VFX-HIT-HERO-001', ['assets/scripts/presentation/art/ActorMotion.ts']],
  ['VFX-INTERACT-RING-001', ['assets/scripts/presentation/BattleView.ts']],
  ['VFX-PROGRESS-RING-001', ['assets/scripts/presentation/resource/ResourceNodePresenter.ts', 'assets/scripts/presentation/BattleView.ts']],
  ['VFX-RESPAWN-001', ['assets/scripts/presentation/art/ActorMotion.ts']],
  ['VFX-WARNING-001', ['assets/scripts/presentation/BattleView.ts', 'assets/scripts/ui/BattleHud.ts']],
  ['ICON-GROWTH-001', ['assets/scripts/ui/BattleHud.ts']],
  ['ICON-MAP-001', ['assets/scripts/ui/BattleHud.ts']],
  ['ICON-RESOURCE-001', ['assets/scripts/presentation/UiKit.ts', 'assets/scripts/ui/BattleHud.ts']],
  ['UI-BACKPACK-001', ['assets/scripts/ui/BattleHud.ts']],
  ['UI-BUTTON-001', ['assets/scripts/presentation/UiKit.ts']],
  ['UI-COREBAR-001', ['assets/scripts/ui/BattleHud.ts']],
  ['UI-JOYSTICK-001', ['assets/scripts/ui/BattleHud.ts']],
  ['UI-MINIMAP-001', ['assets/scripts/ui/BattleHud.ts']],
  ['UI-PANEL-001', ['assets/scripts/presentation/UiKit.ts']],
  ['UI-PANEL-002', ['assets/scripts/ui/BattleHud.ts']],
  ['UI-PANEL-003', ['assets/scripts/ui/BattleHud.ts']],
  ['UI-RECAP-001', ['assets/scripts/ui/ResultPanel.ts']],
  ['UI-RESULT-DEFEAT-001', ['assets/scripts/ui/ResultPanel.ts']],
  ['UI-RESULT-VICTORY-001', ['assets/scripts/ui/ResultPanel.ts']],
  ['UI-RETURN-001', ['assets/scripts/ui/ResultPanel.ts']],
  ['UI-SKILL-001', ['assets/scripts/ui/BattleHud.ts']],
  ['UI-TOAST-001', ['assets/scripts/ui/BattleHud.ts']],
]);

const generated = new Map([
  ['MKT-GROWTH-001', [
    'art_source/generated/MKT-GROWTH-001/source/MKT-GROWTH-001_source_v001.png',
    'art_source/approved/MKT-GROWTH-001/MKT-GROWTH-001_approved_v001.png',
  ]],
  ['MKT-ICON-001', [
    'art_source/generated/MKT-ICON-001/source/MKT-ICON-001_source_v001.png',
    'art_source/approved/MKT-ICON-001/MKT-ICON-001_approved_v001.png',
  ]],
  ['MKT-KEYART-001', [
    'art_source/generated/MKT-KEYART-001/source/MKT-KEYART-001_source_v001.png',
    'art_source/approved/MKT-KEYART-001/MKT-KEYART-001_approved_v001.png',
  ]],
  ['MKT-LOADING-001', [
    'art_source/generated/MKT-LOADING-001/source/MKT-LOADING-001_source_v001.png',
    'art_source/approved/MKT-LOADING-001/MKT-LOADING-001_approved_v001.png',
  ]],
  ['MKT-LOGO-001', [
    'art_source/generated/MKT-LOGO-001/source/MKT-LOGO-001_source_v001.png',
    'art_source/generated/MKT-LOGO-001/source/MKT-LOGO-001_source_v002_chroma.png',
    'art_source/approved/MKT-LOGO-001/MKT-LOGO-001_approved_v002.png',
  ]],
  ['MKT-SCREEN-001', [
    'art_source/generated/MKT-SCREEN-001/source/MKT-SCREEN-001_gather_v001.png',
    'art_source/generated/MKT-SCREEN-001/source/MKT-SCREEN-001_assault_v001.png',
    'art_source/generated/MKT-SCREEN-001/source/MKT-SCREEN-001_result_v001.png',
    'art_source/approved/MKT-SCREEN-001/MKT-SCREEN-001_gather_approved_v001.png',
    'art_source/approved/MKT-SCREEN-001/MKT-SCREEN-001_assault_approved_v001.png',
    'art_source/approved/MKT-SCREEN-001/MKT-SCREEN-001_result_approved_v001.png',
  ]],
  ['MKT-QRFRAME-001', [
    'art_source/generated/MKT-QRFRAME-001/source/MKT-QRFRAME-001_source_v001_chroma.png',
    'art_source/approved/MKT-QRFRAME-001/MKT-QRFRAME-001_approved_v001.png',
  ]],
  ['MKT-SHARE-001', [
    'art_source/generated/MKT-SHARE-001/source/MKT-SHARE-001_source_v001.png',
    'art_source/generated/MKT-SHARE-001/source/MKT-SHARE-001_source_v002.png',
    'art_source/approved/MKT-SHARE-001/MKT-SHARE-001_approved_v002.png',
  ]],
]);

for (const asset of ledger) {
  const runtimeFiles = codeNative.get(asset.id);
  if (runtimeFiles !== undefined) {
    asset.status = 'integrated';
    asset.rightsStatus = 'internal';
    asset.sourceFiles = runtimeFiles;
    asset.runtimeFiles = runtimeFiles;
    asset.notes = [...new Set([
      ...(asset.notes ?? []),
      'Code-native Cocos Graphics/Label implementation integrated and verified in the web build on 2026-08-10; no baked runtime text.',
    ])];
  }
  const sourceFiles = generated.get(asset.id);
  if (sourceFiles !== undefined) {
    asset.status = 'approved';
    asset.rightsStatus = 'original-generated';
    asset.sourceFiles = sourceFiles;
    asset.notes = [...new Set([
      ...(asset.notes ?? []),
      asset.id === 'MKT-SCREEN-001'
        ? 'Uses only real Cocos web-build captures; no unimplemented mechanics are depicted.'
        : 'Original generated marketing master approved against AD-001/004/006 on 2026-08-10.',
    ])];
  }
}

await writeFile(ledgerPath, `${JSON.stringify(ledger, null, 2)}\n`, 'utf8');
