import { randomInt } from "node:crypto";
import { distance } from "../../packages/shared/distance";
import { gps, type Registered } from "../../packages/shared/games";
import type { Rules, Point } from "../../packages/shared/index";
import { z } from "zod";
import { Laser } from "./laser";
import { pigments, type Kit } from "../../packages/shared/laser";
const command = z
  .object({
    version: z.number().int(),
    index: z.number().int().min(0),
    answer: z.string().max(12),
  })
  .strict();
export class Seat {
  score = 0;
  step = 0;
  hp = 5;
  stock = 0;
  cooldown = 0;
  vote = "";
  team = 0;
  version = 0;
  a = randomInt(2, 18);
  b = randomInt(2, 18);
  constructor(public name: string) {}
}
type Locate = (name: string) => Point | undefined;
export class Round {
  laser?: Laser;
  seats: Seat[];
  winners?: Seat[];
  result = "";
  value = 0;
  phase = 0;
  next = 0;
  last = 0;
  hp = 100;
  secret = randomInt(4);
  get n() {
    return this.game.number;
  }
  get goal() {
    return this.s.target!;
  }
  get points() {
    return this.s.points;
  }
  constructor(
    public game: Registered,
    public s: Rules,
    names: string[],
    public start: number,
    public end: number,
    kits?: Kit[],
  ) {
    if (game.number === 2)
      this.laser = new Laser(
        names,
        kits ?? names.map((_, color) => ({ color, weapon: 0 })),
        s.laser === "camera",
        start,
      );
    this.seats = names.map((name) => new Seat(name));
    for (let i = names.length - 1; i > 0; i--) {
      let j = randomInt(i + 1);
      [this.seats[i], this.seats[j]] = [this.seats[j], this.seats[i]];
    }
    this.seats.forEach((p, i) => {
      p.team = [4, 5, 11, 17].includes(this.n)
        ? i % 2
        : +(i < (this.n === 3 ? this.goal : 1));
      if (this.n === 23) p.hp = this.goal;
    });
    this.last = start;
    this.next = start + 15000;
  }
  get social() {
    return [14, 15, 16].includes(this.n);
  }
  role(p: Seat) {
    if (this.laser)
      return pigments[this.laser.players.find((x) => x.name === p.name)!.color];
    const roles = this.game.roles.split(" vs ");
    return roles.length === 1
      ? roles[0]
      : roles[this.n === 3 || this.n === 6 ? 1 - p.team : p.team];
  }
  finish(w: Seat[], reason: string) {
    if (this.result) return;
    this.winners = w;
    this.result =
      reason +
      " · " +
      (w.length ? w.map((p) => p.name).join(", ") + " win" : "No winner");
  }
  team(t: number) {
    return this.seats.filter((p) => p.team === t);
  }
  best(reason: string) {
    let score = (p: Seat) =>
      [4, 11, 17].includes(this.n)
        ? this.team(p.team).reduce((a, b) => a + b.score, 0)
        : p.score;
    const high = Math.max(...this.seats.map(score));
    this.finish(
      high || this.n === 18 ? this.seats.filter((p) => score(p) === high) : [],
      reason,
    );
  }
  near(p: Seat, q: Point | undefined, loc: Locate, r = 20) {
    let fix = loc(p.name);
    return !!(fix && q && distance(fix, q) <= r);
  }
  menu(p: Seat, now: number, loc: Locate) {
    const list: { label: string; run: () => void; puzzle: boolean }[] = [];
    const add = (label: string, run: () => void, puzzle = false) =>
      list.push({ label, run, puzzle });
    const n = this.n,
      t = this.goal,
      all = this.seats,
      at = (i: number) => {
        if (!this.near(p, this.points[i], loc))
          throw Error("Reach checkpoint " + (i + 1) + " within 20 m");
      };
    let hint = this.game.score;

    if (n === 4) {
      const i = p.stock ? p.team : 1 - p.team;
      hint =
        "Red base 1 · Blue base 2. Steal the opposite flag and return it to your base.";
      add((p.stock ? "Bank" : "Take") + " flag at " + (i + 1), () => {
        at(i);
        if (!p.stock) {
          if (this.team(p.team).some((x) => x.stock))
            throw Error("Flag in transit");
          p.stock = 1;
        } else {
          p.stock = 0;
          p.score++;
          if (this.team(p.team).reduce((a, x) => a + x.score, 0) >= t)
            this.finish(this.team(p.team), "Flags secured");
        }
      });
    }
    if ([7, 9].includes(n) && p.step < t) {
      hint = "Follow the numbered course in order · " + p.step + "/" + t;
      add(
        (n === 7 ? "Unlock treasure " : "Check in ") + (p.step + 1),
        () => {
          at(p.step);
          p.step++;
          p.score += n === 7 ? p.step * 10 : 1;
          if (p.step === t)
            this.finish(
              [p],
              n === 7 ? "All treasure found" : "Course complete",
            );
        },
        n === 7,
      );
    }
    if (n === 3 || n === 10) {
      const wait =
        n === 10 ? Math.ceil((this.start + t * 1000 - now) / 1000) : 0;
      hint =
        wait > 0
          ? "Hide for " + wait + "s"
          : "Keep distance. Tag virtually within 20 m. No physical contact.";
      if (p.team === (n === 3 ? 1 : 0))
        add(n === 3 ? "Infect" : "Reveal", () => {
          if (wait > 0) throw Error("Hiding phase");
          const q = all.find(
            (x) => x.team !== p.team && this.near(p, loc(x.name), loc),
          );
          if (!q) throw Error("Nobody in range");
          p.score++;
          if (n === 10) this.finish(this.team(0), "Found");
          else {
            q.team = 1;
            if (!this.team(0).length)
              this.finish(this.team(1), "Outbreak complete");
          }
        });
    }
    if (n === 8) {
      hint = "Complete each field puzzle once in any order.";
      this.points.forEach((_, i) => {
        if (!(p.stock & (1 << i)))
          add(
            "Solve task " + (i + 1),
            () => {
              at(i);
              p.stock |= 1 << i;
              if (++p.score === t) this.finish([p], "Checklist complete");
            },
            true,
          );
      });
    }
    if (n === 11 || n === 17)
      hint =
        "Hold uncontested " +
        (n === 11
          ? "numbered zones within 20 m"
          : "centre within " + t + " m") +
        " for one team point per second.";
    if (this.social) {
      hint =
        "Discuss in person. One final vote each. Majority exposes the infiltrator. " +
        this.value +
        "/" +
        t +
        " recovered. " +
        all.filter((x) => x.vote).length +
        " votes.";
      if (!p.team)
        add(
          ["Collect evidence", "Restore record", "Complete operation"][n - 14],
          () => {
            p.score++;
            if (++this.value >= t) this.finish(this.team(0), "Recovered");
          },
          true,
        );
      else
        add(
          ["Destroy evidence", "Forge a record", "Intercept operation"][n - 14],
          () => {
            if (!this.value) throw Error("Nothing to disrupt");
            this.value--;
            p.score++;
            if (n === 16 && p.score >= t)
              this.finish([p], "Operations intercepted");
          },
          true,
        );
      if (!p.vote)
        for (const q of all)
          if (p !== q)
            add("Vote · " + q.name, () => {
              p.vote = q.name;
              if (all.filter((x) => x.vote === q.name).length > all.length / 2)
                this.finish(this.team(1 - q.team), "Majority verdict");
            });
    }
    if (n === 5) {
      hint =
        (this.phase ? "Active" : "Inactive") +
        " · " +
        this.value +
        "/" +
        t +
        " stages. Activate before time runs out or defuse after activation.";
      if (p.team === this.phase)
        add(
          p.team ? "Defuse" : "Activate",
          () => {
            p.score++;
            if (++this.value === t) {
              this.value = 0;
              if (this.phase) this.finish(this.team(1), "Defused");
              else this.phase = 1;
            }
          },
          true,
        );
    }
    if (n === 18) {
      hint =
        "Token · " +
        all[this.value].name +
        " · " +
        Math.ceil((this.next - now) / 1000) +
        "s · Round " +
        (this.phase + 1) +
        " of " +
        t +
        " · Avoid a penalty";
      if (p === all[this.value])
        all.forEach((x, i) => {
          if (x !== p)
            add("Pass to " + x.name, () => {
              if (now >= this.next) throw Error("Round closed");
              this.value = i;
            });
        });
    }
    if (n === 19 || n === 21 || n === 22) {
      const need = n === 19 ? t : n === 21 ? 20 + 10 * this.phase : 20;
      hint =
        (n === 19
          ? "Boss"
          : n === 21
            ? "Wave " + (this.phase + 1) + "/" + t
            : "Hotspot " + (this.phase + 1) + "/" + t) +
        " · " +
        (need - this.value) +
        " remaining · Squad health " +
        this.hp +
        " · Lose 15 every 15s";
      add(
        n === 19 ? "Strike" : n === 21 ? "Repel" : "Contain",
        () => {
          p.score += 10;
          this.value += 10;
          if (this.value >= need) {
            this.value = 0;
            if (++this.phase >= (n === 19 ? 1 : t))
              this.finish(all, "Mission complete");
          }
        },
        true,
      );
      add(
        "Restore 10 health",
        () => {
          this.hp = Math.min(100, this.hp + 10);
        },
        true,
      );
    }
    if (n === 20) {
      hint =
        "Timber " +
        p.stock +
        " · Build " +
        t +
        " shelters before nightfall. Wind removes one loose timber every 15s.";
      add(
        "Gather timber",
        () => {
          p.stock++;
        },
        true,
      );
      add("Craft shelter · 2 timber", () => {
        if (p.stock < 2) throw Error("Gather more timber");
        p.stock -= 2;
        if (++p.score === t) this.finish([p], "Camp ready");
      });
    }
    if (n === 23)
      hint =
        "Stay near the centre · Safe radius " +
        Math.round(
          (this.s.radius * (this.end - now)) / (this.end - this.start),
        ) +
        " m. Lose health outside every 5s after 15s.";
    if (n === 6) {
      hint =
        "Runner reaches point 1. Tracker solves signals within 20 m of Runner. No physical targeting.";
      add(
        p.team ? "Register signal" : "Finish at 1",
        () => {
          if (!p.team) {
            at(0);
            p.score++;
            this.finish([p], "Runner arrived");
          } else {
            if (!this.near(p, loc(this.team(0)[0].name), loc))
              throw Error("Signal out of range");
            if (++p.score >= t) this.finish([p], "Signals complete");
          }
        },
        !!p.team,
      );
    }
    if (n === 12) {
      const i = p.stock ? 1 : 0;
      add(i ? "Deliver at 2" : "Collect at 1", () => {
        at(i);
        p.stock = 1 - i;
        if (i && ++p.score === t) this.finish([p], "Deliveries complete");
      });
    }
    if (n === 13) {
      hint = "Solve each portal in sequence · " + p.step + "/" + t;
      add(
        "Open portal " + (p.step + 1),
        () => {
          at(p.step);
          p.score += 10;
          if (++p.step === t) this.finish([p], "All portals open");
        },
        true,
      );
    }
    if (n === 24) {
      const suspects = ["Amber", "Azure", "Coral", "Cobalt"];
      hint =
        "Investigate the missing key. " +
        (this.value
          ? "Witness saw " + (this.secret < 2 ? "an A" : "a C") + " initial. "
          : "") +
        (this.value >= t
          ? "Ink was " +
            (this.secret % 2 ? "blue" : "warm coloured") +
            ". Amber and Coral use warm ink."
          : "");
      if (this.value < t)
        add(
          "Decode file " + (this.value + 1) + "/" + t,
          () => {
            this.value++;
            // The menu changes from decoding to a final accusation for everyone.
            if (this.value === t)
              for (const other of all) if (other !== p) other.version++;
            p.score++;
          },
          true,
        );
      else
        suspects.forEach((x, i) =>
          add("Accuse " + x, () =>
            this.finish(
              i === this.secret ? all : [],
              "Key held by " + suspects[this.secret],
            ),
          ),
        );
    }
    if (n === 25) {
      hint =
        "Escort the relay together. Everyone must be within " +
        t +
        " m of the marker.";
      add(this.phase ? "Extract at 2" : "Retrieve at 1", () => {
        if (!all.every((x) => this.near(x, this.points[this.phase], loc, t)))
          throw Error("Wait for the squad");
        all.forEach((x) => x.score++);
        if (++this.phase === 2) this.finish(all, "Extracted");
      });
    }
    // actions
    return { list, hint };
  }
  view(name: string, now: number, loc: Locate) {
    const p = this.seats.find((x) => x.name === name)!;
    const { list, hint } = this.result
      ? { list: [], hint: this.result }
      : this.menu(p, now, loc);
    return {
      laser: this.laser && {
        players: this.laser.players,
        feed: this.laser.feed,
      },
      role: this.role(p),
      hint,
      version: p.version,
      actions: list.map((x) => ({ label: x.label, puzzle: x.puzzle })),
      question: p.a + " + " + p.b,
      board: this.seats.map((x) => ({
        name: x.name,
        score: this.social && !this.result ? undefined : x.score,
        role: !this.social || this.result ? this.role(x) : undefined,
        hp: this.n === 23 ? x.hp : undefined,
      })),
    };
  }
  act(
    name: string,
    body: unknown,
    now: number,
    loc: Locate,
    online: (n: string) => boolean = () => true,
  ) {
    if (this.laser) {
      if (this.result || now < this.start || now >= this.end)
        throw Error("Inactive match");
      this.laser.act(name, body, now, online);
      for (const seat of this.seats)
        seat.score = this.laser.players.find(
          (x) => x.name === seat.name,
        )!.score;
      if (this.seats.some((x) => x.score >= this.goal))
        this.best("Tag target reached");
      return;
    }
    const p = this.seats.find((x) => x.name === name),
      b = command.parse(body);
    if (
      !p ||
      this.result ||
      now < this.start ||
      now >= this.end ||
      now < p.cooldown ||
      p.version !== b.version
    )
      throw Error("Wait or refresh the action");
    if (gps(this.game) && !loc(name))
      throw Error("Fresh GPS inside arena required");
    const action = this.menu(p, now, loc).list[b.index];
    if (!action) throw Error("Action unavailable");
    p.cooldown = now + 1200;
    if (action.puzzle && String(p.a + p.b) !== b.answer)
      throw Error("Check your answer");
    action.run();
    p.version++;
    p.a = randomInt(2, 18);
    p.b = randomInt(2, 18);
  }
  tick(now: number, loc: Locate) {
    if (this.result || now < this.start) return;
    if (this.laser) {
      this.laser.update(now);
      if (now >= this.end) this.best("Time up");
      return;
    }
    const n = this.n,
      t = this.goal,
      all = this.seats;

    if ([11, 17].includes(n) && now - this.last >= 1000) {
      this.last = now;
      for (const zone of n === 11 ? this.points : [this.s]) {
        const occupants = all.filter((p) =>
          this.near(p, zone, loc, n === 17 ? t : 20),
        );
        if (
          occupants.length &&
          occupants.every((x) => x.team === occupants[0].team)
        )
          occupants.sort((a, b) => a.score - b.score)[0].score++;
      }
    }
    if (n === 18 && now >= this.next) {
      all[this.value].score--;
      this.value = (this.value + 1) % all.length;
      this.next += 15000;
      if (++this.phase >= t) return this.best("Token rounds over");
    }
    if (now >= this.next && [19, 20, 21, 22, 23].includes(n)) {
      this.next += n === 23 ? 5000 : 15000;
      if (n === 20) all.forEach((p) => (p.stock = Math.max(0, p.stock - 1)));
      else if (n === 23) {
        for (const p of all)
          if (p.hp > 0) {
            if (
              !this.near(
                p,
                this.s,
                loc,
                (this.s.radius * (this.end - now)) / (this.end - this.start),
              )
            )
              p.hp--;
            else p.score++;
          }
        const alive = all.filter((x) => x.hp > 0);
        if (alive.length <= 1) return this.finish(alive, "Ring closed");
      } else if ((this.hp -= 15) <= 0)
        return this.finish([], "Squad overwhelmed");
    }

    // tick
    if (now >= this.end) {
      if (n === 9) return this.finish([], "Course unfinished");
      if (n === 3 || n === 10)
        return this.finish(this.team(n === 3 ? 0 : 1), "Survived");
      if (n === 5) return this.finish(this.team(1 - this.phase), "Timer ended");
      if (this.social) return this.finish(this.team(1), "Unresolved case");
      if ([19, 21, 22, 23].includes(n))
        return this.finish([], "Objective incomplete");
      if ([6, 24, 25].includes(n)) return this.finish([], "Mission expired");
      // timeout
      this.best("Time up");
    }
  }
}
