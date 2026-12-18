import React from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/barlow-condensed/800-italic.css";
import "@fontsource/inter/latin-400.css";
import "./style.css";
import { Public } from "./catalog";
navigator.serviceWorker?.register("/sw.js");
import { Auth as LocalAuth, call } from "./client";
import { Lobby } from "./Lobby";
import { Training } from "./Training";
import { Social } from "./Social";
import FirebaseLogin from "./FirebaseLogin";
import { registry } from "../../packages/shared/games";
function App() {
  const [page, set] = React.useState(location.hash.slice(1) || "home");
  React.useEffect(() => {
    window.onhashchange = () => {
      set(location.hash.slice(1) || "home");
      scrollTo(0, 0);
    };
  }, []);
  const [state, update] = React.useState<any>();
  const refresh = () =>
    call("state")
      .then(update)
      .catch(() => update(null));
  React.useEffect(() => {
    refresh();
  }, [page]);
  const u = state?.user;
  const Auth = state?.firebase ? FirebaseLogin : LocalAuth;
  const links = (items: string) =>
    items.split(",").map((x) => {
      const [id, label] = x.split("=");
      return (
        <a key={id} href={"#" + id}>
          {label}
        </a>
      );
    });
  if (state === undefined) return <>Loading Play Beyond…</>;
  if (!state) return <button onClick={refresh}>Offline · Retry</button>;
  const account = ["login", "signup", "forgot", "reset"].includes(
    page.split("/")[0],
  );
  const games = registry(state.overrides, state.hidden);
  const content =
    page === "leaders" ? (
      <>
        <h2>Leaderboard</h2>
        {state.leaders.map((x: any, i: number) => (
          <article key={x.name}>
            {i + 1}　{x.name}　{x.xp} XP
          </article>
        ))}
      </>
    ) : ["home", "games", "how", "safety", "game"].includes(
        page.split("/")[0],
      ) ? (
      <Public overrides={state.overrides} page={page} hidden={state.hidden} />
    ) : !u || account ? (
      <section className="auth">
        <Auth
          config={state.firebase}
          key={page}
          page={account ? page : "login"}
          done={() => {
            location.hash = sessionStorage.next || "dashboard";
            delete sessionStorage.next;
            refresh();
          }}
        />
      </section>
    ) : ["join", "create"].includes(page.split("/")[0]) ? (
      <Lobby games={games} page={page} name={u.name} list={state.list} />
    ) : page === "training" ? (
      games[1].enabled && games[1].status ? (
        <Training />
      ) : (
        <a href="#games">Browse games</a>
      )
    ) : ["friends", "settings", "admin"].includes(page) ? (
      <Social page={page} u={u} refresh={refresh} />
    ) : (
      <>
        <h2>Welcome, {u.name}</h2>
        <article>
          ◉　Level {1 + Math.floor(u.xp / 100)}　·　{u.xp} XP　·　
          {u.history.length} games　·　{u.wins} wins
        </article>
        <a className="btn" href="#create">
          Create a Room
        </a>
        <a className="btn alt" href="#join">
          Join Room
        </a>
        <p>
          <a href="#friends">
            Notifications ({u.notes.length + u.requests.length})
          </a>
          　{u.admin && <a href="#admin">Admin</a>}
        </p>
        <h2>My games</h2>
        {games.map((g) => {
          const results = u.results?.filter((x: any) => x.game === g.slug);
          if (!results?.length) return null;
          const wins = results.filter((x: any) => x.win).length;
          return (
            <article key={g.slug}>
              <b>{g.name}</b> · {wins} wins · {results.length - wins} losses ·
              Latest {results[0].role} · {results[0].score} pts ·{" "}
              {results[0].seconds}s {wins > 0 && "🏆 First victory"}
            </article>
          );
        })}
        {u.history.length
          ? u.history.map((s: string, i: number) => (
              <article key={i}>{s}</article>
            ))
          : "No matches yet."}
        <p>
          <a href="#games">Explore games →</a>
        </p>
      </>
    );
  if (!u && ["create", "join", "training"].includes(page.split("/")[0]))
    sessionStorage.next = page;
  return (
    <>
      <header>
        <a className="logo" href="#">
          <img width="42" src="/mark.svg" />
          Play Beyond
        </a>
        <nav>
          {u
            ? links(
                "dashboard=Home,games=Discover,leaders=Leaderboard,join=Lobby,friends=Friends,settings=Settings",
              )
            : links("games=Games,how=How It Works,safety=Safety")}
        </nav>
        <aside>
          {u ? (
            <button
              onClick={async () => {
                await call("auth/logout", {});
                location.href = "/";
                location.reload();
              }}
            >
              Logout
            </button>
          ) : (
            <>
              <a href="#login">Login</a>
              <a className="btn" href="#signup">
                Sign Up
              </a>
            </>
          )}
        </aside>
      </header>
      <main>{content}</main>
      <footer>
        {links(
          "home=Play Beyond,games=Games,how=How It Works,safety=Safety & Privacy,leaders=Leaderboard",
        )}
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
import "./catalog.css";
