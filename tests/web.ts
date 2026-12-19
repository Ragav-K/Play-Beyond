import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Public } from "../apps/web/catalog";
import { Auth } from "../apps/web/client";
test("discovery distinguishes training and future modes", () => {
  const page = (page: string) =>
    renderToStaticMarkup(React.createElement(Public, { page, hidden: [] }));
  assert.match(page("game/0"), /#create/);
  assert.match(page("game/1"), /#training/);
  assert.match(page("game/1"), /#create\/camera-laser-tag/);
  for (let i = 2; i < 10; i++)
    assert.match(page("game/" + i), /#create|#training/);
  assert.match(
    renderToStaticMarkup(
      React.createElement(Auth, { page: "signup", done: () => {} }),
    ),
    /type="password"/,
  );
});
