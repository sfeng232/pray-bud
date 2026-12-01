"use client";

import { api, type ClientState } from "@/lib/client";
import { DAY_LONG, lightestDay, localDateKey } from "@/lib/dates";
import { libraryScripture } from "@/lib/library";
import type { Person } from "@/lib/types";
import type { Actions } from "./App";
import { ScriptureBlock } from "./ScriptureBlock";

function formatDate(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function PrayView({
  data,
  day,
  today,
  actions,
  goPeople,
}: {
  data: ClientState;
  day: number;
  today: { day: number; key: string };
  actions: Actions;
  goPeople: () => void;
}) {
  const isToday = day === today.day;
  const people = data.people.filter((p) => p.days.includes(day));
  const prayedCount = people.filter((p) => p.prayedDates.includes(today.key)).length;

  async function togglePrayed(p: Person) {
    const prayed = !p.prayedDates.includes(today.key);
    // Update the screen straight away; the reload afterwards confirms it.
    actions.setData((d) =>
      d && {
        ...d,
        people: d.people.map((x) =>
          x.id !== p.id
            ? x
            : { ...x, prayedDates: prayed ? [today.key, ...x.prayedDates] : x.prayedDates.filter((k) => k !== today.key) },
        ),
      },
    );
    await actions.run(() => api(`/api/people/${p.id}/prayed`, "POST", { date: today.key, prayed }));
  }

  async function spreadUnscheduled() {
    await actions.run(async () => {
      const lists = data.people.map((p) => [...p.days]);
      for (const [i, p] of data.people.entries()) {
        if (p.days.length) continue;
        const d = lightestDay(lists);
        lists[i] = [d];
        await api(`/api/people/${p.id}`, "PATCH", { days: [d] });
      }
    });
  }

  if (!data.people.length) {
    return (
      <div className="empty">
        <p className="name">Start your prayer list</p>
        <p>Add the people you pray for and what they&apos;ve asked. Each gets days of the week, scripture to pray and a reminder.</p>
        <button className="btn pri" onClick={goPeople}>
          Add someone
        </button>
      </div>
    );
  }

  return (
    <section>
      <h2>
        {isToday ? "Today, " : ""}
        {DAY_LONG[day]}
      </h2>
      <p className="lede">
        {people.length
          ? isToday
            ? `${prayedCount} of ${people.length} prayed for today.`
            : `${people.length} ${people.length === 1 ? "person" : "people"} on ${DAY_LONG[day]}s.`
          : ""}
      </p>

      {!people.length ? (
        <div className="empty">
          <p className="name">No one on {DAY_LONG[day]}</p>
          <p>Choose days for people under People &amp; requests.</p>
          <div className="row" style={{ justifyContent: "center" }}>
            {data.people.some((p) => !p.days.length) && (
              <button className="btn pri" onClick={spreadUnscheduled}>
                Spread unscheduled people across the week
              </button>
            )}
            <button className="btn" onClick={goPeople}>
              Edit days
            </button>
          </div>
        </div>
      ) : (
        <div className="grid">
          {people.map((p) => {
            const done = isToday && p.prayedDates.includes(today.key);
            const open = p.requests.filter((r) => !r.answeredAt);
            const general = libraryScripture("", p.name);
            return (
              <article key={p.id} className={`card${done ? " done" : ""}`}>
                <div className="ph">
                  <div>
                    <h3 className="name">{p.name}</h3>
                    {p.relationship && <div className="rel">{p.relationship}</div>}
                  </div>
                  {isToday && (
                    <button className={`btn ${done ? "ok" : "pri"}`} onClick={() => togglePrayed(p)} aria-pressed={done}>
                      {done ? "Prayed today ✓" : "Mark prayed"}
                    </button>
                  )}
                </div>

                {open.length ? (
                  open.map((r) => (
                    <div className="req" key={r.id}>
                      <p className="req-text">
                        {r.text} <span className="date">· {formatDate(localDateKey(new Date(r.createdAt)))}</span>
                      </p>
                      <ScriptureBlock person={p} request={r} claude={data.features.claude} actions={actions} />
                    </div>
                  ))
                ) : (
                  <div className="req">
                    <p className="small">No open requests. Pray for them generally, or add a request under People.</p>
                    {general.verses.map((v) => (
                      <div className="verse" key={v.ref}>
                        {v.text}
                        <cite>{v.ref} ESV</cite>
                      </div>
                    ))}
                  </div>
                )}

                {p.prayedDates.length > 0 && (
                  <div className="small" style={{ marginTop: 10 }}>
                    Prayed {p.prayedDates.length} {p.prayedDates.length === 1 ? "time" : "times"} · last{" "}
                    {p.prayedDates[0] === today.key ? "today" : formatDate(p.prayedDates[0])}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
