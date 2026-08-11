import { describe, expect, it } from 'vitest';

import { MatchPhase } from '../../assets/scripts/battle/MatchPhase';
import {
  createGrowthState,
  rollUpgradeChoices,
  type GrowthRoute,
} from '../../assets/scripts/domain/GrowthRules';
import {
  LocalMatchSimulation,
  type LocalMatchSnapshot,
  type TeamId,
} from '../../assets/scripts/simulation/LocalMatchSimulation';

function runFor(simulation: LocalMatchSimulation, seconds: number, step = 0.1): LocalMatchSnapshot {
  for (let elapsed = 0; elapsed < seconds; elapsed += step) simulation.update(step);
  return simulation.getSnapshot();
}

function seedOffering(route: GrowthRoute): number {
  for (let seed = 1; seed <= 100; seed += 1) {
    if (rollUpgradeChoices(seed, createGrowthState()).some((choice) => choice.route === route)) {
      return seed;
    }
  }
  throw new Error(`expected a deterministic seed offering ${route}`);
}

function advanceAndChooseGrowth(
  simulation: LocalMatchSimulation,
  route: GrowthRoute,
  nextLevel: number,
): LocalMatchSnapshot {
  for (let index = 0; index < 5000; index += 1) {
    const snapshot = simulation.getSnapshot();
    const choice = snapshot.pendingGrowthChoices.blue.find(
      (candidate) => candidate.route === route && candidate.nextLevel === nextLevel,
    );
    if (choice !== undefined) {
      expect(simulation.chooseGrowth('blue', route)).toBe(true);
      return simulation.getSnapshot();
    }
    simulation.update(0.05);
  }
  throw new Error(`timed out waiting for ${route} level ${nextLevel}`);
}

describe('LocalMatchSimulation', () => {
  it('starts a weak two-side match with a visible threat countdown', () => {
    const snapshot = new LocalMatchSimulation({ botTeams: ['red'] }).getSnapshot();

    expect(snapshot.match).toMatchObject({
      phase: MatchPhase.Gather,
      waveNumber: 1,
      threatLevel: 1,
    });
    expect(snapshot.players.blue.growth.heroScale).toBe(1);
    expect(snapshot.players.blue.resourceContribution).toMatchObject({
      contribution: 0,
      formStage: 0,
    });
    expect(snapshot.players.blue.combatTargetId).toBeNull();
    expect(snapshot.players.blue.weaponAttackSequence).toBe(0);
    expect(snapshot.players.blue.weaponEmpowered).toBe(false);
    expect(snapshot.players.blue.maxHp).toBe(90);
    expect(snapshot.players.blue.armyVisualCount).toBe(2);
    expect(snapshot.players.blue.coreHp).toBe(snapshot.players.blue.maxCoreHp);
    expect(snapshot.incomingWave).toBeNull();
  });

  it('applies a compact pace profile to every director phase without changing standard defaults', () => {
    const standard = new LocalMatchSimulation({ botTeams: ['red'] }).getSnapshot();
    const compact = new LocalMatchSimulation({
      botTeams: ['red'],
      paceProfile: 'compact',
    }).getSnapshot();

    expect(standard.match.remainingSeconds).toBe(50);
    expect(compact.match.remainingSeconds).toBe(36);
  });

  it('rotates physical spawn slots without changing team identity or fixed build ownership', () => {
    const baseline = new LocalMatchSimulation({ playerCount: 2 }).getSnapshot();
    const rotated = new LocalMatchSimulation({ playerCount: 2, spawnRotation: 1 }).getSnapshot();

    expect(rotated.players.blue.id).toBe('blue');
    expect(rotated.players.blue.spawnSlot).toBe('red');
    expect(rotated.players.red.spawnSlot).toBe('blue');
    expect(rotated.players.blue.homePosition).toEqual(baseline.players.red.homePosition);
    expect(rotated.players.red.homePosition).toEqual(baseline.players.blue.homePosition);
    expect(rotated.buildings.filter((site) => site.teamId === 'blue').map((site) => site.position))
      .toEqual(baseline.buildings.filter((site) => site.teamId === 'red').map((site) => site.position));
  });

  it('exposes diagnostic bot-personality overrides without changing team identity', () => {
    const snapshot = new LocalMatchSimulation({
      playerCount: 2,
      botTeams: ['blue', 'red'],
      botPersonalities: { blue: 'raider', red: 'economy' },
    }).getSnapshot();

    expect(snapshot.players.blue).toMatchObject({ id: 'blue', botPersonality: 'raider' });
    expect(snapshot.players.red).toMatchObject({ id: 'red', botPersonality: 'economy' });
  });

  it('supports a code-only fixed growth route for causal mirror experiments', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['blue', 'red'],
      phaseDurationScale: 0.02,
      forcedGrowthRoutes: { blue: 'territory', red: 'body' },
    });
    let snapshot = simulation.getSnapshot();
    for (let index = 0; index < 1000 && snapshot.players.blue.growth.mainRoute === null; index += 1) {
      simulation.update(0.02);
      snapshot = simulation.getSnapshot();
    }

    expect(snapshot.players.blue.growth.mainRoute).toBe('territory');
    expect(snapshot.players.red.growth.mainRoute).toBe('body');
    expect(snapshot.playtestTelemetry.growthDecisions.blue.botChoices).toBe(1);
  });

  it('exposes bounded playtest telemetry from the simulation event stream', () => {
    const simulation = new LocalMatchSimulation({ botTeams: ['blue', 'red'] });
    const initial = simulation.getSnapshot();

    expect(initial.playtestTelemetry.activeTeamIds).toEqual(['blue', 'red']);
    expect(Object.keys(initial.playtestTelemetry.totals)).toEqual([
      'blue',
      'red',
      'amber',
      'violet',
    ]);

    const afterGathering = runFor(simulation, 12);
    expect(afterGathering.playtestTelemetry.milestones.blue.firstCollectSeconds).not.toBeNull();
    expect(afterGathering.playtestTelemetry.totals.blue.collected).toBeGreaterThan(0);
    expect('events' in afterGathering.playtestTelemetry).toBe(false);
  });

  it('exposes warning direction and featured monster silhouettes before a wave arrives', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['red'],
      phaseDurationScale: 0.02,
    });
    let snapshot = simulation.getSnapshot();
    for (let index = 0; index < 500 && snapshot.match.phase !== MatchPhase.Warning; index += 1) {
      simulation.update(0.05);
      snapshot = simulation.getSnapshot();
    }

    expect(snapshot.match.phase).toBe(MatchPhase.Warning);
    expect(snapshot.incomingWave).toEqual({
      directions: ['north'],
      featuredArchetypes: ['melee'],
      totalCount: 8,
    });
    expect(snapshot.match.remainingSeconds).toBeGreaterThan(0);
  });

  it('lets bots collect, return, auto-deposit, and complete a fixed build site', () => {
    const simulation = new LocalMatchSimulation({ botTeams: ['blue', 'red'] });
    const observedEvents: LocalMatchSnapshot['events'][number][] = [];
    let lastSerial = 0;
    let snapshot = simulation.getSnapshot();
    for (let index = 0; index < 280; index += 1) {
      simulation.update(0.1);
      snapshot = simulation.getSnapshot();
      const fresh = snapshot.events.filter((event) => event.serial > lastSerial);
      observedEvents.push(...fresh);
      lastSerial = fresh[fresh.length - 1]?.serial ?? lastSerial;
    }

    expect(snapshot.players.blue.totalDeposited).toBeGreaterThan(0);
    expect(snapshot.players.blue.resourceContribution.contribution).toBe(
      snapshot.players.blue.resourceContribution.depositedMaterial
        + snapshot.players.blue.resourceContribution.depositedSoul * 2,
    );
    expect(snapshot.buildings.some((site) => site.teamId === 'blue' && site.level > 0)).toBe(true);
    const completed = snapshot.buildings.find((site) => site.teamId === 'blue' && site.level > 0);
    expect(completed?.hp).toBe(completed?.maxHp);
    expect(completed?.hp).toBeGreaterThan(0);
    for (const building of snapshot.buildings) {
      expect(Number.isFinite(building.materialFundedRatio)).toBe(true);
      expect(Number.isFinite(building.soulFundedRatio)).toBe(true);
      expect(building.materialFundedRatio).toBeGreaterThanOrEqual(0);
      expect(building.materialFundedRatio).toBeLessThanOrEqual(1);
      expect(building.soulFundedRatio).toBeGreaterThanOrEqual(0);
      expect(building.soulFundedRatio).toBeLessThanOrEqual(1);
    }
    expect(observedEvents.some((event) => event.code === 'BUILD_COMPLETE')).toBe(true);

    const collect = observedEvents.find((event) => event.code === 'COLLECT');
    const deposit = observedEvents.find((event) => event.code === 'DEPOSIT');
    const funded = observedEvents.find((event) => event.code === 'BUILD_FUNDED');
    expect(collect).toMatchObject({
      resourceType: expect.stringMatching(/material|soul/),
      sourceId: expect.any(String),
      targetId: expect.any(String),
      atSeconds: expect.any(Number),
    });
    expect(collect?.sourcePosition).toBeDefined();
    expect(collect?.targetPosition).toBeDefined();
    expect(deposit?.targetPosition).toBeDefined();
    expect(funded?.targetId).toEqual(expect.any(String));
  });

  it('lets bot personality choose growth instead of accepting the first offered card', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['blue', 'red'],
      phaseDurationScale: 0.02,
      seed: 11,
    });
    let snapshot = simulation.getSnapshot();
    for (let index = 0; index < 3000; index += 1) {
      simulation.update(0.05);
      snapshot = simulation.getSnapshot();
      if (snapshot.players.blue.mainRoute !== null && snapshot.players.red.mainRoute !== null) break;
    }

    expect(snapshot.players.blue.mainRoute).toBe('economy');
    expect(snapshot.players.red.mainRoute).toBe('equipment');
  });

  it('lets bots use the same active-skill and retreat rules exposed to human players', () => {
    const simulation = new LocalMatchSimulation({
      playerCount: 4,
      botTeams: ['blue', 'red', 'amber', 'violet'],
      phaseDurationScale: 1,
      seed: 11,
    });
    const snapshot = runFor(simulation, 240, 0.1);
    const activeBots = snapshot.playtestTelemetry.activeTeamIds;

    expect(activeBots.some(
      (teamId) => snapshot.playtestTelemetry.milestones[teamId].firstSkillSeconds !== null,
    )).toBe(true);
    expect(activeBots.some(
      (teamId) => snapshot.playtestTelemetry.milestones[teamId].firstRetreatSeconds !== null,
    )).toBe(true);
  });

  it('keeps a valid bot gather target committed for short readable movement', () => {
    const simulation = new LocalMatchSimulation({ botTeams: ['red'], seed: 9 });
    let snapshot = simulation.getSnapshot();
    for (let index = 0; index < 80; index += 1) {
      simulation.update(0.05);
      snapshot = simulation.getSnapshot();
      if (snapshot.players.red.botIntent === 'collect') break;
    }
    const targetId = snapshot.players.red.botIntentTargetId;
    expect(snapshot.players.red.botIntent).toBe('collect');
    expect(targetId).toEqual(expect.any(String));

    for (let index = 0; index < 5; index += 1) {
      const target = snapshot.resources.find((resource) => resource.id === targetId);
      const carried = snapshot.players.red.carried;
      if (target === undefined || target.remaining <= 0) break;
      if (carried.material + carried.soul >= carried.capacity) break;
      simulation.update(0.1);
      snapshot = simulation.getSnapshot();
      expect(snapshot.players.red.botIntent).toBe('collect');
      expect(snapshot.players.red.botIntentTargetId).toBe(targetId);
    }
  });

  it('does not rapidly reverse a bot across the same arrival point', () => {
    const simulation = new LocalMatchSimulation({ botTeams: ['red'], seed: 9 });
    let previous = simulation.getSnapshot().players.red.position;
    let lastMotion: { x: number; y: number; magnitude: number; at: number } | null = null;
    let rapidReversals = 0;

    for (let index = 0; index < 400; index += 1) {
      simulation.update(0.05);
      const snapshot = simulation.getSnapshot();
      const player = snapshot.players.red;
      const motion = {
        x: player.position.x - previous.x,
        y: player.position.y - previous.y,
      };
      const magnitude = Math.hypot(motion.x, motion.y);
      if (
        lastMotion !== null
        && magnitude > 2
        && lastMotion.magnitude > 2
        && snapshot.elapsedSeconds - lastMotion.at <= 0.3
        && player.retreatState !== 'traveling'
      ) {
        const dot = (motion.x * lastMotion.x + motion.y * lastMotion.y)
          / (magnitude * lastMotion.magnitude);
        if (dot < -0.8) rapidReversals += 1;
      }
      if (magnitude > 2) {
        lastMotion = { ...motion, magnitude, at: snapshot.elapsedSeconds };
      }
      previous = player.position;
    }

    expect(rapidReversals).toBe(0);
  });

  it('funds two construction slots in parallel without a build menu or manual selection', () => {
    const simulation = new LocalMatchSimulation({ botTeams: [] });

    simulation.update(0.1);
    const fundedTargets = simulation.getSnapshot().events
      .filter((event) => event.code === 'BUILD_FUNDED' && event.teamId === 'blue')
      .map((event) => event.targetId);

    expect(fundedTargets).toContain('blue-tower');
    expect(fundedTargets).toContain('blue-barracks');
    expect(fundedTargets).not.toContain('blue-territoryMarker');
  });

  it('changes automatic build priority by approaching an own fixed site', () => {
    const simulation = new LocalMatchSimulation({ botTeams: ['red'] });
    expect(simulation.getSnapshot().players.blue.buildPriority).toBe('tower');

    const initialBarracks = simulation.getSnapshot().buildings.find(
      (building) => building.id === 'blue-barracks',
    );
    if (initialBarracks === undefined) throw new Error('blue barracks fixture must exist');
    let snapshot = simulation.getSnapshot();
    for (let index = 0; index < 20; index += 1) {
      const blue = snapshot.players.blue;
      simulation.setMoveInput('blue', {
        x: initialBarracks.position.x - blue.position.x,
        y: initialBarracks.position.y - blue.position.y,
      });
      simulation.update(0.05);
      snapshot = simulation.getSnapshot();
      if (snapshot.players.blue.buildPriority === 'barracks') break;
    }
    simulation.setMoveInput('blue', { x: 0, y: 0 });

    expect(snapshot.players.blue.buildPriority).toBe('barracks');
    expect(snapshot.players.blue.buildCommitmentRemaining).toBeGreaterThan(9);
    expect(snapshot.players.blue.delayedBuildTypes).toContain('tower');
    const changes = snapshot.events.filter((event) => event.code === 'BUILD_PRIORITY_CHANGED');
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ teamId: 'blue', targetId: 'blue-barracks' });
    const fundingAfterChange = snapshot.events.filter(
      (event) => event.code === 'BUILD_FUNDED'
        && event.teamId === 'blue'
        && event.serial > changes[0].serial,
    );
    expect(fundingAfterChange[0]?.targetId).toBe('blue-barracks');
    expect(snapshot.buildings.find((building) => building.id === 'blue-barracks')?.materialFundedRatio)
      .toBeGreaterThan(0);

    simulation.update(10.1);
    expect(simulation.getSnapshot().players.blue).toMatchObject({
      buildPriority: 'tower',
      buildCommitmentRemaining: 0,
      delayedBuildTypes: [],
    });
  });

  it('offers three routes and applies a visible body choice', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['red'],
      phaseDurationScale: 0.02,
    });

    let snapshot = simulation.getSnapshot();
    for (let index = 0; index < 400 && snapshot.match.phase !== MatchPhase.GrowthChoice; index += 1) {
      simulation.update(0.05);
      snapshot = simulation.getSnapshot();
    }

    expect(snapshot.pendingGrowthChoices.blue).toHaveLength(3);
    const body = snapshot.pendingGrowthChoices.blue.find((choice) => choice.route === 'body');
    if (body === undefined) throw new Error('test seed should expose the body route');
    simulation.chooseGrowth('blue', body.route);

    const afterChoice = simulation.getSnapshot();
    expect(afterChoice.players.blue.growth.heroScale).toBeGreaterThan(1);
    expect(afterChoice.playtestTelemetry.growthDecisions.blue).toMatchObject({
      choices: 1,
      playerChoices: 1,
      botChoices: 0,
      timeouts: 0,
    });
  });

  it('shows and applies the visible middle-card timeout instead of silently choosing first', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['red'],
      phaseDurationScale: 0.02,
    });
    let snapshot = simulation.getSnapshot();
    for (let index = 0; index < 1000 && snapshot.match.phase !== MatchPhase.GrowthChoice; index += 1) {
      simulation.update(0.01);
      snapshot = simulation.getSnapshot();
    }

    expect(snapshot.pendingGrowthChoices.blue).toHaveLength(3);
    expect(snapshot.growthDecisions.blue.autoCardSlot).toBe(1);
    const timeoutRoute = snapshot.pendingGrowthChoices.blue[1].route;
    simulation.update(Math.max(0.01, snapshot.match.remainingSeconds - 0.015));
    snapshot = simulation.getSnapshot();
    expect(snapshot.growthDecisions.blue.autoChoiceVisible).toBe(true);
    expect(snapshot.growthDecisions.blue.autoRoute).toBe(timeoutRoute);

    simulation.update(0.03);
    snapshot = simulation.getSnapshot();
    expect(snapshot.players.blue.growth.mainRoute).toBe(timeoutRoute);
    expect(snapshot.playtestTelemetry.growthDecisions.blue).toMatchObject({
      choices: 1,
      timeouts: 1,
      cardSlotCounts: [0, 1, 0],
    });
  });

  it('exposes the next wave threat while presenting growth choices', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['red'],
      phaseDurationScale: 0.01,
    });

    let snapshot = simulation.getSnapshot();
    for (
      let index = 0;
      index < 2000 && !(
        snapshot.match.phase === MatchPhase.GrowthChoice
        && snapshot.match.waveNumber === 3
      );
      index += 1
    ) {
      simulation.update(0.05);
      snapshot = simulation.getSnapshot();
    }

    expect(snapshot.match.threatLevel).toBe(5);
    expect(snapshot.nextThreatLevel).toBe(7);
  });

  it('synchronizes body health and economy carrying capacity with live player state', () => {
    const bodySimulation = new LocalMatchSimulation({
      botTeams: ['red'],
      phaseDurationScale: 0.01,
      seed: seedOffering('body'),
    });
    const bodySnapshot = advanceAndChooseGrowth(bodySimulation, 'body', 1);

    expect(bodySnapshot.players.blue.maxHp).toBe(113);
    expect(bodySnapshot.players.blue.hp).toBe(113);

    const economySimulation = new LocalMatchSimulation({
      botTeams: ['red'],
      phaseDurationScale: 0.01,
      seed: seedOffering('economy'),
    });
    advanceAndChooseGrowth(economySimulation, 'economy', 1);
    const economySnapshot = advanceAndChooseGrowth(economySimulation, 'economy', 2);

    expect(economySnapshot.players.blue.carried.capacity).toBe(140);
    expect(economySnapshot.players.blue.growth.carryCapacity).toBe(140);
  });

  it('moves the human hero but keeps collection and combat automatic', () => {
    const simulation = new LocalMatchSimulation({ botTeams: ['red'] });
    const before = simulation.getSnapshot().players.blue;

    simulation.setMoveInput('blue', { x: 1, y: 0 });
    simulation.update(1);
    const after = simulation.getSnapshot().players.blue;

    expect(after.position.x).toBeGreaterThan(before.position.x);
    expect(after.position.y).toBe(before.position.y);
    expect(after.facing).toBe('right');
    expect(after.actionState).toBe('move');
    expect(after.actionStartedAt).toBeGreaterThanOrEqual(0);
    expect(simulation.getSnapshot().interactionMode).toBe('proximity-only');
  });

  it('fires one route skill at the nearest valid threat and starts cooldown', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['red'],
      phaseDurationScale: 0.01,
      seed: seedOffering('equipment'),
    });
    advanceAndChooseGrowth(simulation, 'equipment', 1);

    let targetHp = 0;
    let targetId: string | null = null;
    for (let index = 0; index < 3000 && targetId === null; index += 1) {
      simulation.update(0.05);
      const snapshot = simulation.getSnapshot();
      const target = snapshot.monsters
        .filter((monster) => monster.hp > 0)
        .sort((left, right) => {
          const player = snapshot.players.blue.position;
          return Math.hypot(left.position.x - player.x, left.position.y - player.y) -
            Math.hypot(right.position.x - player.x, right.position.y - player.y);
        })[0];
      if (target === undefined) continue;
      simulation.setMoveInput('blue', {
        x: target.position.x - snapshot.players.blue.position.x,
        y: target.position.y - snapshot.players.blue.position.y,
      });
      if (
        Math.hypot(
          target.position.x - snapshot.players.blue.position.x,
          target.position.y - snapshot.players.blue.position.y,
        ) <= 170
      ) {
        simulation.setMoveInput('blue', { x: 0, y: 0 });
        targetId = target.id;
        targetHp = target.hp;
      }
    }

    expect(targetId).not.toBeNull();
    expect(simulation.activateSkill('blue')).toBe(true);
    const after = simulation.getSnapshot();
    expect(after.players.blue.activeSkillCooldown).toBeGreaterThan(0);
    expect(after.players.blue.actionState).toBe('skill');
    expect(after.monsters.find((monster) => monster.id === targetId)?.hp).toBeLessThan(targetHp);
    expect(simulation.activateSkill('blue')).toBe(false);
  });

  it('charges an interruptible retreat and then travels to the home safe point', () => {
    const simulation = new LocalMatchSimulation({ botTeams: [] });
    simulation.setMoveInput('blue', { x: 1, y: 0 });
    simulation.update(1);
    simulation.setMoveInput('blue', { x: 0, y: 0 });
    const away = simulation.getSnapshot().players.blue.position;

    expect(simulation.requestRetreat('blue')).toBe(true);
    simulation.update(0.4);
    const charging = simulation.getSnapshot().players.blue;
    expect(charging.position).toEqual(away);
    expect(charging.retreatState).toBe('charging');
    expect(charging.actionState).toBe('retreatCharge');

    simulation.update(1.5);
    const home = simulation.getSnapshot().players.blue;
    expect(home.retreatState).toBe('cooldown');
    expect(home.position).toEqual(home.homePosition);
    expect(home.retreatCooldown).toBeGreaterThan(0);
    expect(home.actionState).toBe('idle');
  });

  it('blocks combat actions while a growth choice owns player attention', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['red'],
      phaseDurationScale: 0.01,
      seed: seedOffering('body'),
    });
    advanceAndChooseGrowth(simulation, 'body', 1);

    let snapshot = simulation.getSnapshot();
    for (let index = 0; index < 5000 && snapshot.pendingGrowthChoices.blue.length === 0; index += 1) {
      simulation.update(0.05);
      snapshot = simulation.getSnapshot();
    }

    expect(snapshot.pendingGrowthChoices.blue.length).toBeGreaterThan(0);
    expect(simulation.activateSkill('blue')).toBe(false);
    expect(simulation.requestRetreat('blue')).toBe(false);
  });

  it('cancels retreat charging when an enemy hero lands a hit', () => {
    const simulation = new LocalMatchSimulation({ botTeams: [] });
    for (let index = 0; index < 100; index += 1) {
      const snapshot = simulation.getSnapshot();
      const blue = snapshot.players.blue.position;
      const red = snapshot.players.red.position;
      if (Math.hypot(red.x - blue.x, red.y - blue.y) <= 115) break;
      simulation.setMoveInput('blue', { x: red.x - blue.x, y: red.y - blue.y });
      simulation.setMoveInput('red', { x: blue.x - red.x, y: blue.y - red.y });
      simulation.update(0.05);
    }
    simulation.setMoveInput('blue', { x: 0, y: 0 });
    simulation.setMoveInput('red', { x: 0, y: 0 });

    expect(simulation.requestRetreat('blue')).toBe(true);
    const beforeHit = simulation.getSnapshot();
    simulation.setMoveInput('red', {
      x: beforeHit.players.blue.position.x - beforeHit.players.red.position.x,
      y: beforeHit.players.blue.position.y - beforeHit.players.red.position.y,
    });
    simulation.update(0.2);
    const interrupted = simulation.getSnapshot();

    expect(interrupted.players.blue.retreatState).toBe('cooldown');
    expect(interrupted.players.blue.retreatChargeRemaining).toBe(0);
    expect(interrupted.events.some((event) => event.code === 'RETREAT_INTERRUPTED')).toBe(true);
  });

  it('locks an automatic hero attack long enough for anticipation and contact frames', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['blue', 'red'],
      phaseDurationScale: 0.02,
      seed: 20260809,
    });

    let attackerId: 'blue' | 'red' | null = null;
    let attackStartedAt = -1;
    for (let index = 0; index < 2400 && attackerId === null; index += 1) {
      simulation.update(0.05);
      const snapshot = simulation.getSnapshot();
      for (const teamId of ['blue', 'red'] as const) {
        if (snapshot.players[teamId].actionState !== 'attack') continue;
        attackerId = teamId;
        attackStartedAt = snapshot.players[teamId].actionStartedAt;
        break;
      }
    }

    expect(attackerId).not.toBeNull();
    if (attackerId === null) throw new Error('expected a deterministic automatic attack');
    simulation.update(0.2);
    const duringLock = simulation.getSnapshot().players[attackerId];
    expect(duringLock.actionState).toBe('attack');
    expect(duringLock.actionStartedAt).toBe(attackStartedAt);
    expect(duringLock.combatTargetId).toEqual(expect.any(String));
    expect(duringLock.weaponAttackSequence).toBeGreaterThan(0);
  });

  it('marks every third successful tier-four weapon hit as an empowered sweep', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['blue', 'red'],
      forcedGrowthRoutes: { blue: 'equipment', red: 'equipment' },
      phaseDurationScale: 0.02,
      seed: 20260809,
    });
    let snapshot = simulation.getSnapshot();
    for (let index = 0; index < 8000; index += 1) {
      simulation.update(0.05);
      snapshot = simulation.getSnapshot();
      if (snapshot.players.blue.growth.weaponTier === 4 && snapshot.players.blue.weaponEmpowered) {
        break;
      }
    }

    expect(snapshot.players.blue.growth.weaponTier).toBe(4);
    expect(snapshot.players.blue.weaponEmpowered).toBe(true);
    expect(snapshot.players.blue.weaponAttackSequence % 3).toBe(0);
  });

  it('locks a monster strike instead of sliding through core damage', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['blue', 'red'],
      phaseDurationScale: 0.02,
      // Both bots avoid the army route so at least one monster reaches a core.
      seed: 8,
    });

    let monsterId: string | null = null;
    let actionStartedAt = -1;
    for (let index = 0; index < 2400 && monsterId === null; index += 1) {
      simulation.update(0.05);
      const attacker = simulation.getSnapshot().monsters.find(
        (monster) => monster.actionState === 'attack' || monster.actionState === 'quake',
      );
      if (attacker === undefined) continue;
      monsterId = attacker.id;
      actionStartedAt = attacker.actionStartedAt;
    }

    expect(monsterId).not.toBeNull();
    if (monsterId === null) throw new Error('expected a deterministic monster strike');
    simulation.update(0.2);
    const duringLock = simulation.getSnapshot().monsters.find((monster) => monster.id === monsterId);
    expect(duringLock?.actionState === 'attack' || duringLock?.actionState === 'quake').toBe(true);
    expect(duringLock?.actionStartedAt).toBe(actionStartedAt);
  });

  it('lets melee monsters retarget from the core to a nearby active hero', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['blue', 'red'],
      phaseDurationScale: 1,
      seed: 8,
    });

    let target = simulation.getSnapshot().monsters.find((monster) => monster.targetKind === 'hero');
    for (let index = 0; index < 2400 && target === undefined; index += 1) {
      simulation.update(0.05);
      target = simulation.getSnapshot().monsters.find((monster) => monster.targetKind === 'hero');
    }

    expect(target?.targetId).toMatch(/^(blue|red|amber|violet)$/);
  });

  it('holds a surviving monster hurt state for readable hit feedback', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['blue', 'red'],
      phaseDurationScale: 0.02,
      seed: 20260809,
    });

    let monsterId: string | null = null;
    let actionStartedAt = -1;
    for (let index = 0; index < 2400 && monsterId === null; index += 1) {
      simulation.update(0.05);
      const target = simulation.getSnapshot().monsters.find(
        (monster) => monster.actionState === 'hurt' && monster.hp > 0,
      );
      if (target === undefined) continue;
      monsterId = target.id;
      actionStartedAt = target.actionStartedAt;
    }

    expect(monsterId).not.toBeNull();
    if (monsterId === null) throw new Error('expected deterministic monster hit feedback');
    simulation.update(0.1);
    const duringLock = simulation.getSnapshot().monsters.find((monster) => monster.id === monsterId);
    expect(duringLock?.actionState).toBe('hurt');
    expect(duringLock?.actionStartedAt).toBe(actionStartedAt);
  });

  it('stages hero defeat before respawn and returns to idle only when active', () => {
    const simulation = new LocalMatchSimulation({ botTeams: [] });
    simulation.setMoveInput('blue', { x: 1, y: 0.3 });
    simulation.setMoveInput('red', { x: -1, y: -0.3 });

    for (let index = 0; index < 100; index += 1) {
      simulation.update(0.05);
      const snapshot = simulation.getSnapshot();
      const dx = snapshot.players.blue.position.x - snapshot.players.red.position.x;
      const dy = snapshot.players.blue.position.y - snapshot.players.red.position.y;
      if (Math.hypot(dx, dy) > 70) continue;
      simulation.setMoveInput('blue', { x: 0, y: 0 });
      simulation.setMoveInput('red', { x: 0, y: 0 });
      break;
    }

    let defeatedId: 'blue' | 'red' | null = null;
    for (let index = 0; index < 400 && defeatedId === null; index += 1) {
      simulation.update(0.05);
      const snapshot = simulation.getSnapshot();
      defeatedId = (['blue', 'red'] as const).find(
        (teamId) => snapshot.players[teamId].respawnRemaining > 0,
      ) ?? null;
    }

    expect(defeatedId).not.toBeNull();
    if (defeatedId === null) throw new Error('expected deterministic hero defeat');
    expect(simulation.getSnapshot().players[defeatedId].actionState).toBe('defeat');

    simulation.update(0.9);
    expect(simulation.getSnapshot().players[defeatedId].actionState).toBe('respawn');

    simulation.update(4);
    const activeAgain = simulation.getSnapshot().players[defeatedId];
    expect(activeAgain.respawnRemaining).toBe(0);
    expect(activeAgain.actionState).toBe('idle');
    expect(activeAgain.position).toEqual(activeAgain.homePosition);
    expect(activeAgain.recoveryObjective).not.toBeNull();
    expect(simulation.getSnapshot().playtestTelemetry.totals[defeatedId].recoveryObjectivesAssigned)
      .toBe(1);

    const objective = activeAgain.recoveryObjective;
    if (objective === null) throw new Error('respawn must expose a controllable world objective');
    for (let index = 0; index < 80; index += 1) {
      const player = simulation.getSnapshot().players[defeatedId];
      simulation.setMoveInput(defeatedId, {
        x: objective.position.x - player.position.x,
        y: objective.position.y - player.position.y,
      });
      simulation.update(0.05);
      if (simulation.getSnapshot().players[defeatedId].recoveryObjective === null) break;
    }
    expect(simulation.getSnapshot().players[defeatedId].recoveryObjective).toBeNull();
    expect(simulation.getSnapshot().playtestTelemetry.totals[defeatedId].recoveryObjectivesReached)
      .toBe(1);
  });

  it('drops carried resources into the battlefield so the victor can auto-collect them', () => {
    const simulation = new LocalMatchSimulation({ botTeams: [] });
    simulation.setMoveInput('blue', { x: 1, y: 0.18 });
    simulation.setMoveInput('red', { x: -1, y: -0.18 });
    simulation.update(0.8);
    simulation.setMoveInput('blue', { x: 0, y: 0 });
    simulation.setMoveInput('red', { x: 0, y: 0 });
    simulation.update(0.6);

    expect(simulation.getSnapshot().players.blue.carried.material).toBeGreaterThan(0);
    expect(simulation.getSnapshot().players.red.carried.material).toBeGreaterThan(0);

    simulation.setMoveInput('blue', { x: 1, y: 0.18 });
    simulation.setMoveInput('red', { x: -1, y: -0.18 });
    let met = false;
    for (let index = 0; index < 200; index += 1) {
      const snapshot = simulation.getSnapshot();
      const dx = snapshot.players.red.position.x - snapshot.players.blue.position.x;
      const dy = snapshot.players.red.position.y - snapshot.players.blue.position.y;
      if (Math.hypot(dx, dy) <= 70) {
        simulation.setMoveInput('blue', { x: 0, y: 0 });
        simulation.setMoveInput('red', { x: 0, y: 0 });
        met = true;
        break;
      }
      simulation.setMoveInput('blue', { x: dx, y: dy });
      simulation.setMoveInput('red', { x: -dx, y: -dy });
      simulation.update(0.05);
    }
    expect(met).toBe(true);
    for (let index = 0; index < 500; index += 1) {
      simulation.update(0.05);
      if (simulation.getSnapshot().events.some((event) => event.code === 'RESOURCE_DROPPED')) break;
    }
    const droppedSnapshot = simulation.getSnapshot();
    const droppedEvent = droppedSnapshot.events.find((event) => event.code === 'RESOURCE_DROPPED');
    const droppedResource = droppedSnapshot.resources.find(
      (resource) => resource.id === droppedEvent?.targetId,
    );
    const victorId = droppedEvent?.teamId === 'blue' ? 'red' : 'blue';

    expect(droppedResource).toMatchObject({
      sourceKind: 'defeat-drop',
      droppedByTeamId: droppedEvent?.teamId,
      pickupPriorityTeamId: victorId,
    });
    expect(droppedResource?.pickupPriorityRemaining).toBeGreaterThan(0);
    expect(droppedResource?.pickupPriorityRemaining).toBeLessThanOrEqual(1.5);
    expect(droppedResource?.expiresRemaining).toBeGreaterThan(11.9);
    expect(droppedSnapshot.events.find((event) => event.code === 'PLAYER_DEFEATED')?.message)
      .toMatch(/掉落\d+ · 保住\d+/);

    simulation.update(0.2);
    const events = simulation.getSnapshot().events;
    const drop = events.find((event) => event.code === 'RESOURCE_DROPPED');

    expect(drop?.targetId).toMatch(/^drop-/);
    expect(events.some((event) => event.code === 'COLLECT' && event.sourceId === drop?.targetId))
      .toBe(true);
    expect(events.some(
      (event) => event.code === 'RESOURCE_PICKED_UP'
        && event.sourceId === drop?.targetId
        && event.teamId === victorId,
    )).toBe(true);
  });

  it('keeps a defeated monster in dissolve long enough to animate before removal', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['blue', 'red'],
      phaseDurationScale: 1,
      seed: 20260809,
    });

    let monsterId: string | null = null;
    for (let index = 0; index < 2400 && monsterId === null; index += 1) {
      simulation.update(0.05);
      const dissolving = simulation.getSnapshot().monsters.find(
        (monster) => monster.actionState === 'dissolve' && monster.hp === 0,
      );
      monsterId = dissolving?.id ?? null;
    }

    expect(monsterId).not.toBeNull();
    if (monsterId === null) throw new Error('expected deterministic monster dissolve');
    simulation.update(0.3);
    expect(simulation.getSnapshot().monsters.find((monster) => monster.id === monsterId)?.actionState)
      .toBe('dissolve');
    simulation.update(0.3);
    expect(simulation.getSnapshot().monsters.some((monster) => monster.id === monsterId)).toBe(false);
  });

  it('stages surviving tide monsters in retreat before reclaiming them after an assault', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: [],
      phaseDurationScale: 0.75,
      seed: 20260809,
    });

    let previousPhase = simulation.getSnapshot().match.phase;
    let retreating: LocalMatchSnapshot | null = null;
    for (let index = 0; index < 5000 && retreating === null; index += 1) {
      simulation.update(0.02);
      const snapshot = simulation.getSnapshot();
      if (
        previousPhase === MatchPhase.Assault &&
        snapshot.match.phase === MatchPhase.GrowthChoice &&
        snapshot.match.waveNumber === 1
      ) {
        retreating = snapshot;
      }
      previousPhase = snapshot.match.phase;
    }

    expect(retreating).not.toBeNull();
    expect(retreating?.monsters.filter((monster) => monster.hp > 0))
      .toSatisfy((monsters: LocalMatchSnapshot['monsters']) =>
        monsters.length > 0 && monsters.every((monster) => monster.actionState === 'retreat'),
      );

    simulation.update(2.2);
    expect(simulation.getSnapshot().monsters).toHaveLength(0);
  });

  it('gives the boss a long quake state instead of only scaled normal attacks', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['blue', 'red'],
      phaseDurationScale: 0.35,
      seed: 20260809,
    });

    let bossId: string | null = null;
    let actionStartedAt = -1;
    for (let index = 0; index < 6000 && bossId === null; index += 1) {
      simulation.update(0.05);
      const snapshot = simulation.getSnapshot();
      const boss = snapshot.monsters.find(
        (monster) => monster.archetype === 'boss' && monster.actionState === 'quake',
      );
      if (boss === undefined) continue;
      bossId = boss.id;
      actionStartedAt = boss.actionStartedAt;
    }

    expect(bossId).not.toBeNull();
    if (bossId === null) throw new Error('expected deterministic boss quake');
    simulation.update(0.9);
    const duringLock = simulation.getSnapshot().monsters.find((monster) => monster.id === bossId);
    expect(duringLock?.actionState).toBe('quake');
    expect(duringLock?.actionStartedAt).toBe(actionStartedAt);
  });

  it('runs a deterministic bot match through final collapse to exactly one core', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['blue', 'red'],
      phaseDurationScale: 0.01,
      seed: 20260809,
    });
    const snapshot = runFor(simulation, 70, 0.05);
    const survivingCores = Object.values(snapshot.players).filter((player) => !player.eliminated);

    expect(snapshot.match.phase).toBe(MatchPhase.Finished);
    expect(snapshot.winnerId).not.toBeNull();
    expect(survivingCores).toHaveLength(1);
    expect(survivingCores[0].id).toBe(snapshot.winnerId);
  });

  it('emits only the 75/50/25 core-damage crossings instead of per-hit event spam', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['blue', 'red'],
      phaseDurationScale: 0.01,
      seed: 20260809,
    });
    const crossings = new Map<string, number[]>();
    let lastSerial = 0;
    for (let index = 0; index < 2000 && simulation.getSnapshot().winnerId === null; index += 1) {
      simulation.update(0.05);
      const snapshot = simulation.getSnapshot();
      for (const event of snapshot.events.filter((candidate) => candidate.serial > lastSerial)) {
        if (event.code !== 'CORE_DAMAGED' || event.targetId === undefined || event.value === undefined) continue;
        crossings.set(event.targetId, [...(crossings.get(event.targetId) ?? []), event.value]);
      }
      lastSerial = snapshot.events.at(-1)?.serial ?? lastSerial;
    }

    expect([...crossings.values()].some((values) => values.join(',') === '75,50,25')).toBe(true);
    for (const values of crossings.values()) {
      expect(values).toEqual([...new Set(values)]);
      expect(values.every((value) => value === 75 || value === 50 || value === 25)).toBe(true);
    }
  });

  it('enters the final objective with every undestroyed core registered', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['blue', 'red'],
      phaseDurationScale: 0.05,
      seed: 20260809,
    });
    let snapshot = simulation.getSnapshot();
    for (let index = 0; index < 400 && snapshot.match.phase !== MatchPhase.FinalCollapse; index += 1) {
      simulation.update(0.2);
      snapshot = simulation.getSnapshot();
    }

    expect(snapshot.match.phase).toBe(MatchPhase.FinalCollapse);
    expect(snapshot.survivingCoreIds).toEqual(['blue', 'red']);
  });

  it('announces sudden-death pressure exactly when the final countdown expires', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['blue', 'red'],
      phaseDurationScale: 0.01,
      seed: 20260809,
    });
    let snapshot = simulation.getSnapshot();
    for (let index = 0; index < 5_000 && snapshot.match.phase !== MatchPhase.FinalCollapse; index += 1) {
      simulation.update(0.05);
      snapshot = simulation.getSnapshot();
    }
    expect(snapshot.match.phase).toBe(MatchPhase.FinalCollapse);

    simulation.update(snapshot.match.remainingSeconds + 0.1);
    const afterPressure = simulation.getSnapshot();
    expect(afterPressure.events.filter((event) => event.code === 'FINAL_PRESSURE')).toHaveLength(1);
    simulation.update(1);
    expect(simulation.getSnapshot().events.filter((event) => event.code === 'FINAL_PRESSURE'))
      .toHaveLength(1);
  });

  it('creates a four-side match with four fixed bases and twelve build sites', () => {
    const simulation = new LocalMatchSimulation({
      playerCount: 4,
      botTeams: ['blue', 'red', 'amber', 'violet'],
    });
    const snapshot = simulation.getSnapshot();

    expect(snapshot.teamIds).toEqual(['blue', 'red', 'amber', 'violet']);
    expect(Object.values(snapshot.players).filter((player) => !player.eliminated)).toHaveLength(4);
    expect(snapshot.buildings).toHaveLength(12);
  });

  it('exposes a bounded non-combat catch-up state when a contender falls behind', () => {
    const simulation = new LocalMatchSimulation({
      playerCount: 4,
      botTeams: ['blue', 'red', 'amber', 'violet'],
      phaseDurationScale: 0.05,
      seed: 31,
    });
    const initial = simulation.getSnapshot();
    for (const teamId of initial.teamIds) {
      expect(initial.players[teamId].catchupActive).toBe(false);
      expect(initial.players[teamId].catchupGatherMultiplier).toBe(1);
    }

    let trailing: LocalMatchSnapshot['players'][TeamId] | null = null;
    for (let index = 0; index < 4000 && simulation.getSnapshot().winnerId === null; index += 1) {
      simulation.update(0.05);
      const snapshot = simulation.getSnapshot();
      trailing = snapshot.teamIds
        .map((teamId) => snapshot.players[teamId])
        .find((player) => player.catchupActive) ?? null;
      if (trailing !== null) break;
    }

    expect(trailing).not.toBeNull();
    expect(trailing?.catchupGatherMultiplier).toBe(1.15);
    if (trailing === null) throw new Error('expected deterministic catch-up contender');
    const catchupTelemetry = simulation.getSnapshot().playtestTelemetry.catchup[trailing.id];
    expect(catchupTelemetry.activations).toBeGreaterThan(0);
    expect(catchupTelemetry.activeSeconds).toBeGreaterThan(0);
    expect(catchupTelemetry.everActivated).toBe(true);

    let bonusObserved = catchupTelemetry.bonusMaterialCollected > 0;
    for (let index = 0; index < 4000 && !bonusObserved; index += 1) {
      simulation.update(0.05);
      bonusObserved = Object.values(simulation.getSnapshot().playtestTelemetry.catchup)
        .some((entry) => entry.bonusMaterialCollected > 0);
    }
    expect(bonusObserved).toBe(true);
  });

  it('keeps economy bots defending while a qualifying raider pressures a weak core', () => {
    const simulation = new LocalMatchSimulation({
      playerCount: 4,
      botTeams: ['blue', 'red', 'amber', 'violet'],
      phaseDurationScale: 1,
      seed: 1,
    });
    let economyDefenseObserved = false;
    let raidObserved = false;
    for (let index = 0; index < 20000 && simulation.getSnapshot().winnerId === null; index += 1) {
      simulation.update(0.05);
      const snapshot = simulation.getSnapshot();
      if (snapshot.match.phase !== MatchPhase.Assault) continue;
      if (!snapshot.players.amber.eliminated && snapshot.players.amber.respawnRemaining <= 0) {
        economyDefenseObserved ||= snapshot.players.amber.botIntent === 'defend';
      }
      for (const teamId of ['red', 'violet'] as const) {
        const raider = snapshot.players[teamId];
        if (raider.botIntent !== 'raid' || raider.botIntentTargetId === null) continue;
        const targetId = raider.botIntentTargetId as TeamId;
        const target = snapshot.players[targetId];
        expect(target.coreHp / target.maxCoreHp).toBeLessThanOrEqual(0.9);
        raidObserved = true;
        break;
      }
      if (economyDefenseObserved && raidObserved) break;
    }

    expect(economyDefenseObserved).toBe(true);
    expect(raidObserved).toBe(true);
  });

  it('runs a four-side bot match to one surviving core', () => {
    const simulation = new LocalMatchSimulation({
      playerCount: 4,
      botTeams: ['blue', 'red', 'amber', 'violet'],
      phaseDurationScale: 0.01,
      seed: 20260809,
    });
    const snapshot = runFor(simulation, 120, 0.05);

    expect(snapshot.teamIds).toEqual(['blue', 'red', 'amber', 'violet']);
    expect(snapshot.match.phase).toBe(MatchPhase.Finished);
    expect(snapshot.match.threatLevel).toBe(7);
    expect(snapshot.survivingCoreIds).toEqual([snapshot.winnerId]);
  });

});
