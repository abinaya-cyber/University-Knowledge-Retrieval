import { useState, useCallback, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { FileText, Sparkles, User, ThumbsUp, ThumbsDown, Copy, Check } from "lucide-react";
import * as api from "../api";

// #13: Code block with copy button
function CodeBlock({ children, className }) {
  const [copied, setCopied] = useState(false);
  const code = String(children).replace(/\n$/, "");

  function copy() {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div className="code-block-wrapper" style={{ position: "relative" }}>
      <button
        type="button"
        onClick={copy}
        style={{
          position: "absolute",
          top: 6,
          right: 6,
          background: "var(--color-surface)",
          border: "1px solid var(--color-border)",
          borderRadius: 6,
          padding: "3px 8px",
          cursor: "pointer",
          fontSize: 11,
          display: "flex",
          alignItems: "center",
          gap: 4,
          color: "var(--color-muted-foreground)",
        }}
        title="Copy code"
      >
        {copied ? <Check size={12} /> : <Copy size={12} />}
        {copied ? "Copied!" : "Copy"}
      </button>
      <code className={className}>{children}</code>
    </div>
  );
}

export default function MessageBubble({ role, content, sources, streaming, messageId, token, initialFeedback }) {
  const isUser = role === "user";
  const [feedback, setFeedback] = useState(initialFeedback ?? null);

  useEffect(() => {
    setFeedback(initialFeedback ?? null);
  }, [messageId, initialFeedback]);

  const handleFeedback = useCallback(
    async (rating) => {
      if (!messageId || !token) return;
      try {
        await api.submitFeedback(token, messageId, rating);
        setFeedback(rating);
      } catch {}
    },
    [messageId, token]
  );

  return (
    <div className={`message-row ${isUser ? "user" : "assistant"}`}>
      <div className="message-avatar">
        {isUser ? <User size={16} /> : <Sparkles size={16} />}
      </div>
      <div className="message-body">
        <div className="message-content">
          {isUser ? (
            <p>{content}</p>
          ) : streaming && !content ? (
            <span className="thinking-indicator" aria-label="Generating answer">
              <span />
              <span />
              <span />
            </span>
          ) : (
            <>
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  code({ inline, className, children, ...props }) {
                    if (inline) {
                      return (
                        <code className={className} {...props}>
                          {children}
                        </code>
                      );
                    }
                    return <CodeBlock className={className}>{children}</CodeBlock>;
                  },
                }}
              >
                {content || " "}
              </ReactMarkdown>
              {streaming && <span className="cursor-blink" />}
            </>
          )}
        </div>

        {/* #9: Feedback buttons — only for completed assistant messages */}
        {!isUser && !streaming && messageId && (
          <div className="feedback-row" style={{ display: "flex", gap: 6, marginTop: 2 }}>
            <button
              type="button"
              onClick={() => handleFeedback(1)}
              title="Helpful"
              style={{
                background: feedback === 1 ? "var(--accent-1)" : "var(--color-surface)",
                border: `1px solid ${feedback === 1 ? "var(--accent-1)" : "var(--color-border)"}`,
                borderRadius: 8,
                padding: "3px 9px",
                cursor: "pointer",
                color: feedback === 1 ? "#fff" : "var(--color-muted-foreground)",
                display: "flex",
                alignItems: "center",
                gap: 4,
                fontSize: 12,
              }}
            >
              <ThumbsUp size={12} /> Helpful
            </button>
            <button
              type="button"
              onClick={() => handleFeedback(-1)}
              title="Not helpful"
              style={{
                background: feedback === -1 ? "var(--color-destructive)" : "var(--color-surface)",
                border: `1px solid ${feedback === -1 ? "var(--color-destructive)" : "var(--color-border)"}`,
                borderRadius: 8,
                padding: "3px 9px",
                cursor: "pointer",
                color: feedback === -1 ? "#fff" : "var(--color-muted-foreground)",
                display: "flex",
                alignItems: "center",
                gap: 4,
                fontSize: 12,
              }}
            >
              <ThumbsDown size={12} /> Not helpful
            </button>
          </div>
        )}

        {sources?.length > 0 && (
          <div className="sources">
            <span className="sources-label">
              <FileText size={12} />
              Sources
            </span>
            {sources.map((s, i) => (
              <span className="source-chip" key={i}>
                <FileText size={11} />
                {s.filename} · {s.category}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
