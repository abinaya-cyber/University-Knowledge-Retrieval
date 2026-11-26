import {
  GraduationCap,
  CalendarClock,
  Megaphone,
  FileText,
  BookOpen,
  MessageSquare,
  Scale,
  BadgeInfo,
  ArrowRight,
  Sparkles,
} from "lucide-react";

const QUICK_LINKS = [
  {
    title: "Exam Timetable",
    desc: "Check upcoming semester & supplementary exam dates.",
    icon: CalendarClock,
    color: "#9333EA",
    query: "What is the latest semester and supplementary examination timetable?",
  },
  {
    title: "Arrear Fee Deadlines",
    desc: "Last date for arrear exam fee payment without penalty.",
    icon: BadgeInfo,
    color: "#D946EF",
    query: "What is the last date for arrear exam fee payment?",
  },
  {
    title: "Re-evaluation Process",
    desc: "How to apply for re-evaluation or answer script photocopy.",
    icon: Scale,
    color: "#7C3AED",
    query: "How do I apply for re-evaluation or photocopy of answer scripts?",
  },
  {
    title: "Certificates & Attestation",
    desc: "Apply for duplicate certificates, e-Sanad, and attestation.",
    icon: FileText,
    color: "#A21CAF",
    query: "How can I apply for a duplicate certificate or attestation?",
  },
  {
    title: "University Circulars",
    desc: "Latest official notices, fee updates, and announcements.",
    icon: Megaphone,
    color: "#6D28D9",
    query: "Summarize the latest university circulars and fee notifications.",
  },
  {
    title: "Curriculum & Syllabus",
    desc: "Browse your department's courses, credits, and electives.",
    icon: BookOpen,
    color: "#BE185D",
    query: "What are the available courses and curriculum details for B.Tech CSE / IT?",
  },
];

const EXAM_TIPS = [
  "Apply for re-evaluation within the stipulated date to avoid rejection.",
  "Pay arrear exam fees before the deadline to avoid a late fee penalty.",
  "Check the university portal regularly for updated timetables.",
  "Keep a copy of your Hall Ticket and fee receipt during exams.",
  "Contact your department office for attendance shortage queries.",
  "Ensure your registered email is active for official notifications.",
];

export default function StudentPortalView({
  auth,
  conversations = [],
  onSend,
  onNavigate,
}) {
  const firstName = (auth?.email?.split("@")[0] || "Student")
    .replace(/[._]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="page-scroll">
      <div className="dashboard-container" style={{ gap: 24 }}>

        {/* Welcome Banner */}
        <div
          style={{
            borderRadius: 18,
            background: "var(--gradient-accent)",
            padding: "28px 28px 24px",
            color: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            boxShadow: "var(--shadow-glow)",
            position: "relative",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "absolute",
              top: -30,
              right: -30,
              width: 180,
              height: 180,
              borderRadius: "50%",
              background: "rgba(255,255,255,0.08)",
            }}
          />
          <div
            style={{
              position: "absolute",
              bottom: -50,
              right: 60,
              width: 140,
              height: 140,
              borderRadius: "50%",
              background: "rgba(255,255,255,0.05)",
            }}
          />
          <div>
            <div style={{ fontSize: 13, opacity: 0.85, marginBottom: 4 }}>
              {greeting} 👋
            </div>
            <h1
              style={{
                fontSize: 26,
                fontWeight: 800,
                margin: 0,
                letterSpacing: "-0.02em",
              }}
            >
              {firstName}
            </h1>
            <p style={{ fontSize: 13.5, opacity: 0.9, marginTop: 6, marginBottom: 0 }}>
              Your personalised university knowledge portal.
              <br />
              Ask anything — exam dates, circulars, fees, and more.
            </p>
          </div>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 20,
              background: "rgba(255,255,255,0.18)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <GraduationCap size={34} color="#fff" />
          </div>
        </div>

        {/* My Activity Stats */}
        <div>
          <div className="section-header">
            <h2 className="section-title">My Activity</h2>
          </div>
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon">
                <MessageSquare size={20} />
              </div>
              <div>
                <div className="stat-value">{conversations.length}</div>
                <div className="stat-label">My Conversations</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">
                <Sparkles size={20} />
              </div>
              <div>
                <div className="stat-value">AI</div>
                <div className="stat-label">Powered Retrieval</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">
                <FileText size={20} />
              </div>
              <div>
                <div className="stat-value">53+</div>
                <div className="stat-label">Indexed Documents</div>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Access for Students */}
        <div>
          <div className="section-header">
            <h2 className="section-title">Quick Access</h2>
          </div>
          <div className="quick-grid">
            {QUICK_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.title}
                  type="button"
                  className="quick-card"
                  onClick={() => {
                    onSend(item.query);
                    onNavigate("chat");
                  }}
                >
                  <div
                    className="quick-card-icon"
                    style={{
                      background: `${item.color}18`,
                      color: item.color,
                    }}
                  >
                    <Icon size={20} />
                  </div>
                  <div>
                    <div className="quick-card-title">{item.title}</div>
                    <div className="quick-card-desc">{item.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Recent Chats */}
        {conversations.length > 0 && (
          <div>
            <div className="section-header">
              <h2 className="section-title">Recent Chats</h2>
              <button
                type="button"
                className="doc-action-btn"
                onClick={() => onNavigate("history")}
              >
                <span>View all</span>
                <ArrowRight size={13} />
              </button>
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              {conversations.slice(0, 5).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="recent-doc-mini"
                  onClick={() => onNavigate("history")}
                  style={{ textAlign: "left" }}
                >
                  <div
                    className="doc-file-icon"
                    style={{ width: 34, height: 34, borderRadius: 10 }}
                  >
                    <MessageSquare size={15} />
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        fontSize: 13.5,
                        fontWeight: 600,
                        color: "var(--color-foreground)",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {c.title}
                    </div>
                    <div
                      style={{
                        fontSize: 11.5,
                        color: "var(--color-muted-foreground)",
                        marginTop: 2,
                      }}
                    >
                      {c.updated_at
                        ? new Date(c.updated_at).toLocaleString()
                        : "Recent"}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Student Tips */}
        <div>
          <div className="section-header">
            <h2 className="section-title">Student Tips</h2>
          </div>
          <div
            style={{
              background: "var(--color-surface)",
              border: "1px solid var(--color-border)",
              borderRadius: 16,
              overflow: "hidden",
            }}
          >
            {EXAM_TIPS.map((tip, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 12,
                  padding: "12px 18px",
                  borderBottom:
                    i < EXAM_TIPS.length - 1
                      ? "1px solid var(--color-border)"
                      : "none",
                }}
              >
                <span
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: "50%",
                    background: "var(--color-accent-soft)",
                    color: "var(--accent-1)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 11,
                    fontWeight: 700,
                    flexShrink: 0,
                    marginTop: 1,
                  }}
                >
                  {i + 1}
                </span>
                <span
                  style={{
                    fontSize: 13.5,
                    color: "var(--color-foreground)",
                    lineHeight: 1.5,
                  }}
                >
                  {tip}
                </span>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
