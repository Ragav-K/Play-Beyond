import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Public, matches } from "../apps/web/catalog";
import {
  registry,
  overrideSchema,
  launch,
  categories,
} from "../packages/shared/games";
test("25 distinct cards and routes, filters and server configuration ceilings", () => {
  const all = registry(),
    page = (page: string) =>
      renderToStaticMarkup(React.createElement(Public, { page, hidden: [] }));
  for (const k of ["slug", "id", "description", "name"] as const)
    assert.equal(new Set(all.map((g) => g[k])).size, 25);
  const html = page("games");
  for (const g of all) {
    assert.ok(html.includes("#game/" + g.slug));
    assert.ok(page("game/" + g.slug).includes(g.name));
    assert.ok(matches(g, g.name, [categories[g.category]]));
    assert.ok(!matches(g, "", ["nonexistent"]));
    assert.equal(
      launch(registry({}, [g.id]).find((x) => x.id === g.id)!),
      null,
    );
    const { description, minutes, initial, max, status, category } = g;
    const settings = { description, minutes, initial, max, status, category };
    assert.ok(overrideSchema(g).safeParse(settings).success, g.name);
    assert.ok(
      !overrideSchema(g).safeParse({ ...settings, initial: g.high + 1 })
        .success,
    );
  }
});
