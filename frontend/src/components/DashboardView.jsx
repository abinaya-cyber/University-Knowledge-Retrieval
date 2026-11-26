import { useState, useRef, useEffect } from "react";
import {
  Sparkles,
  Send,
  Paperclip,
  CalendarClock,
  Megaphone,
  Scale,
  BookOpen,
  FileText,
  FolderKanban,
  Clock,
  ArrowUpRight,
  ThumbsUp,
  ThumbsDown,
  MessageSquare,
  Users,
} from "lucide-react";

const QUICK_ACCESS = [
  {
    title: "Exam Timetables",
    desc: "Semester schedules, arrear dates, and session timings.",
    icon: CalendarClock,
    query: "What are the latest semester and supplementary examination timetable dates?",
  },
  {
    title: "University Circulars",
    desc: "Official notices, fee deadlines, and campus announcements.",
    icon: Megaphone,
    query: "Summarize the latest university circulars and fee notifications.",
  },
  {
    title: "Academic Regulations",
    desc: "Re-evaluation rules, attendance, and examination procedures.",
    icon: Scale,
    query: "What are the examination portal procedures and re-evaluation rules?",
  },
  {
    title: "Curriculum & Syllabus",
    desc: "Department courses, credits, and program structures.",
    icon: BookOpen,
    query: "What courses and curriculum details are available for B.Tech / IT / CSE?",
  },
];

const SUGGESTED_QUESTIONS = [
  "When is the last date for arrear exam fee payment?",
  "How do I apply for re-evaluation or photocopy of answer scripts?",
  "What are the examination portal procedures?",
  "How can I apply for a duplicate certificate or attestation?",
];

export default function DashboardView({
  categories,
  category,
  onCategoryChange,
  onSend,
  loading,
  documents = [],
  docsLoading,
  canUpload,
  onOpenUpload,
  onOpenDocuments,
  analytics,
}) {
  const [input, setInput] = useState("");
  const textareaRef = useRef(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  function submit(e) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    onSend(trimmed);
    setInput("");
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit(e);
    }
  }

  // Real statistics from backend documents & categories
  const totalDocs = documents.length;
  const activeCategoriesCount = new Set(documents.map((d) => d.category).filter(Boolean)).size || categories.length;
  const sortedRecent = [...documents]
    .sort((a, b) => new Date(b.uploaded_at || 0) - new Date(a.uploaded_at || 0))
    .slice(0, 3);
  const recent7DaysCount = documents.filter((d) => {
    if (!d.uploaded_at) return false;
    const diff = Date.now() - new Date(d.uploaded_at).getTime();
    return diff <= 7 * 24 * 60 * 60 * 1000;
  }).length;

  return (
    <div className="page-scroll">
      <div className="dashboard-container">
        {/* Hero Section */}
        <section className="hero-section">
          <div className="hero-badge-icon" aria-hidden="true">
            <Sparkles size={28} strokeWidth={2} />
          </div>
          <h1 className="hero-title">
            Your University <span className="text-gradient">Knowledge Hub</span>
          </h1>
          <p className="hero-subtitle">
            Find answers. Explore documents. Stay informed.
          </p>
        </section>

        {/* Main AI Chat Input */}
        <section>
          <form className="composer-card" onSubmit={submit}>
            <textarea
              ref={textareaRef}
              className="composer-input"
              placeholder="Ask anything about your university..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={loading}
              rows={2}
            />
            <div className="composer-toolbar">
              <div className="composer-left-tools">
                {canUpload && (
                  <button
                    type="button"
                    className="composer-attach-btn"
                    onClick={onOpenUpload}
                    title="Upload & index a document"
                  >
                    <Paperclip size={14} />
                    <span>Attach / Upload</span>
                  </button>
                )}
                <select
                  className="composer-category"
                  value={category}
                  onChange={(e) => onCategoryChange(e.target.value)}
                  aria-label="Filter by category"
                >
                  <option value="">All categories</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="composer-send-btn"
                disabled={loading || !input.trim()}
                aria-label="Send question"
              >
                <Send size={16} />
              </button>
            </div>
          </form>

          <div className="suggested-pills" style={{ marginTop: 14 }}>
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                className="suggested-pill"
                onClick={() => onSend(q)}
              >
                <span>{q}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Quick Access Cards */}
        <section>
          <div className="section-header">
            <h2 className="section-title">Quick Access</h2>
          </div>
          <div className="quick-grid">
            {QUICK_ACCESS.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.title}
                  type="button"
                  className="quick-card"
                  onClick={() => onSend(card.query)}
                >
                  <div className="quick-card-icon">
                    <Icon size={20} />
                  </div>
                  <div>
                    <div className="quick-card-title">{card.title}</div>
                    <div className="quick-card-desc">{card.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Document Statistics */}
        <section>
          <div className="section-header">
            <h2 className="section-title">Knowledge Base Overview</h2>
            <button
              type="button"
              className="doc-action-btn"
              onClick={onOpenDocuments}
            >
              <span>Browse all</span>
              <ArrowUpRight size={13} />
            </button>
          </div>

          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon">
                <FileText size={20} />
              </div>
              <div>
                {docsLoading ? (
                  <div className="skeleton" style={{ width: 48, height: 26, marginBottom: 4 }} />
                ) : (
                  <div className="stat-value">{totalDocs}</div>
                )}
                <div className="stat-label">Total Indexed Documents</div>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon">
                <FolderKanban size={20} />
              </div>
              <div>
                {docsLoading ? (
                  <div className="skeleton" style={{ width: 48, height: 26, marginBottom: 4 }} />
                ) : (
                  <div className="stat-value">{activeCategoriesCount}</div>
                )}
                <div className="stat-label">Total Categories</div>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon">
                <Clock size={20} />
              </div>
              <div>
                {docsLoading ? (
                  <div className="skeleton" style={{ width: 48, height: 26, marginBottom: 4 }} />
                ) : (
                  <div className="stat-value">{recent7DaysCount}</div>
                )}
                <div className="stat-label">Uploaded This Week</div>
              </div>
            </div>
          </div>

          {!docsLoading && sortedRecent.length > 0 && (
            <div className="recent-docs-card" style={{ marginTop: 14 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: 13.5, fontWeight: 700, color: "var(--color-foreground)" }}>
                  Recently Uploaded Documents
                </span>
                <span style={{ fontSize: 12, color: "var(--color-muted-foreground)" }}>
                  Latest {sortedRecent.length} files
                </span>
              </div>
              <div className="recent-docs-list">
                {sortedRecent.map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    className="recent-doc-mini"
                    onClick={onOpenDocuments}
                  >
                    <div className="doc-file-icon" style={{ width: 32, height: 32, borderRadius: 9 }}>
                      <FileText size={15} />
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 600,
                          color: "var(--color-foreground)",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {doc.filename}
                      </div>
                      <div style={{ fontSize: 11.5, color: "var(--color-muted-foreground)", marginTop: 2 }}>
                        {doc.category} · {doc.uploaded_at ? new Date(doc.uploaded_at).toLocaleDateString() : "Indexed"}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {canUpload && analytics && (
            <div className="recent-docs-card" style={{ marginTop: 14 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
                <span style={{ fontSize: 13.5, fontWeight: 700, color: "var(--color-foreground)" }}>
                  Feedback &amp; Usage Analytics
                </span>
                <span className="doc-category-badge">Faculty / Admin</span>
              </div>

              <div className="stats-grid">
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div className="stat-icon" style={{ width: 38, height: 38, borderRadius: 11 }}>
                    <MessageSquare size={17} />
                  </div>
                  <div>
                    <div style={{ fontSize: 20, fontWeight: 800 }}>{analytics.total_conversations}</div>
                    <div style={{ fontSize: 12, color: "var(--color-muted-foreground)" }}>
                      Total Chats ({analytics.total_messages} msgs)
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div className="stat-icon" style={{ width: 38, height: 38, borderRadius: 11 }}>
                    <Users size={17} />
                  </div>
                  <div>
                    <div style={{ fontSize: 20, fontWeight: 800 }}>{analytics.total_users}</div>
                    <div style={{ fontSize: 12, color: "var(--color-muted-foreground)" }}>
                      Registered Users
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--color-success)", fontWeight: 700, fontSize: 16 }}>
                    <ThumbsUp size={16} />
                    <span>{analytics.helpful_count}</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--color-destructive)", fontWeight: 700, fontSize: 16 }}>
                    <ThumbsDown size={16} />
                    <span>{analytics.not_helpful_count}</span>
                  </div>
                  <div style={{ fontSize: 12, color: "var(--color-muted-foreground)" }}>
                    {analytics.helpful_count + analytics.not_helpful_count > 0
                      ? `${Math.round(
                          (analytics.helpful_count / (analytics.helpful_count + analytics.not_helpful_count)) * 100
                        )}% helpful`
                      : "No ratings yet"}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
