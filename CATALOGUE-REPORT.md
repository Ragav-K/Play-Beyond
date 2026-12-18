# Play Beyond catalogue release review

18 December 2026 · Staged locally · No publication or production migration

## Catalogue and implementation

25 distinct routes across five categories. Manhunt is the existing PLAYABLE mode. All other entries default to PROTOTYPE. Zero default to COMING SOON. Administrators may lower availability. The second Portal Hunter slot preserves Extraction Mission. Hidden Rival is an original archive investigation in slot 15.

Every entry has a cover, metadata, instructions, safety text, limits, browser rules and a detail route under #game/<slug>. The table describes the implemented subset. Extended concept rules are separately labelled. All room prototypes support server results and unranked player histories. Camera training is a local exception.

| Game | Default | Players | Setting | Browser implementation |
|---|---|---|---|---|
| 1. Manhunt | PLAYABLE | 2–24 | Head start (s) · 30 | Hunters receive delayed clues and can capture within the configured range. Shadows survive by staying uncaught until time expires. |
| 2. Camera Laser Tag | PROTOTYPE | 1–1 | Magazine · 12 | Solo only. Aim at on-screen targets for 60 seconds. No multiplayer, shared spatial tracking or ranked rewards. |
| 3. Zombie Apocalypse | PROTOTYPE | 3–24 | Starting zombies · 1 | Zombies infect one survivor within 20 m per action. Infected players change sides. Survive the timer or infect everyone. No antidotes. |
| 4. Capture The Flag | PROTOTYPE | 2–24 | Flags to win · 3 | Red starts at marker 1 and Blue at 2. Take the opposite flag, then bank it at home. One carrier per side. First to target or highest total wins. |
| 5. Bomb Defusal | PROTOTYPE | 2–12 | Puzzle stages · 3 | Attackers solve a sequence to activate a fictional timer. Defenders then solve their sequence. Attackers need an active signal at expiry. |
| 6. Sniper vs Runner | PROTOTYPE | 2–2 | Precision hits · 3 | The Runner checks in at marker 1. The Tracker solves signal puzzles within 20 m to reach the target first. No physical aiming. |
| 7. Treasure Hunt | PROTOTYPE | 1–12 | Treasures · 4 | Visit markers in order and solve each puzzle. Rewards rise by 10 each time. Complete the course first or lead on points. |
| 8. Scavenger Hunt | PROTOTYPE | 1–12 | Field tasks · 4 | Complete one puzzle at each numbered place in any order. First complete checklist or highest total wins. No photo uploads. |
| 9. Checkpoint Race | PROTOTYPE | 1–24 | Checkpoints · 4 | Check in at each marker in order. The first complete course wins. An incomplete race has no winner. |
| 10. Invisible Player | PROTOTYPE | 2–16 | Hiding time (s) · 30 | One hidden player survives by avoiding a virtual tag. Seekers can tag within 20 m after the hiding period. No live location clues. |
| 11. Territory Wars | PROTOTYPE | 2–24 | Territories · 3 | Each numbered zone held by one team alone earns that team one point per second. Highest total wins. |
| 12. Delivery Rush | PROTOTYPE | 1–16 | Packages · 5 | Collect at marker 1 and deliver at 2. Repeat until the target or timer ends. Each delivery earns one point. |
| 13. Portal Hunter | PROTOTYPE | 1–12 | Portals · 4 | Solve one puzzle per numbered portal in order. Earn 10 points each. Finish first or lead at expiry. No spatial AR. |
| 14. Secret Agent | PROTOTYPE | 3–12 | Evidence target · 5 | Agents solve puzzles for evidence. The Mole can erase evidence. Reach the target or expose the Mole by majority vote. A wrong majority or timeout favours the Mole. |
| 15. Hidden Rival | PROTOTYPE | 4–12 | Records to restore · 6 | Auditors restore archive records. The Forger can undo restorations. Restore the target or expose the Forger with a majority. Discuss in person before voting once. |
| 16. Double Agent | PROTOTYPE | 4–16 | Operations · 8 | Operatives complete puzzles while a Spy intercepts completed operations. Reach your target or win a majority vote against the opposing side. The Spy also wins at timeout. |
| 17. King Of The Hill | PROTOTYPE | 2–24 | Hill radius (m) · 25 | Hold the centre inside the hill radius without opposition. Each uncontested second scores one team point. |
| 18. Time Bomb | PROTOTYPE | 2–12 | Rounds · 4 | Pass a digital token before each 15-second deadline. The holder loses a point. Highest score after the rounds or time limit wins. |
| 19. Boss Raid | PROTOTYPE | 1–8 | Boss health · 100 | Solve strike puzzles for 10 damage or heal your squad for 10. Lose 15 health every 15 seconds. Defeat the boss before time or health runs out. |
| 20. Survival Island | PROTOTYPE | 1–12 | Shelters · 3 | Gather timber by solving puzzles. Spend two per shelter. Wind takes one loose timber every 15 seconds. Build the target first or lead at expiry. |
| 21. Alien Invasion | PROTOTYPE | 1–12 | Waves · 5 | Solve puzzles to repel increasingly strong waves. Heal to offset 15 damage every 15 seconds. Clear every wave before time or health runs out. |
| 22. Virus Outbreak | PROTOTYPE | 1–12 | Hotspots · 4 | Clear two containment puzzles per hotspot. Heal to offset 15 damage every 15 seconds. Resolve all hotspots before time or health runs out. |
| 23. Last Survivor | PROTOTYPE | 2–24 | Starting health · 5 | Stay inside the shrinking circle. After 15 seconds lose one health every five seconds outside it. Only a sole survivor wins. |
| 24. Mystery Mansion | PROTOTYPE | 1–8 | Evidence files · 3 | Decode the files together. Combine the initial and ink clues to choose the key holder. The whole group shares one accusation. |
| 25. Extraction Mission | PROTOTYPE | 2–12 | Escort radius (m) · 25 | Everyone must gather within the configured distance of point 1 to retrieve the relay, then point 2 to extract. One teammate confirms each step. |

## Integration

- packages/shared/games.ts defines the catalogue, configuration boundaries, default status ceilings, device requirements and browser rules. Numeric links remain available. The client reuses discovery, details, setup, invitations, readiness, countdown, gameplay, results, dashboard and administration. Room creation is available through individual game pages.
- apps/api/rooms.ts retains Manhunt and orchestrates server time, membership, GPS accuracy, displacement, boundaries, availability and match completion. apps/api/round.ts shares random team and private role assignment, ordered and unordered checkpoints, control ticks, inventory, objectives, scoring, ballots, arithmetic tasks, cooperative health, timed rounds and winner selection. Each mode selects behaviour by number. Further separation into independently loaded rules would help as the modes grow.
- Socket.IO uses existing action and room messages. Create and settings take game, target and points. Play accepts a versioned action index and answer. The server constructs the available actions, checks range and cooldown, and sends each player a personal view. Clients never supply a score. Virtual modes reject GPS. Active departures cancel play after the existing reconnect window or on explicit exit.
- GET /api/v1/games and GET /api/v1/games/:slug expose enabled definitions. State includes overrides, personal results and restricted admin summaries. POST /api/v1/configure validates administrator edits. Existing social controls handle visibility, reports and blocking. Admin sessions show names, counts and phase. Player reports still lack detailed per-game categorisation.
- MongoDB Player gains typed result entries for game, date, role, seconds, score, XP and outcome. Platform stores configuration overrides and counts by slug. Existing histories remain, without backfilling old detailed metrics. No GPS samples or camera images are added to storage. First victory is derived from server wins per game. Ranked rewards remain Manhunt-only. Camera best is stored locally. Detailed unique achievement sets and advanced game metrics remain open.

## Acceptance checklist

| Area | Result | Evidence and outstanding checks |
|---|---|---|
| A · Catalogue | Implemented | Automated distinct ID, slug, name, description, route, search, category and settings coverage. Review artwork and filters on devices. |
| B · Game rules | Partial | All 23 additional modes have rule tests and room integration. Advanced settings, richer tasks, role-specific abilities, full scoring variants and achievement sets remain. Camera multiplayer remains open. |
| C · Multiplayer | Partial | Test server, authenticated clients, codes, readiness, team checks, countdown guards, gameplay, timeout and result recording in memory. Reconnect and real network interruption still need device checks. |
| D · GPS | Partial | Synthetic coordinates exercise server checks. Confirm real accuracy, denied permissions, map placement, exit and tracking cleanup outdoors. The host approves the area. No automated road or restricted-land detection, spoof-proof positioning or background GPS. |
| E · Camera | Partial | Browser camera, indicator, touch and optional orientation, HUD, reload, shield, hit feedback, stop and practice fallback implemented. No phone permission test in this pass. No native AR or synchronised hits. |
| F · Experience | Partial | Responsive CSS and server-rendered catalogue tests. Cross-browser layout, console and live control checks remain open. |
| G · Verification | Partial | 30 tests passed, zero failed or skipped. TypeScript and Vite production build passed. Vite warned about package directives, annotations and the 683 kB JavaScript bundle. Live Atlas persistence, Firebase login after deployment, security review and device sessions remain unverified for this revision. |

## Release sequence

1. Build both services from this revision together. The isolated catalogue-build directory is for validation. The older preview server has a different protocol. Avoid mixing revisions or concurrent writers.
2. On a staging database verify that a completed game, admin limits and a visibility change survive restart. Check both Firebase providers on the chosen HTTPS origin. Keep MongoDB credentials server-side.
3. Prioritise Batch 1 on devices. Test Manhunt and flag returns on two phones, deny and grant camera access, check stream cleanup, and walk approved treasure and checkpoint routes. Repeat with intermittent reception and a reconnect. Keep prototypes unranked.
4. Validate remaining batches with real groups. Improve tasks, social role balance, cooperative encounters and achievements before raising status ceilings. Review bundle splitting and storage growth before wider release.
