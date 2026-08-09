# Codex Master Prompt

You are implementing a Cocos Creator 3.x TypeScript game prototype called **Shanhai Shoujie / 山海守界**.

## Read first

1. `AGENTS.md`
2. `docs/superpowers/specs/2026-08-09-shanhai-shoujie-design.md`
3. `docs/10_mvp_scope.md`
4. `docs/superpowers/plans/2026-08-09-shanhai-shoujie-mvp.md`
5. `docs/02_art_direction.md`
6. `docs/04_auto_interaction.md`

## Non-negotiable design contract

The game must preserve:

- weak start
- explicit wave threat
- visible construction growth
- automatic normal combat
- wave pressure
- huge visible growth span
- extremely low operation burden
- deeper mid/late build strategy

**Do not add manual gather buttons, manual resource deposit buttons, free-placement build UX, or direct player-death elimination.**

The player controls movement and decisions. Walking into an interaction area automatically performs gathering, resource deposit, construction funding, and normal combat.

A player hero being defeated only drops 35% of carried resources and returns to their base after a short respawn. A player is eliminated only when their territory core is destroyed.

## Implementation order

Follow the tasks in `docs/superpowers/plans/2026-08-09-shanhai-shoujie-mvp.md` in order. Do not expand scope until the human-validation build exists.

## Engineering rules

- Put pure simulation rules in `assets/scripts/domain/` with no Cocos imports.
- Write tests before rule implementation.
- Keep Components small and single-purpose.
- Use config files rather than hardcoding wave/growth/building values in UI scripts.
- Use object pools for repeated combat visuals.
- Keep one authoritative match clock.
- Every milestone ends with a runnable scene and passing domain tests.

## Art implementation rules

Use `assets/reference/growth_routes_style_reference.png` only as a visual-language reference. Recreate the style at a high level: large flat color masses, chunky silhouettes, chibi proportions, blue/gold friendly palette, red/purple threat palette, clean dark navy UI frames, cream upgrade cards, and extreme initial/mid/late visual contrast. Do not copy proprietary art assets pixel-for-pixel.

## First deliverable

Create a playable local vertical slice with:
- 1 map
- 1 human + 1–3 bots
- auto gather/deposit/build
- 2 resources
- base core + tower + barracks + territory marker
- 5 growth routes
- 4 monster archetypes including final boss
- PvP defeat/respawn/drop rule
- core elimination
- final winner

After that build is playable, stop and request playtest feedback before implementing the remaining five growth routes or live multiplayer backend.
