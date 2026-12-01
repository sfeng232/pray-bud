"use client";

import { useEffect, useState } from "react";
import { api, type ClientState } from "@/lib/client";
import { lightestDay } from "@/lib/dates";
import type { Settings } from "@/lib/types";
import type { Actions } from "./App";

type PushState = "checking" | "unsupported" | "install-first" | "denied" | "off" | "on";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function isIos() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent);
}
function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
}

function PushCard({ vapidKey, serverReady }: { vapidKey: string; serverReady: boolean }) {
  const [state, setState] = useState<PushState>("checking");
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        setState(isIos() && !isStandalone() ? "install-first" : "unsupported");
        return;
      }
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.ready;
      setState((await reg.pushManager.getSubscription()) ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, []);

  async function enable() {
    setBusy(true);
    setMsg(null);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setState(perm === "denied" ? "denied" : "off");
        setMsg({ text: "Notifications weren't allowed.", bad: true });
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(vapidKey) }));
      await api("/api/push/subscribe", "POST", sub.toJSON());
      setState("on");
      setMsg({ text: "This device will get your daily reminder." });
    } catch (e) {
      setMsg({ text: (e as Error).message || "Couldn't turn on notifications.", bad: true });
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setMsg(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await api("/api/push/subscribe", "DELETE", { endpoint: sub.endpoint });
        await sub.unsubscribe();
      }
      setState("off");
    } catch (e) {
      setMsg({ text: (e as Error).message, bad: true });
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ sent: number; devices: number }>("/api/push/test", "POST");
      setMsg({ text: `Sent to ${r.sent} of ${r.devices} ${r.devices === 1 ? "device" : "devices"}. It should arrive in a few seconds.` });
    } catch (e) {
      setMsg({ text: (e as Error).message, bad: true });
    } finally {
      setBusy(false);
    }
  }

  if (!serverReady || !vapidKey) {
    return <p className="small">Notifications aren&apos;t set up on the server yet. Add the VAPID keys (see the README) to turn them on.</p>;
  }

  return (
    <>
      {state === "checking" && <p className="small">Checking this device…</p>}
      {state === "install-first" && (
        <div className="banner">
          On iPhone, notifications only work once PrayBud is on your home screen. Tap the Share button in Safari, choose{" "}
          <b>Add to Home Screen</b>, open PrayBud from there, then come back to this page.
        </div>
      )}
      {state === "unsupported" && <p className="small">This browser can&apos;t receive notifications. Use the calendar option below instead.</p>}
      {state === "denied" && (
        <p className="small">Notifications are blocked for PrayBud. Allow them in your browser or phone settings, then reload.</p>
      )}
      {state === "off" && (
        <button className="btn pri" onClick={enable} disabled={busy}>
          Turn on notifications on this device
        </button>
      )}
      {state === "on" && (
        <div className="row">
          <span className="answered">On for this device</span>
          <button className="btn" onClick={test} disabled={busy}>
            Send a test
          </button>
          <button className="btn link danger" onClick={disable} disabled={busy}>
            Turn off
          </button>
        </div>
      )}
      {msg && <div className={`status ${msg.bad ? "bad" : "good"}`}>{msg.text}</div>}
    </>
  );
}

export function RemindersView({ data, actions, vapidKey }: { data: ClientState; actions: Actions; vapidKey: string }) {
  const s = data.settings;
  const [deviceTz, setDeviceTz] = useState("");
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmRebalance, setConfirmRebalance] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only values
    setDeviceTz(Intl.DateTimeFormat().resolvedOptions().timeZone);
    setOrigin(window.location.origin);
  }, []);

  const save = (patch: Partial<Settings> & { resetCalendarLink?: boolean }) =>
    actions.run(() => api("/api/settings", "PATCH", patch));

  const feed = origin ? `${origin}/api/calendar/${s.calendarToken}.ics` : "";
  const webcal = feed.replace(/^https?:/, "webcal:");
  const google = "https://calendar.google.com/calendar/render?cid=" + encodeURIComponent(webcal);

  async function copy() {
    try {
      await navigator.clipboard.writeText(feed);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function rebalance() {
    await actions.run(async () => {
      const lists: number[][] = data.people.map(() => []);
      for (const [i, p] of data.people.entries()) {
        const d = lightestDay(lists);
        lists[i] = [d];
        if (p.days.length !== 1 || p.days[0] !== d) await api(`/api/people/${p.id}`, "PATCH", { days: [d] });
      }
    });
  }

  return (
    <section>
      <h2>Reminders</h2>
      <p className="lede">Get a notification at your prayer time, put your prayer list in your calendar, or both.</p>
      <div className="grid">
        <div className="card">
          <h3 className="name">Daily notification</h3>
          <p className="small">One notification a day at your prayer time, naming who&apos;s on today&apos;s list.</p>
          <div className="row">
            <div style={{ flex: "1 1 140px" }}>
              <label htmlFor="r-time">Prayer time</label>
              <input
                id="r-time"
                type="time"
                defaultValue={s.remindTime}
                key={s.remindTime}
                onBlur={(e) => e.target.value && e.target.value !== s.remindTime && save({ remindTime: e.target.value })}
              />
            </div>
            <div style={{ flex: "2 1 200px" }}>
              <label>Timezone</label>
              <div className="row" style={{ minHeight: 44 }}>
                <span>{s.timezone.replace(/_/g, " ")}</span>
                {deviceTz && deviceTz !== s.timezone && (
                  <button className="btn link" onClick={() => save({ timezone: deviceTz })}>
                    Use {deviceTz.replace(/_/g, " ")}
                  </button>
                )}
              </div>
            </div>
          </div>
          <div style={{ marginTop: 14 }}>
            <PushCard vapidKey={vapidKey} serverReady={data.features.push} />
          </div>
        </div>

        <div className="card">
          <h3 className="name">Calendar</h3>
          <p className="small">
            Subscribe once and each person appears as a repeating event on their days, with an alert, their requests and a
            verse. Changes in PrayBud reach your calendar automatically (Google can take up to a day to refresh).
          </p>
          <div className="row" style={{ marginTop: 10 }}>
            <a className="btn pri" href={google} target="_blank" rel="noopener noreferrer">
              Add to Google Calendar
            </a>
            <a className="btn" href={webcal}>
              Apple / Outlook calendar
            </a>
          </div>
          <label>Or paste this address into any calendar app</label>
          <div className="mono">{feed || "…"}</div>
          <div className="row" style={{ marginTop: 6 }}>
            <button className="btn link" onClick={copy}>
              {copied ? "Copied" : "Copy address"}
            </button>
            {confirmReset ? (
              <>
                <button className="btn link danger" onClick={() => save({ resetCalendarLink: true }).then(() => setConfirmReset(false))}>
                  Yes, make a new address
                </button>
                <button className="btn link" onClick={() => setConfirmReset(false)}>
                  Cancel
                </button>
              </>
            ) : (
              <button className="btn link" onClick={() => setConfirmReset(true)}>
                Make a new address
              </button>
            )}
          </div>
          {confirmReset && (
            <p className="small">The old address stops working, so any calendar using it stops updating. Anyone with the address can see your list.</p>
          )}
          <label htmlFor="r-mins">Event length</label>
          <select id="r-mins" value={s.minutes} onChange={(e) => save({ minutes: Number(e.target.value) })}>
            {[5, 10, 15, 20, 30].map((m) => (
              <option key={m} value={m}>
                {m} minutes
              </option>
            ))}
          </select>
        </div>

        <div className="card">
          <h3 className="name">Balance your week</h3>
          <p className="small">
            Puts every person on exactly one day, spread as evenly as possible. Use it when your list has grown lopsided. You can
            still add extra days for anyone afterwards.
          </p>
          {confirmRebalance ? (
            <div className="row">
              <button className="btn pri" onClick={() => rebalance().then(() => setConfirmRebalance(false))}>
                Yes, replace everyone&apos;s days
              </button>
              <button className="btn" onClick={() => setConfirmRebalance(false)}>
                Cancel
              </button>
            </div>
          ) : (
            <button className="btn" onClick={() => setConfirmRebalance(true)} disabled={!data.people.length}>
              Rebalance the whole week
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
