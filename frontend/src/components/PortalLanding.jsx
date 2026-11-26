import { GraduationCap, ShieldCheck, Sparkles } from "lucide-react";

export default function PortalLanding({ onChoose }) {
  return (
    <div className="auth-screen" style={{ flexDirection: "column", gap: 32 }}>
      {/* Branding */}
      <div style={{ textAlign: "center" }}>
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: 20,
            background: "var(--gradient-accent)",
            color: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 16px",
            boxShadow: "var(--shadow-glow)",
          }}
        >
          <Sparkles size={28} />
        </div>
        <h1
          style={{
            fontSize: 26,
            fontWeight: 800,
            margin: "0 0 8px",
            letterSpacing: "-0.02em",
          }}
        >
          Vel Tech <span className="text-gradient">AI Portal</span>
        </h1>
        <p style={{ fontSize: 14, color: "var(--color-muted-foreground)", margin: 0 }}>
          University Knowledge Management &amp; Intelligent Document Retrieval System
        </p>
      </div>

      {/* Portal Cards */}
      <div
        style={{
          display: "flex",
          gap: 20,
          flexWrap: "wrap",
          justifyContent: "center",
          width: "100%",
          maxWidth: 680,
        }}
      >
        {/* Student Portal */}
        <button
          type="button"
          onClick={() => onChoose("student")}
          style={{
            flex: "1 1 280px",
            maxWidth: 300,
            background: "var(--color-surface)",
            border: "1.5px solid var(--color-border)",
            borderRadius: 20,
            padding: "28px 24px 24px",
            textAlign: "left",
            cursor: "pointer",
            transition: "transform 160ms ease, border-color 160ms ease, box-shadow 160ms ease",
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = "translateY(-4px)";
            e.currentTarget.style.borderColor = "var(--accent-1)";
            e.currentTarget.style.boxShadow = "var(--shadow-glow)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = "translateY(0)";
            e.currentTarget.style.borderColor = "var(--color-border)";
            e.currentTarget.style.boxShadow = "none";
          }}
        >
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 16,
              background: "var(--gradient-accent)",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "var(--shadow-glow)",
            }}
          >
            <GraduationCap size={26} />
          </div>
          <div>
            <div
              style={{
                fontSize: 18,
                fontWeight: 800,
                color: "var(--color-foreground)",
                marginBottom: 6,
              }}
            >
              Student Portal
            </div>
            <p
              style={{
                fontSize: 13,
                color: "var(--color-muted-foreground)",
                lineHeight: 1.55,
                margin: 0,
              }}
            >
              Access exam timetables, circulars, re-evaluation procedures, syllabus, and your personalised AI knowledge assistant.
            </p>
          </div>
          <div
            style={{
              marginTop: "auto",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 13,
              fontWeight: 600,
              color: "var(--accent-1)",
            }}
          >
            Student Login →
          </div>
        </button>

        {/* Faculty / Admin Portal */}
        <button
          type="button"
          onClick={() => onChoose("admin")}
          style={{
            flex: "1 1 280px",
            maxWidth: 300,
            background: "var(--color-surface)",
            border: "1.5px solid var(--color-border)",
            borderRadius: 20,
            padding: "28px 24px 24px",
            textAlign: "left",
            cursor: "pointer",
            transition: "transform 160ms ease, border-color 160ms ease, box-shadow 160ms ease",
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = "translateY(-4px)";
            e.currentTarget.style.borderColor = "#6366f1";
            e.currentTarget.style.boxShadow = "0 8px 28px rgba(99,102,241,0.22)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = "translateY(0)";
            e.currentTarget.style.borderColor = "var(--color-border)";
            e.currentTarget.style.boxShadow = "none";
          }}
        >
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 16,
              background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 8px 24px rgba(99,102,241,0.3)",
            }}
          >
            <ShieldCheck size={26} />
          </div>
          <div>
            <div
              style={{
                fontSize: 18,
                fontWeight: 800,
                color: "var(--color-foreground)",
                marginBottom: 6,
              }}
            >
              Faculty / Admin Portal
            </div>
            <p
              style={{
                fontSize: 13,
                color: "var(--color-muted-foreground)",
                lineHeight: 1.55,
                margin: 0,
              }}
            >
              Upload & manage documents, view analytics, manage user roles, and configure the knowledge base.
            </p>
          </div>
          <div
            style={{
              marginTop: "auto",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 13,
              fontWeight: 600,
              color: "#6366f1",
            }}
          >
            Faculty / Admin Login →
          </div>
        </button>
      </div>

      <p style={{ fontSize: 12, color: "var(--color-muted-foreground)" }}>
        Vel Tech University · AI Knowledge System · 2026
      </p>
    </div>
  );
}
