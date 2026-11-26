import { useState } from "react";
import { GraduationCap, ShieldCheck, AlertCircle, CheckCircle2, ArrowLeft } from "lucide-react";
import * as api from "../api";

export default function AuthForm({ onAuthed, portalMode, onBack }) {
  const isStudent = portalMode === "student";
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      if (mode === "signup") {
        await api.signup(email, password);
        setMode("login");
        setNotice("Account created — please log in below.");
        return;
      }
      const data = await api.login(email, password);
      onAuthed({ token: data.access_token, role: data.role, email });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const accentColor = isStudent ? "var(--accent-1)" : "#6366f1";
  const gradientStyle = isStudent
    ? "var(--gradient-accent)"
    : "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)";

  return (
    <div
      className="auth-screen"
      style={{
        background: isStudent
          ? `radial-gradient(circle at 15% 15%, rgba(147,51,234,0.1), transparent 42%),
             radial-gradient(circle at 85% 85%, rgba(217,70,239,0.09), transparent 42%),
             var(--color-bg)`
          : `radial-gradient(circle at 15% 15%, rgba(99,102,241,0.1), transparent 42%),
             radial-gradient(circle at 85% 85%, rgba(139,92,246,0.09), transparent 42%),
             var(--color-bg)`,
      }}
    >
      <div className="auth-card" style={{ maxWidth: 420 }}>
        {/* Back button */}
        <button
          type="button"
          onClick={onBack}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            background: "none",
            border: "none",
            color: "var(--color-muted-foreground)",
            fontSize: 13,
            padding: 0,
            marginBottom: 20,
            cursor: "pointer",
          }}
        >
          <ArrowLeft size={14} /> Back to portal selection
        </button>

        <div className="auth-header">
          <div
            className="brand-icon"
            style={{ background: gradientStyle, boxShadow: `0 8px 24px ${isStudent ? "rgba(147,51,234,0.3)" : "rgba(99,102,241,0.3)"}` }}
          >
            {isStudent ? <GraduationCap size={26} /> : <ShieldCheck size={26} />}
          </div>
          <h2>{isStudent ? "Student Portal" : "Faculty / Admin Portal"}</h2>
          <p>
            {isStudent
              ? "Sign in to access your university AI assistant"
              : "Sign in to manage documents and users"}
          </p>
        </div>

        {/* Portal badge */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            padding: "7px 14px",
            borderRadius: 999,
            background: isStudent ? "var(--color-accent-soft)" : "rgba(99,102,241,0.1)",
            color: accentColor,
            fontSize: 12.5,
            fontWeight: 600,
            marginBottom: 20,
            border: `1px solid ${isStudent ? "rgba(147,51,234,0.2)" : "rgba(99,102,241,0.2)"}`,
          }}
        >
          {isStudent ? <GraduationCap size={14} /> : <ShieldCheck size={14} />}
          {isStudent ? "Student Sign-In" : "Faculty / Admin Sign-In"}
        </div>

        <form className="auth-form" onSubmit={submit}>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              className="input"
              type="email"
              placeholder={isStudent ? "you@veltech.edu.in" : "admin@veltech.edu.in"}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
              style={{ borderColor: "var(--color-border)" }}
              onFocus={(e) => { e.target.style.borderColor = accentColor; }}
              onBlur={(e) => { e.target.style.borderColor = "var(--color-border)"; }}
            />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              className="input"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              required
              onFocus={(e) => { e.target.style.borderColor = accentColor; }}
              onBlur={(e) => { e.target.style.borderColor = "var(--color-border)"; }}
            />
          </div>

          {mode === "signup" && (
            <small style={{ color: "var(--color-muted-foreground)", display: "block", fontSize: 12 }}>
              New accounts are created with the{" "}
              <strong>{isStudent ? "Student" : "Student"}</strong> role.{" "}
              {!isStudent && "Contact your admin to get Faculty or Admin access."}
            </small>
          )}

          {error && (
            <div className="auth-error" role="alert">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}
          {notice && (
            <div className="auth-notice">
              <CheckCircle2 size={16} />
              <span>{notice}</span>
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary btn-block"
            disabled={submitting}
            style={{ background: gradientStyle, boxShadow: `0 4px 14px ${isStudent ? "rgba(147,51,234,0.25)" : "rgba(99,102,241,0.25)"}` }}
          >
            {submitting ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>

        <div className="auth-switch">
          {mode === "login" ? (
            <>
              Don&apos;t have an account?{" "}
              <button type="button" onClick={() => setMode("signup")} style={{ color: accentColor }}>
                Sign up
              </button>
            </>
          ) : (
            <>
              Already registered?{" "}
              <button type="button" onClick={() => setMode("login")} style={{ color: accentColor }}>
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
