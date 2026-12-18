1. Foundation | apps, packages, root config | npm dependencies in package.json | npm run build | MongoDB integration pending.
2. Public UI | apps/web | Inter, Barlow | build check | account links pending phase 3, events deferred
3. Accounts | apps/api/index.ts and web client/main | JWT bcrypt nodemailer Zod | npm run build | SMTP unverified
4. Lobby | rooms.ts Lobby.tsx tests/platform.ts | Socket.IO Leaflet | npm test and build | rooms in memory
5. Manhunt | rooms, Lobby, shared/distance | no new dependencies | npm test with simulated fixes | field testing required
6. Training | Training.tsx and main | browser APIs | npm run build | device permissions and sensors unverified
7. Social and progression | Social, main, api index/store | no new dependencies | XP integration assertions | notifications refresh on navigation
8. Verification | README, tests/web.ts, tests/platform.ts, api/store.ts | Prettier, node:test | npm ci, npm run build, npm test and npm run dev | clean build passed and browser preview reviewed. Latest expanded tests and tsc passed after Mongo schema update. No live MongoDB, SMTP, physical sensor, mobile installation or sustained load validation.

Phases 1–7 have working local implementations. Release work remains. See README for startup and manual checks. Tests cover independent accounts, login failure and success, socket auth, room limits, start guards, capture validation, results, XP, cleanup and catalogue rendering. Further tests should exercise disconnected hosts, delayed clues, social moderation, admin authorization and camera cleanup in real browsers.

Deferred scope includes advanced analytics, achievements, avatars, community events, social presence, native push, granular game leaderboards, larger-scale persistence, fuller offline shell and native spatial AR. Hidden Rival is the original social deduction preview. No external social accounts or events were invented.
Windows MongoDB verified on loopback. Two-process player persistence, index enumeration, production-mode local access gate, secure cookie flags and application database ping passed. Public tunnel and mobile sensors require separate verification.
Firebase Spark and Atlas Free created. Email login and session exchange verified with a disposable Firebase user. Google enabled, interactive consent untested. Atlas network rule, restricted database user and cloud persistence verification pending.
Atlas Free enabled for play_beyond. Single current IP allowed. Scoped readWrite user created. Encrypted Windows credential, Atlas majority write, independent read, cleanup, app state, access gate and database ping verified. Local player count was zero.
Web deployment preparation | Direct public landing, protected sessions, guided lobby, share links, Docker build, config checks, health and shutdown added. npm tests, TypeScript, Docker startup and production-mode Atlas smoke passed. Pending hosting selection, permanent origin, provider configuration and real phone testing.
