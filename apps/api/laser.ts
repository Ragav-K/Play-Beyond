import { z } from "zod";
import { drone, type Fighter, type Kit } from "../../packages/shared/laser";
export const kit = z
  .object({
    color: z.number().int().min(0).max(5),
    weapon: z.number().int().min(0).max(1),
  })
  .strict();
const input = z
  .object({
    version: z.number().int().nonnegative(),
    op: z.enum(["fire", "shield", "reload"]),
    color: z.number().int().min(-1).max(5).optional(),
    x: z.number().min(0).max(1).optional(),
    y: z.number().min(0).max(1).optional(),
    at: z.number().optional(),
  })
  .strict();
export class Laser {
  players: Fighter[];
  feed: string[] = [];
  constructor(
    names: string[],
    kits: Kit[],
    public camera: boolean,
    public start: number,
  ) {
    this.players = names.map((name, i) => ({
      ...kits[i],
      name,
      score: 0,
      hp: 100,
      down: 0,
      guard: 0,
      ammo: 12,
      reload: 0,
      shield: 0,
      hits: 0,
      version: 0,
      next: 0,
      damageAt: 0,
      message: "",
    }));
  }
  update(now: number) {
    for (const p of this.players) {
      if (p.down && p.down <= now) {
        p.hp = 100;
        p.ammo = 12;
        p.guard = p.down + 1500;
        p.down = 0;
        p.message = "Back online";
      }
      if (p.reload && p.reload <= now) {
        p.ammo = 12;
        p.reload = 0;
        p.message = "Charged";
      }
    }
  }
  act(
    name: string,
    body: unknown,
    now: number,
    online: (n: string) => boolean,
  ) {
    const b = input.parse(body),
      p = this.players.find((x) => x.name === name);
    this.update(now);
    if (!p || p.version !== b.version || p.down || p.next > now || p.reload)
      throw Error("Emitter busy");
    if (b.op === "shield") {
      if (p.shield > now) throw Error("Shield cooling");
      p.shield = now + 12000;
      p.guard = now + 2000;
      p.message = "Shield online";
      p.next = now + 150;
    } else if (b.op === "reload") {
      if (p.ammo === 12) throw Error("Already full");
      p.reload = now + 1500;
      p.message = "Charging…";
    } else {
      const cost = p.weapon ? 2 : 1;
      if (p.ammo < cost) throw Error("Reload first");
      let victim: Fighter | undefined;
      if (this.camera) {
        if (b.color === undefined) throw Error("Missing scan");
        victim = this.players.find((x) => x.color === b.color);
      } else {
        const { at, x, y } = b;
        if (
          at === undefined ||
          x === undefined ||
          y === undefined ||
          at < this.start ||
          at > now + 250 ||
          now - at > 1000
        )
          throw Error("Shot expired");
        victim = this.players.find((q) => {
          const pos = drone(q.color, at - this.start);
          return Math.hypot(x - pos.x, y - pos.y) < (p.weapon ? 0.115 : 0.084);
        });
      }
      p.ammo -= cost;
      p.next = now + (p.weapon ? 850 : 340);
      p.guard = 0;
      p.message = "Miss";
      if (victim && victim !== p && !victim.down && online(victim.name)) {
        if (victim.guard > now) p.message = "Blocked";
        else {
          const damage = p.weapon ? 50 : 25;
          p.hits++;
          victim.hp = Math.max(0, victim.hp - damage);
          victim.damageAt = now;
          victim.message = "Hit by " + name;
          p.message = "Hit · " + victim.name + " −" + damage;
          if (!victim.hp) {
            victim.down = now + 3000;
            victim.reload = 0;
            victim.version++;
            p.score++;
            p.message = "Tagged " + victim.name;
            this.feed.unshift(name + " › " + victim.name);
            this.feed.length = Math.min(3, this.feed.length);
          }
        }
      }
    }
    p.version++;
  }
}
