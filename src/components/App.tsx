"use client";

import { useCallback, useEffect, useState } from "react";
import { api, type ClientState } from "@/lib/client";
import { DAY_SHORT, localDateKey, WEEK_ORDER } from "@/lib/dates";
import { PeopleView } from "./PeopleView";
import { PrayView } from "./PrayView";
import { RemindersView } from "./RemindersView";

type Tab = "pray" | "people" | "remind";

export type Actions = {
  /** Runs a change against the API, then reloads everything. Errors show in the status line. */
  run: (fn: () => Promise<unknown>) => Promise<boolean>;
  reload: () => Promise<void>;
  setData: React.Dispatch<React.SetStateAction<ClientState | null>>;
  findScripture: (requestId: string) => Promise<void>;
  finding: Set<string>;
  findErrors: Record<string, string>;
};

export function App({ vapidKey }: { vapidKey: string }) {
  const [data, setData] = useState<ClientState | null>(null);
  const [loadError, setLoadError] = useState("");
  const [status, setStatus] = useState("");
  const [tab, setTab] = useState<Tab>("pray");
  const [today, setToday] = useState<{ day: number; key: string } | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [finding, setFinding] = useState<Set<string>>(new Set());
  const [findErrors, setFindErrors] = useState<Record<string, string>>({});

  const reload = useCallback(async () => {
    try {
      setData(await api<ClientState>("/api/state"));
      setLoadError("");
    } catch (e) {
      setLoadError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setToday((t) => (t?.key === localDateKey(d) ? t : { day: d.getDay(), key: localDateKey(d) }));
    };
    tick();
    setSel((s) => s ?? new Date().getDay());
    reload();
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        tick();
        reload();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    }
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [reload]);

  const run = useCallback(
    async (fn: () => Promise<unknown>) => {
      setStatus("");
      try {
        await fn();
        await reload();
        return true;
      } catch (e) {
        setStatus((e as Error).message);
        await reload();
        return false;
      }
    },
    [reload],
  );

  const findScripture = useCallback(
    async (requestId: string) => {
      setFinding((s) => new Set(s).add(requestId));
      setFindErrors((m) => {
        const next = { ...m };
        delete next[requestId];
        return next;
      });
      try {
        await api(`/api/requests/${requestId}/scripture`, "POST");
        await reload();
      } catch (e) {
        setFindErrors((m) => ({ ...m, [requestId]: (e as Error).message }));
      } finally {
        setFinding((s) => {
          const n = new Set(s);
          n.delete(requestId);
          return n;
        });
      }
    },
    [reload],
  );

  const actions: Actions = { run, reload, setData, findScripture, finding, findErrors };

  async function signOut() {
    await fetch("/api/logout", { method: "POST" }).catch(() => {});
    // Full reload on purpose: clears all in-memory state after signing out.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/login";
  }

  const people = data?.people ?? [];
  const openCount = people.reduce((n, p) => n + p.requests.filter((r) => !r.answeredAt).length, 0);

  return (
    <>
      <header className="cover pad">
        <div className="wrap">
          <div className="cover-top">
            <div>
              <h1>PrayBud</h1>
              <div className="sub">
                {today
                  ? new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })
                  : " "}
                {people.length > 0 &&
                  ` · ${people.length} ${people.length === 1 ? "person" : "people"} · ${openCount} open ${openCount === 1 ? "request" : "requests"}`}
              </div>
            </div>
            <button className="signout" onClick={signOut}>
              Sign out
            </button>
          </div>
          <div className="ribbon" aria-label="This week">
            {WEEK_ORDER.map((d) => {
              const onDay = people.filter((p) => p.days.includes(d));
              const isToday = today?.day === d;
              return (
                <button
                  key={d}
                  className={`day${d === sel ? " sel" : ""}${isToday ? " istoday" : ""}`}
                  aria-pressed={d === sel}
                  onClick={() => {
                    setSel(d);
                    setTab("pray");
                  }}
                >
                  <b>
                    <span>{DAY_SHORT[d]}</span>
                    {isToday && <span className="today">Today</span>}
                  </b>
                  {onDay.slice(0, 3).map((p) => (
                    <i key={p.id} className={isToday && today && p.prayedDates.includes(today.key) ? "done" : ""}>
                      {p.name}
                    </i>
                  ))}
                  {onDay.length > 3 && <span className="more">+{onDay.length - 3} more</span>}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="pad">
        <div className="wrap">
          <nav className="tabs">
            {(
              [
                ["pray", "Pray"],
                ["people", "People & requests"],
                ["remind", "Reminders"],
              ] as const
            ).map(([t, label]) => (
              <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>
                {label}
              </button>
            ))}
          </nav>

          {loadError && !data && (
            <div className="empty">
              <p className="name">Couldn&apos;t load your prayer list</p>
              <p>{loadError}</p>
              <button className="btn pri" onClick={reload}>
                Try again
              </button>
            </div>
          )}
          {!data && !loadError && <p className="lede">Opening your prayer list…</p>}

          {data && today && sel !== null && (
            <>
              {tab === "pray" && (
                <PrayView data={data} day={sel} today={today} actions={actions} goPeople={() => setTab("people")} />
              )}
              {tab === "people" && <PeopleView data={data} actions={actions} />}
              {tab === "remind" && <RemindersView data={data} actions={actions} vapidKey={vapidKey} />}
            </>
          )}
          <div className="status bad" role="alert">
            {status}
          </div>
        </div>
      </main>
      <footer className="pad">
        <div className="wrap">
          Scripture quotations are from the ESV® Bible, © 2001 by Crossway. Passages and quotes found by Claude can be
          wrong. Check a quote against its source before you share it.
        </div>
      </footer>
    </>
  );
}
