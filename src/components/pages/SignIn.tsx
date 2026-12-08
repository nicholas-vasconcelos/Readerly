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

/** Why an emailed link failed, if the address says so. */
function readLinkError(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.hash.slice(1) || window.location.search.slice(1));
  const code = params.get("error_code"), description = params.get("error_description");
  if (!code && !description) return null;
  if (code === "otp_expired" || /expired|invalid/i.test(description ?? "")) {
    return "That email link has expired or was already used. Ask for a new one.";
  }
  return description ?? "That email link didn't work. Ask for a new one.";
}

/** Supabase's messages, in the journal's voice. */
function plain(message: string): string {
  if (/invalid login credentials/i.test(message)) return "That email and password don't match.";
  if (/email not confirmed/i.test(message)) return "Confirm your email first: open the link we sent you, then sign in.";
  if (/already registered|already been registered/i.test(message)) return "There's already a journal for that email. Sign in instead.";
  if (/password should be at least|weak password/i.test(message)) return "Pick a longer password: at least 8 characters.";
  if (/rate limit|too many/i.test(message)) return "Too many tries for now. Wait a minute and try again.";
  return message;
}

type Mode = "signin" | "signup" | "forgot" | "reset";

/**
 * Email and password sign-in, with "make an account" and "forgot password".
 * With mode "reset" (after a password-reset link) it asks for the new password.
 */
export function SignIn({ mode: startMode = "signin", onReset }: { mode?: Mode; onReset?: () => void }) {
  const stored = useSyncExternalStore(noop, () => localStorage.getItem(OWNER_KEY) ?? "", () => "");
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const name = nameDraft ?? stored;
  const [mode, setMode] = useState<Mode>(startMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(readLinkError);
  useEffect(() => {
    if (/error/.test(window.location.hash + window.location.search)) window.history.replaceState(null, "", window.location.pathname);
  }, []);
  const googleOn = process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN === "on";

  const setName = (n: string) => {
    setNameDraft(n);
    localStorage.setItem(OWNER_KEY, n);
  };
  const go = (m: Mode) => { setMode(m); setError(null); setNotice(null); setPassword(""); };
  // Switch mode but keep the notice that explains why.
  const go2 = (m: Mode) => { setMode(m); setPassword(""); };
  const back = `${typeof window === "undefined" ? "" : window.location.origin}/journal`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null); setNotice(null);
    if (mode !== "reset" && !/^\S+@\S+\.\S+$/.test(email)) { setError("That email doesn't look quite right."); return; }
    if ((mode === "signup" || mode === "reset") && password.length < 8) { setError("Pick a longer password: at least 8 characters."); return; }
    if (mode === "signin" && !password) { setError("Write your password on the line."); return; }
    setBusy(true);
    const auth = supabase().auth;
    try {
      if (mode === "signin") {
        const { error } = await auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === "signup") {
        const { data, error } = await auth.signUp({
          email, password,
          options: { emailRedirectTo: back, data: name.trim() ? { full_name: name.trim() } : undefined },
        });
        if (error) throw error;
        // Supabase answers a repeat sign-up with a user that has no identities.
        if (data.user && !data.user.identities?.length) throw new Error("already registered");
        if (!data.session) { setNotice(`Nearly there. We sent a link to ${email}: open it once to confirm your email, then sign in with your password.`); go2("signin"); }
      } else if (mode === "forgot") {
        const { error } = await auth.resetPasswordForEmail(email, { redirectTo: back });
        if (error) throw error;
        setNotice(`If there's a journal for ${email}, a link to choose a new password is on its way.`);
      } else {
        const { error } = await auth.updateUser({ password });
        if (error) throw error;
        onReset?.();
      }
    } catch (err) {
      setError(plain((err as Error).message));
    } finally {
      setBusy(false);
    }
  };
  const google = async () => {
    setError(null);
    const { error } = await supabase().auth.signInWithOAuth({ provider: "google", options: { redirectTo: back } });
    if (error) setError(plain(error.message));
  };

  const title = { signin: "Sign in", signup: "Begin a journal", forgot: "Forgot it?", reset: "New password" }[mode];
  const intro = {
    signin: "Your email and password open your journal. You stay signed in on this device until you sign out.",
    signup: "Write your email and choose a password (at least 8 characters). Your name goes on the bookplate.",
    forgot: "Write your email and we'll send a link to choose a new password.",
    reset: "Choose a new password for your journal (at least 8 characters).",
  }[mode];
  const link = { fontSize: 22, background: "transparent", border: "none", color: "var(--pencil)", cursor: "pointer", padding: 0, textAlign: "left" } as const;

  const right = (
    <form onSubmit={submit} noValidate style={{ padding: "84px 96px 56px 104px", height: "100%", boxSizing: "border-box", display: "flex", flexDirection: "column" }}>
      <h1 className="hand" style={{ margin: 0, fontSize: mode === "signup" ? 56 : 76, fontWeight: 700, lineHeight: 1 }}>{title}</h1>
      <p className="serif" style={{ margin: "12px 0 0", fontSize: 18, lineHeight: 1.5, color: "var(--pencil)" }}>{intro}</p>
      <div style={{ marginTop: 30, display: "flex", flexDirection: "column", gap: 24 }}>
        {mode !== "reset" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <label htmlFor="email" className="mono" style={{ fontSize: 13, color: "var(--pencil)" }}>email</label>
            <input id="email" type="email" autoComplete="email" placeholder="your email" value={email} onChange={(e) => setEmail(e.target.value)} className="line-input serif" style={{ fontSize: 22, padding: "8px 2px" }} />
          </div>
        )}
        {mode !== "forgot" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <label htmlFor="password" className="mono" style={{ fontSize: 13, color: "var(--pencil)" }}>{mode === "reset" ? "new password" : "password"}</label>
            <input id="password" type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} placeholder={mode === "signin" ? "your password" : "at least 8 characters"}
              value={password} onChange={(e) => setPassword(e.target.value)} className="line-input serif" style={{ fontSize: 22, padding: "8px 2px" }} />
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-start" }}>
          {mode === "signin" && <>
            <button type="button" className="hand ink-link" style={link} onClick={() => go("forgot")}>forgot your password?</button>
            <button type="button" className="hand ink-link" style={link} onClick={() => go("signup")}>new here? begin a journal</button>
          </>}
          {(mode === "signup" || mode === "forgot") && (
            <button type="button" className="hand ink-link" style={link} onClick={() => go("signin")}>back to sign in</button>
          )}
        </div>
        {googleOn && mode !== "reset" && (
          <button type="button" onClick={() => void google()} className="label-btn" style={{ alignSelf: "flex-start", minHeight: 48, padding: "6px 20px", display: "flex", alignItems: "center", gap: 12, fontSize: 24, transform: "rotate(-1.2deg)" }}>
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24"><path d="M19 7.5 A8.5 8.5 0 1 0 20.5 13 H12.5" fill="none" stroke="#3A5A8C" strokeWidth="2.4" strokeLinecap="round" /></svg>
            Continue with Google
          </button>
        )}
      </div>
      {notice && <p role="status" className="hand" style={{ fontSize: 21, marginTop: 14, lineHeight: 1.15 }}>{notice}</p>}
      {error && <p role="alert" className="hand" style={{ color: "var(--stamp)", fontSize: 21, marginTop: 14, lineHeight: 1.15 }}>{error}</p>}
      <div style={{ marginTop: "auto", display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
        <p className="hand" style={{ margin: 0, fontSize: 22, color: "var(--pencil)", maxWidth: 220, lineHeight: 1.15 }}>We&rsquo;ll never post without asking.</p>
        <button type="submit" className="wax hand" disabled={busy}
          aria-label={{ signin: "Sign in", signup: "Create my journal", forgot: "Send the reset link", reset: "Save my new password" }[mode]}
          style={{ width: 118, height: 118, fontSize: mode === "signin" ? 34 : 28, fontWeight: 700, transform: "rotate(-8deg)" }}>
          {busy ? "…" : { signin: "Open", signup: "Begin", forgot: "Send", reset: "Save" }[mode]}
        </button>
      </div>
    </form>
  );

  return (
    <Book active={-1} spreadKey="signin" showTabs={false} showPen={false} ribbon={false}
      leftClassName="" leftStyle={{ background: "#DCE3D3", boxShadow: "inset -22px 0 24px -16px rgba(30,40,30,.45)" }}
      left={<Bookplate name={name} setName={setName} />} right={right} />
  );
}
