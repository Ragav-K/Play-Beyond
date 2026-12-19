import React from "react";
import { safety } from "./catalog";
export function Guide() {
  return (
    <section className="guide">
      <h2>Play Manhunt with friends</h2>
      <p>2–24 players · One phone per player · Outdoor GPS</p>
      <div className="grid">
        <article>
          <b>01 / Meet up</b>
          <h3>Choose your arena</h3>
          <p>
            Everyone signs in with a separate account. Pick an open area you can
            safely use and agree on a meeting point. Use Chrome or Safari and
            keep the game in the foreground.
          </p>
        </article>
        <article>
          <b>02 / Host</b>
          <h3>Create a private room</h3>
          <p>
            Keep List publicly off. Zoom in and tap the centre of your arena.
            For a first round try a 100 m radius, 5 minutes, a 30 second head
            start and a 20 m capture distance.
          </p>
          <a className="btn" href="#create">
            Create a Room
          </a>
        </article>
        <article>
          <b>03 / Friends</b>
          <h3>Join the lobby</h3>
          <p>
            The host taps Copy invite. Open the link or enter the
            eight-character room code. Check the arena, pick at least one Hunter
            and one Shadow, then everyone taps Ready.
          </p>
          <a className="btn alt" href="#join">
            Join Room
          </a>
        </article>
      </div>
      <h2>When the countdown ends</h2>
      <p>
        The host taps Start game. After five seconds, allow precise location.
        Shadows get a head start. Hunters wait, then use the delayed orange
        circles and tap Capture when close enough. No physical contact is
        needed.
      </p>
      <p>
        Hunters win by capturing every Shadow. Shadows win if any survive until
        time runs out. A completed win earns 50 XP and other players earn 15 XP.
      </p>
      <details>
        <summary>GPS or connection problems?</summary>
        <p>
          Check location permission for the site and your browser. Move safely
          into open sky and stop to check accuracy. The server needs accuracy
          within the capture distance or 30 m, whichever is smaller. Missing or
          out-of-bounds readings can cancel the round. Emergency exit ends your
          participation immediately.
        </p>
      </details>
      <details>
        <summary>Safety and privacy</summary>
        <p>
          {safety} The game server checks your precise location during a match.
          Hunters see approximate clues. Only share invitations with people you
          trust.
        </p>
        <a className="lime" href="#safety">
          Read safety guidance →
        </a>
      </details>
      <h2>Camera Laser Tag</h2>
      <p>
        Create a private room for 2–6 friends. Choose Colour Lock for bright
        clothing and rear cameras, or Drone Arena for online play. Everyone
        picks a unique colour and taps Ready. Stay stationary, check the colours
        in preview and avoid faces. Camera frames stay on your device.
      </p>
      <a className="btn" href="#game/camera-laser-tag">
        Play with friends
      </a>
      <h2>Playing solo?</h2>
      <p>
        Try Camera Laser Tag from a stationary position. Allow camera access or
        choose practice without a camera. Tap targets, reload after 12 shots and
        beat your score in 60 seconds.
      </p>
      <a className="btn" href="#training">
        Start training
      </a>
    </section>
  );
}
