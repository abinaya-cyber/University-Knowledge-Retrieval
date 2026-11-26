import { useEffect, useRef, useState } from "react";
import { Send, Paperclip, Sparkles, Plus } from "lucide-react";
import MessageBubble from "./MessageBubble.jsx";

const SUGGESTED = [
  "When is the last date for arrear exam fee payment?",
  "How do I apply for re-evaluation or photocopy of answer scripts?",
  "What are the examination portal procedures?",
  "How can I apply for a duplicate certificate or attestation?",
];

export default function ChatWindow({
  messages,
  categories,
  category,
  onCategoryChange,
  onSend,
  loading,
  token,
  chatTitle,
  canUpload,
  onOpenUpload,
  onNewChat,
}) {
  const [input, setInput] = useState("");
  const bottomRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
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

  return (
    <div className="chat-window">
      <div className="chat-topbar">
        <div className="chat-topbar-title">
          <Sparkles size={15} style={{ color: "var(--accent-1)", flexShrink: 0 }} />
          <span>{chatTitle || "AI Assistant"}</span>
        </div>
        <button type="button" className="doc-action-btn" onClick={onNewChat}>
          <Plus size={13} />
          <span>New Chat</span>
        </button>
      </div>

      <div className="message-list">
        {messages.length === 0 ? (
          <div className="hero-section" style={{ margin: "auto", padding: "32px 12px" }}>
            <div className="hero-badge-icon" aria-hidden="true">
              <Sparkles size={26} />
            </div>
            <h2 className="hero-title" style={{ fontSize: 26 }}>
              AI Knowledge <span className="text-gradient">Assistant</span>
            </h2>
            <p className="hero-subtitle">
              Ask any question grounded in Vel Tech University&apos;s indexed circulars, exam schedules, and regulations.
            </p>
            <div className="suggested-pills" style={{ marginTop: 10 }}>
              {SUGGESTED.map((q) => (
                <button
                  key={q}
                  type="button"
                  className="suggested-pill"
                  onClick={() => onSend(q)}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m, i) => (
            <div key={i}>
              <MessageBubble
                role={m.role}
                content={m.content}
                sources={m.sources}
                streaming={m.streaming}
                messageId={m.id}
                token={token}
                initialFeedback={m.feedback}
              />
              {i === messages.length - 1 && !m.streaming && m.followups?.length > 0 && (
                <div className="followup-row">
                  {m.followups.map((q, qi) => (
                    <button
                      key={qi}
                      type="button"
                      className="followup-chip"
                      onClick={() => !loading && onSend(q)}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <div className="composer-dock">
        <form className="composer-card" onSubmit={submit}>
          <textarea
            ref={textareaRef}
            className="composer-input"
            placeholder="Ask anything about your university..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={loading}
            rows={1}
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
              aria-label="Send"
            >
              <Send size={16} />
            </button>
          </div>
        </form>
        <div className="composer-hint">
          AI-generated answers cite indexed university documents — verify critical dates against official notices.
        </div>
      </div>
    </div>
  );
}
