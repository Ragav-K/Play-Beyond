# Play Beyond

## Multiplayer Pulse Clash

Open Games → Pulse Clash → Create a Room. Choose Live Tag for real-world duels or Drone Arena for remote play. Share the room with 1–5 friends. Each participant chooses a blaster, checks the camera preview for Live Tag and taps Ready. The host starts the countdown.

Stay stationary and centre a consenting player's torso with shoulders and hips visible. Avoid faces and bystanders. In duels the sole opponent is selected automatically. With 3+ players each participant has a friend use their rear camera to register their own shirt. MediaPipe locates the torso and the client matches colour and contrast across three shirt bands. Only a 12-number summary is shared with room members during play. Shots send a slot number. Similar outfits and lighting changes can cause misses or misidentification. Use distinct outfits, confirm the displayed name and avoid bystanders. No images or poses leave the phone. The server controls health, ammunition, shields, timing and results.

Live Tag uses MediaPipe Tasks Vision and Google's [Pose Landmarker Lite v1](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task), served from the same origin. Solo training remains available.

See the [25-game catalogue report](CATALOGUE-REPORT.md) for browser rules, test coverage and release checks.

Beyond the screen. Into the game.

This web-first prototype turns a shared outdoor space into a private multiplayer arena. A React and Vite client in apps/web uses the Express and Socket.IO service in apps/api. Shared TypeScript validation and distance calculations live in packages/shared. Native clients can reuse the protocol and rules.

## Local setup

Use Node 22.17+ and npm from the workspace root. On Windows use npm.cmd if script execution is disabled.

    npm ci
    npm run build
    npm test
    npm run dev

Open http://localhost:3000 using the configured hostname. One process serves the compiled frontend, API and sockets. Rebuild after changing web code and restart for server changes. Set PORT to 3010 to reproduce the preview port. The test suite reserves port 3467 and uses isolated volatile storage. No demo accounts are installed.

Without .env, development stores account data including password hashes in .data and rotates the session key on restart. Protect this file and keep it out of cloud sync for real users. Run only one instance per data store. In this OneDrive workspace use disposable test accounts only.

## Configuration

Copy .env.example to .env and set only values you need. PORT defaults to 3000 and HOST to 127.0.0.1. ORIGIN must match the browser exactly with no trailing slash. JWT_SECRET should be an independent random secret of at least 32 bytes. SMTP_URL and FROM enable password recovery with 15-minute single-use links. Leave ADMIN_ID empty unless granting access to a trusted registered account by its server-generated id. Use the Player document _id or the development account id. Open /#admin after signing in.

For MongoDB, start a local instance or use Docker with a persistent volume.

    docker run -d --name play-beyond-db -p 127.0.0.1:27017:27017 -v pbdata:/data/db mongo:8

Set MONGO_URI=mongodb://127.0.0.1:27017/playbeyond and restart. Switching stores does not migrate data. Player records have unique name and email indexes. Platform holds reports, mode visibility and totals. The server loads records into memory and writes snapshots. Live rooms and coordinates are volatile and lost on restart. No persistent movement history or spatial index is needed for these small rooms. Move to transactional per-match storage, bounded histories and distributed room ownership before scaling.

## Playing and testing

Use two separate browser profiles. Sign up with distinct test accounts. Create a Manhunt room, zoom in and click the agreed arena centre. Share the code with the second player, join, review the arena and ready both teams. Keep the lobby open. Switching to Friends to invite someone gives 45 seconds to return to Lobby. The first remaining player inherits hosting after departure. Allow GPS at countdown completion. The server validates accuracy, movement, freshness, bounds and capture distance. Hunters receive rounded delayed clues. Missing GPS can cancel the game. Spoofing remains possible. Check results and dashboard after leaving.

For a safe device test, use a controlled area and HTTPS. Verify denied permissions, poor accuracy, reconnects, timer expiry and sensor shutdown. Never test by chasing people near traffic. Training is solo, uses local video or a fallback arena and awards no account XP. Tilt depends on browser support. Independent cameras cannot establish shared spatial hits. Native work would require ARCore or ARKit calibration, lifecycle handling and shared anchors.

## Interface

GET /api/v1/health checks availability. GET /api/v1/state supplies public rooms, leaders and visibility, plus the signed-in profile. POST JSON to /api/v1/auth/signup, login, logout, forgot or reset under the same auth prefix. Signup expects name, email, password and adult confirmation. Login sets an HTTP-only same-site cookie. POST /api/v1/social takes action and name for account, friend, moderation and admin commands. See Social.tsx for action names.

Socket.IO authenticates with the same cookie. Emit action with operation, payload and acknowledgement callback. Operations include create and settings with shared Rules, join with code, ready with boolean, team and kick with name, start, gps with lat/lng/time in milliseconds and accuracy in metres, capture, leave and close. Acknowledgement returns an error string on failure. The room event supplies a filtered snapshot or null after departure.

## Deployment gates

Build and run one process behind an HTTPS reverse proxy forwarding WebSocket upgrades. Set NODE_ENV=production, ORIGIN, JWT_SECRET and authenticated MONGO_URI. Confirm proxy IP handling and rate limits. Restrict database access, arrange backups and review privacy, retention, age assurance and moderation before public use. The 18+ checkbox is a provisional self-declaration. Review map tile usage and attribution before scaling. Background tabs can suspend GPS or timers. The service worker supplies an offline notice only. Test installability on target devices.

See CHECKLIST.md for phase results and open work.

## Windows phone testing

The configured local MongoDB service listens on 127.0.0.1:27017. The local .env selects playbeyond_stage1 and port 3012. Run node tests/mongo-check.mjs to verify a write across two processes in playbeyond_stage1_check. Run node --env-file=.env --import tsx tests/preview-check.mjs to check the access gate against the configured database locally.

For an approved temporary public test, node preview.mjs starts a Cloudflare Quick Tunnel and a loopback server on 3013. The client executable and temporary access.txt are in %LOCALAPPDATA%\PlayBeyond. Each launch generates a fresh domain, access code and signing key. The gate cookie lasts one day. Stop with Ctrl+C in the launching terminal. Keep the PC awake. Do not run multiple app instances against this database.

Cloudflare terminates HTTPS and can see credentials, cookies and in-game GPS readings. Inform every tester before joining. Use disposable credentials, trusted adult participants and private rooms. The camera feed stays local. Open the link in Safari or Chrome, enter the preview code, sign up separately and use a private room code for Manhunt. Keep the game in the foreground. For solo training choose Games, Pulse Clash, Start training, then Enable camera.

## Firebase and Atlas

Firebase project play-beyond-7c490e uses standard Authentication on Spark. Configure FIREBASE_PROJECT_ID, FIREBASE_APP_ID and FIREBASE_API_KEY from the Firebase web app settings. These are public client configuration values. With these settings the server rejects local password authentication, verifies Google-signed Firebase ID tokens and issues a seven-day Play Beyond session. Existing sessions expire independently of Firebase password changes. Logging out invalidates all Play Beyond sessions for that player. New players choose a name after initial sign-in. Existing local accounts are not automatically linked. Add each deployment hostname under Authentication → Settings → Authorized domains before testing Google login.

The Play Beyond Atlas project is 6b25345dd394bed2c872f817. Use a dedicated database user with readWrite only on play_beyond. Allow the backend IP only. Keep the full Atlas URI outside the OneDrive workspace, for example in a process-scoped MONGO_URI environment variable before starting npm run dev. Include /play_beyond before the query string. Restart after switching storage. No automatic transfer of local data takes place. Never commit credentials or share the URI in chat.

Run node --env-file=.env --import tsx tests/firebase-check.mjs for a live temporary Firebase account test with isolated in-memory profiles.

## Active Windows Atlas setup

The current .env sets ATLAS_HOST to playbeyond.qijv88p.mongodb.net and PORT to 3012. The app uses the play_beyond database and play_beyond_app, with readWrite limited to that database. The password is encrypted with Windows DPAPI at %LOCALAPPDATA%\PlayBeyond\atlas.dpapi. Start npm run dev as the same Windows user. An explicit MONGO_URI overrides ATLAS_HOST. Never put a password in ATLAS_HOST. Atlas must allow the server’s current public IP. If that IP changes, update the single-address access rule and remove the stale address.

Run node --import tsx tests/atlas-check.mjs while the app is stopped for a disposable player write/read/delete across processes. Run node --env-file=.env --import tsx tests/preview-check.mjs to check application startup, state and database connectivity. The older tests/mongo-check.mjs checks only local MongoDB. The temporary setup script atlas-password.ps1 uses a one-use localhost form and refuses to overwrite an existing credential.

For the production build, access rules and phone test plan see [Deployment guide](DEPLOYMENT.md).
