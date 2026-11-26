import { useState, useMemo } from "react";
import { Search, MessageSquare, Trash2, Plus, History } from "lucide-react";

export default function ChatHistoryView({
  conversations = [],
  onSelectChat,
  onNewChat,
  onDeleteChat,
}) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => (c.title || "").toLowerCase().includes(q));
  }, [conversations, search]);

  return (
    <div className="page-scroll">
      <div className="dashboard-container" style={{ gap: 20 }}>
        <div className="page-header">
          <div>
            <h1 className="page-title">Chat History</h1>
            <p className="page-subtitle">
              Resume previous AI assistant conversations or start a new session.
            </p>
          </div>
          <button type="button" className="btn btn-primary" onClick={onNewChat}>
            <Plus size={16} />
            <span>New Chat</span>
          </button>
        </div>

        <div className="docs-toolbar">
          <div className="search-box">
            <Search size={16} style={{ color: "var(--color-muted-foreground)", flexShrink: 0 }} />
            <input
              type="text"
              placeholder="Search conversations..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-box">
            <History size={36} style={{ opacity: 0.5 }} />
            <div style={{ fontSize: 15, fontWeight: 700, color: "var(--color-foreground)" }}>
              No conversations found
            </div>
            <div style={{ fontSize: 13 }}>
              Start a new chat to ask questions about university documents.
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {filtered.map((c) => (
              <div
                key={c.id}
                className="stat-card"
                style={{ justifyContent: "space-between", padding: "14px 18px" }}
              >
                <button
                  type="button"
                  onClick={() => onSelectChat(c.id)}
                  style={{
                    flex: 1,
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    background: "none",
                    border: "none",
                    textAlign: "left",
                    color: "var(--color-foreground)",
                    padding: 0,
                    minWidth: 0,
                  }}
                >
                  <div className="stat-icon" style={{ width: 38, height: 38, borderRadius: 11 }}>
                    <MessageSquare size={17} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 14,
                        fontWeight: 600,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {c.title}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--color-muted-foreground)", marginTop: 2 }}>
                      Updated {c.updated_at ? new Date(c.updated_at).toLocaleString() : "recently"}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  className="doc-action-btn danger"
                  onClick={() => onDeleteChat(c.id)}
                  title="Delete conversation"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
