"use client";

import { useState } from "react";
import { api, type ClientState } from "@/lib/client";
import { DAY_SHORT, localDateKey, WEEK_ORDER } from "@/lib/dates";
import type { Person, PrayerRequest } from "@/lib/types";
import type { Actions } from "./App";

function DayChips({ days, onToggle }: { days: number[]; onToggle: (d: number) => void }) {
  return (
    <div className="chips">
      {WEEK_ORDER.map((d) => (
        <button
          type="button"
          key={d}
          className={`chip${days.includes(d) ? " on" : ""}`}
          aria-pressed={days.includes(d)}
          onClick={() => onToggle(d)}
        >
          {DAY_SHORT[d]}
        </button>
      ))}
    </div>
  );
}

const toggle = (days: number[], d: number) => (days.includes(d) ? days.filter((x) => x !== d) : [...days, d]);
const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });

function AddPerson({ actions, claude }: { actions: Actions; claude: boolean }) {
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("");
  const [request, setRequest] = useState("");
  const [days, setDays] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    let created: Person | null = null;
    const ok = await actions.run(async () => {
      created = await api<Person>("/api/people", "POST", { name, relationship, days, request: request.trim() || undefined });
    });
    setBusy(false);
    if (!ok) return;
    setName("");
    setRelationship("");
    setRequest("");
    setDays([]);
    const first = (created as Person | null)?.requests[0];
    if (claude && first) actions.findScripture(first.id);
  }

  return (
    <form className="card" onSubmit={submit}>
      <h3 className="name">Add someone</h3>
      <label htmlFor="n-name">Name</label>
      <input id="n-name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Mum, or Pastor Dan" maxLength={120} required />
      <label htmlFor="n-rel">Relationship or group (optional)</label>
      <input id="n-rel" type="text" value={relationship} onChange={(e) => setRelationship(e.target.value)} placeholder="Family, small group, work…" maxLength={120} />
      <label htmlFor="n-req">Prayer request (optional)</label>
      <textarea id="n-req" value={request} onChange={(e) => setRequest(e.target.value)} placeholder="What did they ask you to pray for?" maxLength={2000} />
      <label>Days to pray for them</label>
      <DayChips days={days} onToggle={(d) => setDays((x) => toggle(x, d))} />
      <p className="small">Leave blank to put them on your least busy day.</p>
      <button className="btn pri" disabled={busy || !name.trim()}>
        {busy ? "Adding…" : "Add to prayer list"}
      </button>
    </form>
  );
}

function RequestRow({ r, editing, actions }: { r: PrayerRequest; editing: boolean; actions: Actions }) {
  const [note, setNote] = useState(r.answerNote ?? "");
  const [text, setText] = useState(r.text);
  return (
    <div className="req">
      {editing && !r.answeredAt ? (
        <textarea
          aria-label="Request"
          value={text}
          maxLength={2000}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => {
            if (text.trim() && text.trim() !== r.text) actions.run(() => api(`/api/requests/${r.id}`, "PATCH", { text }));
          }}
        />
      ) : (
        <p className="req-text">
          {r.text} <span className="date">· {shortDate(r.createdAt)}</span>
        </p>
      )}
      {r.answeredAt && (
        <div className="answered">
          Answered {shortDate(r.answeredAt + "T12:00:00")}
          {r.answerNote ? `: ${r.answerNote}` : ""}
        </div>
      )}
      {editing && !r.answeredAt && (
        <input
          type="text"
          aria-label="How was it answered? (optional)"
          placeholder="How was it answered? (optional)"
          value={note}
          maxLength={1000}
          onChange={(e) => setNote(e.target.value)}
          style={{ marginTop: 8 }}
        />
      )}
      <div className="row">
        {r.answeredAt ? (
          <button className="btn link" onClick={() => actions.run(() => api(`/api/requests/${r.id}`, "PATCH", { answeredAt: null }))}>
            Mark not answered
          </button>
        ) : (
          <button
            className="btn link"
            onClick={() =>
              actions.run(() =>
                api(`/api/requests/${r.id}`, "PATCH", { answeredAt: localDateKey(), answerNote: note.trim() || null }),
              )
            }
          >
            Mark answered
          </button>
        )}
        {editing && (
          <button className="btn link danger" onClick={() => actions.run(() => api(`/api/requests/${r.id}`, "DELETE"))}>
            Delete request
          </button>
        )}
      </div>
    </div>
  );
}

function PersonCard({ p, actions, claude }: { p: Person; actions: Actions; claude: boolean }) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [newReq, setNewReq] = useState("");
  const [name, setName] = useState(p.name);
  const [relationship, setRelationship] = useState(p.relationship);
  const open = p.requests.filter((r) => !r.answeredAt);
  const answered = p.requests.filter((r) => r.answeredAt);

  async function addRequest(e: React.FormEvent) {
    e.preventDefault();
    const text = newReq.trim();
    if (!text) return;
    let created: PrayerRequest | null = null;
    const ok = await actions.run(async () => {
      created = await api<PrayerRequest>(`/api/people/${p.id}/requests`, "POST", { text });
    });
    if (!ok) return;
    setNewReq("");
    const id = (created as PrayerRequest | null)?.id;
    if (claude && id) actions.findScripture(id);
  }

  return (
    <article className="card">
      <div className="ph">
        <div>
          <h3 className="name">{p.name}</h3>
          {p.relationship && <div className="rel">{p.relationship}</div>}
        </div>
        <button className="btn link" onClick={() => { setEditing(!editing); setConfirmDelete(false); }}>
          {editing ? "Done" : "Edit"}
        </button>
      </div>

      <label>Days</label>
      <DayChips days={p.days} onToggle={(d) => actions.run(() => api(`/api/people/${p.id}`, "PATCH", { days: toggle(p.days, d) }))} />
      {!p.days.length && <p className="small">Not on any day yet, so they won&apos;t appear in your week.</p>}

      {open.map((r) => (
        <RequestRow key={r.id} r={r} editing={editing} actions={actions} />
      ))}

      <form onSubmit={addRequest} style={{ marginTop: 12 }}>
        <label htmlFor={`ar-${p.id}`}>New request</label>
        <div className="row">
          <input
            id={`ar-${p.id}`}
            type="text"
            value={newReq}
            onChange={(e) => setNewReq(e.target.value)}
            placeholder="Add a request"
            maxLength={2000}
            style={{ flex: "1 1 200px" }}
          />
          <button className="btn" disabled={!newReq.trim()}>
            Add
          </button>
        </div>
      </form>

      {answered.length > 0 && (
        <details>
          <summary>
            {answered.length} answered {answered.length === 1 ? "prayer" : "prayers"}
          </summary>
          {answered.map((r) => (
            <RequestRow key={r.id} r={r} editing={editing} actions={actions} />
          ))}
        </details>
      )}

      {editing && (
        <div style={{ marginTop: 14, borderTop: "1px solid var(--line)", paddingTop: 6 }}>
          <label htmlFor={`en-${p.id}`}>Name</label>
          <input
            id={`en-${p.id}`}
            type="text"
            value={name}
            maxLength={120}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => name.trim() && name.trim() !== p.name && actions.run(() => api(`/api/people/${p.id}`, "PATCH", { name }))}
          />
          <label htmlFor={`er-${p.id}`}>Relationship</label>
          <input
            id={`er-${p.id}`}
            type="text"
            value={relationship}
            maxLength={120}
            onChange={(e) => setRelationship(e.target.value)}
            onBlur={() =>
              relationship.trim() !== p.relationship && actions.run(() => api(`/api/people/${p.id}`, "PATCH", { relationship }))
            }
          />
          <div className="row" style={{ marginTop: 14 }}>
            {confirmDelete ? (
              <>
                <button className="btn danger" onClick={() => actions.run(() => api(`/api/people/${p.id}`, "DELETE"))}>
                  Yes, remove {p.name} and their requests
                </button>
                <button className="btn" onClick={() => setConfirmDelete(false)}>
                  Keep
                </button>
              </>
            ) : (
              <button className="btn danger" onClick={() => setConfirmDelete(true)}>
                Remove person
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

export function PeopleView({ data, actions }: { data: ClientState; actions: Actions }) {
  return (
    <section>
      <h2>People &amp; requests</h2>
      <p className="lede">Write down what people ask you to pray for, and pick the days you&apos;ll pray for each person.</p>
      <div className="grid">
        <AddPerson actions={actions} claude={data.features.claude} />
        {data.people.map((p) => (
          <PersonCard key={p.id} p={p} actions={actions} claude={data.features.claude} />
        ))}
      </div>
    </section>
  );
}
