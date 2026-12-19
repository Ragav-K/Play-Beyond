import { z } from "zod";
export const point = z.object({
  lat: z.number().min(-85).max(85),
  lng: z.number().min(-180).max(180),
});
export const rules = point.extend({
  laser: z.enum(["camera", "arena"]).optional(),
  name: z.string().trim().min(2).max(40),
  game: z.string().default("manhunt"),
  target: z.coerce.number().int().optional(),
  points: z.array(point).max(10).default([]),
  limit: z.coerce.number().int().min(1).max(24),
  minutes: z.coerce.number().int().min(1).max(90),
  head: z.coerce.number().min(5).max(180),
  radius: z.coerce.number().min(50).max(2000),
  range: z.coerce.number().min(10).max(50),
  public: z.boolean(),
});
export type Rules = z.infer<typeof rules>;
export type Point = z.infer<typeof point>;
