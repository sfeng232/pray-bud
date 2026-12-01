"use client";

import { gospelCoalitionSearch, libraryScripture } from "@/lib/library";
import type { Person, PrayerRequest } from "@/lib/types";
import type { Actions } from "./App";

/** The verses, quote and prayer for one request, with a button to ask Claude for (new) passages. */
export function ScriptureBlock({
  person,
  request,
  claude,
  actions,
}: {
  person: Person;
  request: PrayerRequest;
  claude: boolean;
  actions: Actions;
}) {
  const s = request.scripture ?? libraryScripture(request.text, person.name);
  const busy = actions.finding.has(request.id);
  const err = actions.findErrors[request.id];

  return (
    <>
      {s.verses.map((v) => (
        <div className="verse" key={v.ref}>
          {v.text}
          <cite>{v.ref} ESV</cite>
        </div>
      ))}
      {s.quote && (
        <div className="quote">
          “{s.quote.text}”
          <cite>
            {s.quote.author}
            {s.quote.source ? `, ${s.quote.source}` : ""}
          </cite>
        </div>
      )}
      {s.prayer && (
        <p className="prayer">
          <b>Pray:</b> {s.prayer}
        </p>
      )}
      <div className="row small">
        <span>{s.from === "claude" ? "Found by Claude." : "From the built-in library."}</span>
        <a href={gospelCoalitionSearch(s.theme)} target="_blank" rel="noopener noreferrer">
          More from The Gospel Coalition
        </a>
        {claude && (
          <button className="btn link" disabled={busy} onClick={() => actions.findScripture(request.id)}>
            {busy ? "Searching scripture…" : s.from === "claude" ? "Find different passages" : "Find scripture for this request"}
          </button>
        )}
      </div>
      {err && <div className="status bad">{err}</div>}
    </>
  );
}
