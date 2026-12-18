import React from "react";
import { call } from "./client";
import { categories, statuses, ceiling } from "../../packages/shared/games";
export function Social({
  u,
  page,
  refresh,
}: {
  u: any;
  page: string;
  refresh: () => void;
}) {
  async function run(action: string, name = "") {
    try {
      await call("social", { action, name });
      refresh();
    } catch (e) {
      alert(e);
    }
  }
  const button = (action: string, name: string) => (
    <button onClick={() => run(action, name)}>{action}</button>
  );
  if (page === "admin" && u.admin)
    return (
      <>
        <h2>Administration</h2>
        <p>
          {u.admin.users.length} accounts · {u.admin.online} online in rooms
          service · {u.admin.rooms} rooms · {u.admin.matches} matches
        </p>
        {u.admin.reports.map((s: string, i: number) => (
          <article key={i}>
            {s} {button("Resolve", s)}
          </article>
        ))}
        {u.admin.users.map((x: any) => (
          <article key={x.name}>
            {x.name} {button(x.banned ? "Restore" : "Suspend", x.name)}
          </article>
        ))}
        {u.admin.games.map((g: any) => (
          <article key={g.slug}>
            <h3>{g.name}</h3>
            {g.count} matches · Sessions {g.sessions.join(", ") || "none"}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const settings = Object.fromEntries(
                  Array.from(new FormData(e.currentTarget), ([k, v]) => [
                    k,
                    k === "description" ? v : +v,
                  ]),
                );
                try {
                  await call("configure", { slug: g.slug, settings });
                  refresh();
                } catch (err) {
                  alert(err);
                }
              }}
            >
              <label>
                Description
                <textarea
                  name="description"
                  defaultValue={g.description}
                  minLength={8}
                  maxLength={320}
                  required
                />
              </label>
              {[categories, statuses.slice(0, ceiling(g) + 1)].map(
                (items, i) => {
                  const key = i ? "status" : "category";
                  return (
                    <label key={key}>
                      {key}
                      <select name={key} defaultValue={g[key]}>
                        {items.map((x, j) => (
                          <option key={x} value={j}>
                            {x}
                          </option>
                        ))}
                      </select>
                    </label>
                  );
                },
              )}
              {["minutes", "max", "initial"].map((k) => (
                <label key={k}>
                  {k === "initial" ? g.label : k}
                  <input type="number" required name={k} defaultValue={g[k]} />
                </label>
              ))}
              <button>Save defaults</button>
            </form>{" "}
            {button(
              u.admin.hidden.includes(g.id) ? "Show" : "Hide",
              String(g.id),
            )}
          </article>
        ))}
      </>
    );
  return (
    <>
      <h2>{page}</h2>
      {page === "settings" ? (
        <>
          <p>
            Private profiles stay off leaderboards and decline new friend
            requests.
          </p>
          {button(u.private ? "Make public" : "Make private", "")}
          <h3>Blocked players</h3>
          {u.blocked.map((n: string) => (
            <article key={n}>
              {n} {button("Unblock", n)}
            </article>
          ))}
        </>
      ) : (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              run(String(f.get("action")), String(f.get("name")));
            }}
          >
            <input required name="name" placeholder="Exact player name" />
            <select name="action">
              <option>Request</option>
              <option>Report</option>
              <option>Block</option>
            </select>
            <button>Submit</button>
          </form>
          <h3>Requests</h3>
          {u.requests.length
            ? u.requests.map((n: string) => (
                <article key={n}>
                  {n} {button("Accept", n)}
                  {button("Decline", n)}
                </article>
              ))
            : "No requests"}
          <h3>Friends</h3>
          {u.friends.length
            ? u.friends.map((n: string) => (
                <article key={n}>
                  {n} {button("Invite", n)} {button("Block", n)}
                </article>
              ))
            : "No friends yet"}
          <h3>Notifications</h3>
          {u.notes.length
            ? u.notes.map((s: string, i: number) => (
                <article key={i}>
                  {s}{" "}
                  {s.includes("join ") && (
                    <a href={"#join/" + s.split(" ").pop()}>Open invitation</a>
                  )}
                </article>
              ))
            : "No notifications"}
        </>
      )}
    </>
  );
}
