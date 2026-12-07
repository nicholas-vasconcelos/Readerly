"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { supabase } from "@/lib/supabase/client";
import { Book } from "@/components/book/Book";

export const OWNER_KEY = "readerly:owner";

const noop = () => () => {};

function Marble() {
  return (
    <svg aria-hidden="true" width="584" height="776" style={{ position: "absolute", inset: 0 }}>
      <defs>
        <pattern id="marble" width="140" height="120" patternUnits="userSpaceOnUse">
          <rect width="140" height="120" fill="#DCE3D3" />
          <path d="M0 20 C30 0 50 40 80 20 S120 0 140 20" stroke="#6E8B6A" strokeWidth="7" fill="none" />
          <path d="M0 34 C30 14 50 54 80 34 S120 14 140 34" stroke="#F3EEDF" strokeWidth="5" fill="none" />
          <path d="M0 50 C30 30 50 70 80 50 S120 30 140 50" stroke="#3F5E48" strokeWidth="4" fill="none" />
          <path d="M0 80 C30 60 50 100 80 80 S120 60 140 80" stroke="#8FA88A" strokeWidth="8" fill="none" />
          <path d="M0 96 C30 76 50 116 80 96 S120 76 140 96" stroke="#F3EEDF" strokeWidth="4" fill="none" />
          <path d="M0 110 C30 90 50 130 80 110 S120 90 140 110" stroke="#B9A879" strokeWidth="2.5" fill="none" />
          <circle cx="30" cy="64" r="6" fill="none" stroke="#3F5E48" strokeWidth="2" />
          <circle cx="104" cy="66" r="4" fill="none" stroke="#B9A879" strokeWidth="1.5" />
        </pattern>
      </defs>
      <rect width="584" height="776" fill="url(#marble)" />
    </svg>
  );
}

function Corner({ pos }: { pos: React.CSSProperties }) {
  return (
    <svg aria-hidden="true" width="26" height="26" viewBox="0 0 26 26" style={{ position: "absolute", ...pos }}>
      <path d="M2 13 Q13 2 24 13 Q13 24 2 13Z" fill="none" stroke="#2F4A3A" strokeWidth="1.4" />
      <circle cx="13" cy="13" r="2.5" fill="#2F4A3A" />
    </svg>
  );
}

function Bookplate({ name, setName }: { name: string; setName: (n: string) => void }) {
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <Marble />
      <div style={{ position: "absolute", left: 102, top: 150, width: 380, height: 470, background: "#FBF6EA", transform: "rotate(-1deg)", boxShadow: "0 1px 0 rgba(0,0,0,.12)", padding: 16, boxSizing: "border-box", color: "#1F1B16" }}>
        <div style={{ height: "100%", border: "3px double #2F4A3A", boxSizing: "border-box", padding: "28px 30px", display: "flex", flexDirection: "column", alignItems: "center", gap: 14, position: "relative" }}>
          <Corner pos={{ left: 6, top: 6 }} /><Corner pos={{ right: 6, top: 6 }} /><Corner pos={{ left: 6, bottom: 6 }} /><Corner pos={{ right: 6, bottom: 6 }} />
          <p className="serif" style={{ margin: "16px 0 0", fontSize: 54, fontStyle: "italic", lineHeight: 1, color: "#2F4A3A" }}>Ex Libris</p>
          <svg aria-hidden="true" width="150" height="96" viewBox="0 0 150 96">
            <path d="M75 20 C55 8 25 8 8 16 V82 C25 74 55 74 75 86 C95 74 125 74 142 82 V16 C125 8 95 8 75 20 Z" fill="none" stroke="#2F4A3A" strokeWidth="1.6" />
            <path d="M75 20 V86" stroke="#2F4A3A" strokeWidth="1.4" />
            <path d="M20 30 C35 26 52 26 64 32 M20 42 C35 38 52 38 64 44 M20 54 C35 50 52 50 64 56 M86 32 C98 26 115 26 130 30 M86 44 C98 38 115 38 130 42 M86 56 C98 50 115 50 130 54" stroke="#2F4A3A" strokeWidth="1" fill="none" />
            <path d="M84 2 C88 10 88 16 84 24" stroke="#C0583A" strokeWidth="3" fill="none" />
          </svg>
          <p className="serif" style={{ margin: "6px 0 0", fontSize: 19, textAlign: "center" }}>This journal belongs to</p>
          <label htmlFor="owner" className="sr-only">Your name</label>
          <input id="owner" value={name} onChange={(e) => setName(e.target.value)} placeholder="your name" maxLength={40} autoComplete="given-name"
            className="hand" style={{ width: "100%", fontSize: 46, fontWeight: 600, lineHeight: 1.1, color: "#1F1B16", background: "transparent", border: "none", borderBottom: "1.6px solid #1F1B16", outline: "none", padding: "0 6px", textAlign: "center" }} />
          <p className="mono" style={{ margin: "auto 0 0", fontSize: 12, color: "#5C554B" }}>vol. i · {new Date().getFullYear()}</p>
        </div>
      </div>
    </div>
  );
}

/** Why a sign-in link failed, if the address says so. */
function readLinkError(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.hash.slice(1) || window.location.search.slice(1));
  const code = params.get("error_code"), description = params.get("error_description");
  if (!code && !description) return null;
  if (code === "otp_expired" || /expired|invalid/i.test(description ?? "")) {
    return "That link has expired or was already used. Each link works once, so send yourself a fresh one.";
  }
  return description ?? "That link didn't work. Send yourself a fresh one.";
}

export function SignIn() {
  const stored = useSyncExternalStore(noop, () => localStorage.getItem(OWNER_KEY) ?? "", () => "");
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const name = nameDraft ?? stored;
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  // A link that failed comes back with the reason in the address; say it in plain words.
  const [error, setError] = useState<string | null>(readLinkError);
  useEffect(() => {
    if (/error/.test(window.location.hash + window.location.search)) window.history.replaceState(null, "", window.location.pathname);
  }, []);
  const googleOn = process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN === "on";

  const setName = (n: string) => {
    setNameDraft(n);
    localStorage.setItem(OWNER_KEY, n);
  };

  const redirectTo = () => `${window.location.origin}/journal`;

  const sendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) { setError("That email doesn't look quite right."); return; }
    setState("sending");
    setError(null);
    const { error } = await supabase().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: redirectTo(), data: name.trim() ? { full_name: name.trim() } : undefined },
    });
    if (error) { setError(error.message); setState("idle"); } else setState("sent");
  };

  const google = async () => {
    setError(null);
    const { error } = await supabase().auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirectTo() } });
    if (error) setError(error.message);
  };

  const right = (
    <form onSubmit={sendLink} style={{ padding: "96px 96px 64px 104px", height: "100%", boxSizing: "border-box", display: "flex", flexDirection: "column" }}>
      <h1 className="hand" style={{ margin: 0, fontSize: 76, fontWeight: 700, lineHeight: 1 }}>Sign in</h1>
      {state === "sent" ? (
        <div role="status" style={{ marginTop: 24 }}>
          <p className="serif" style={{ fontSize: 20, lineHeight: 1.5 }}>A link is on its way to <strong>{email}</strong>. Open it on any device to open your journal there. You&rsquo;ll stay signed in on that device until you sign out.</p>
          <button type="button" onClick={() => setState("idle")} className="hand ink-link" style={{ fontSize: 22, background: "transparent", border: "none", color: "var(--pencil)", cursor: "pointer", padding: 0 }}>use a different email</button>
        </div>
      ) : (
        <>
          <p className="serif" style={{ margin: "12px 0 0", fontSize: 18, lineHeight: 1.5, color: "var(--pencil)" }}>
            Write your email on the line and we&rsquo;ll send you a link to open your journal. There&rsquo;s no password: you stay signed in, and whenever you&rsquo;re signed out, a new link brings you back.
          </p>
          <div style={{ marginTop: 44, display: "flex", flexDirection: "column", gap: 34 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <label htmlFor="email" className="mono" style={{ fontSize: 13, color: "var(--pencil)" }}>email</label>
              <input id="email" type="email" autoComplete="email" placeholder="your email" value={email} onChange={(e) => setEmail(e.target.value)} className="line-input serif" style={{ fontSize: 22, padding: "8px 2px" }} />
            </div>
            {googleOn && (
              <>
                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  <div style={{ flex: 1, borderTop: "1.4px dashed var(--pencil-soft)" }} />
                  <span className="hand" style={{ fontSize: 22, color: "var(--pencil)" }}>or</span>
                  <div style={{ flex: 1, borderTop: "1.4px dashed var(--pencil-soft)" }} />
                </div>
                <button type="button" onClick={() => void google()} className="label-btn" style={{ alignSelf: "flex-start", minHeight: 52, padding: "6px 22px", display: "flex", alignItems: "center", gap: 12, fontSize: 26, transform: "rotate(-1.2deg)" }}>
                  <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24"><path d="M19 7.5 A8.5 8.5 0 1 0 20.5 13 H12.5" fill="none" stroke="#3A5A8C" strokeWidth="2.4" strokeLinecap="round" /></svg>
                  Continue with Google
                </button>
              </>
            )}
          </div>
        </>
      )}
      {error && <p role="alert" className="hand" style={{ color: "var(--stamp)", fontSize: 21, marginTop: 16 }}>{error}</p>}
      <div style={{ marginTop: "auto", display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
        <p className="hand" style={{ margin: 0, fontSize: 22, color: "var(--pencil)", maxWidth: 220, lineHeight: 1.15 }}>We&rsquo;ll never post without asking.</p>
        {state !== "sent" && (
          <button type="submit" className="wax hand" disabled={state === "sending"} aria-label="Send my sign-in link"
            style={{ width: 118, height: 118, fontSize: 34, fontWeight: 700, transform: "rotate(-8deg)" }}>
            {state === "sending" ? "…" : "Open"}
          </button>
        )}
      </div>
    </form>
  );

  return (
    <Book active={-1} spreadKey="signin" showTabs={false} showPen={false} ribbon={false}
      leftClassName="" leftStyle={{ background: "#DCE3D3", boxShadow: "inset -22px 0 24px -16px rgba(30,40,30,.45)" }}
      left={<Bookplate name={name} setName={setName} />} right={right} />
  );
}
