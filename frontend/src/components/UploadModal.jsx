import { useState, useRef } from "react";
import { X, UploadCloud, CheckCircle2, AlertCircle, FileText } from "lucide-react";
import * as api from "../api";

const ACCEPTED_EXTS = [".pdf", ".docx", ".txt", ".png", ".jpg", ".jpeg"];

export default function UploadModal({ auth, categories, onClose, onUploaded }) {
  const [file, setFile] = useState(null);
  const [category, setCategory] = useState(categories[0] || "");
  const [status, setStatus] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef(null);

  function selectFile(candidate) {
    if (!candidate) return;
    const ext = "." + candidate.name.split(".").pop().toLowerCase();
    if (!ACCEPTED_EXTS.includes(ext)) {
      setStatus({ type: "error", text: `Unsupported file type (${ext}). Allowed: ${ACCEPTED_EXTS.join(", ")}` });
      return;
    }
    setStatus(null);
    setFile(candidate);
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) selectFile(dropped);
  }

  async function submit(e) {
    e.preventDefault();
    if (!file) return;
    setSubmitting(true);
    setProgress(0);
    setStatus(null);
    try {
      const data = await api.uploadDocument(auth.token, file, category, setProgress);
      setStatus({
        type: "success",
        text: `Indexed "${data.filename}" — ${data.chunks_indexed} chunks`,
        summary: data.summary || "",
      });
      setFile(null);
      onUploaded?.();
    } catch (err) {
      setStatus({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
      setProgress(0);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <UploadCloud size={18} className="icon" />
            <h3>Upload a document</h3>
          </div>
          <button className="btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={submit} className="modal-form">
          <div className="field">
            <label>File (.pdf, .docx, .txt, .png, .jpg)</label>
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              style={{
                border: `2px dashed ${dragging ? "var(--color-accent-solid)" : "var(--color-border)"}`,
                borderRadius: "10px",
                padding: "20px 14px",
                textAlign: "center",
                cursor: "pointer",
                background: dragging ? "rgba(168, 85, 247, 0.08)" : "var(--color-muted)",
                transition: "border-color 0.15s, background 0.15s",
              }}
            >
              <input
                ref={fileInputRef}
                id="modal-file"
                type="file"
                accept=".pdf,.docx,.txt,.png,.jpg,.jpeg"
                style={{ display: "none" }}
                onChange={(e) => selectFile(e.target.files[0])}
              />
              {file ? (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                  <FileText size={18} />
                  <span style={{ fontWeight: 500 }}>{file.name}</span>
                </div>
              ) : (
                <div style={{ color: "var(--color-muted-foreground)", fontSize: 13 }}>
                  <UploadCloud size={24} style={{ margin: "0 auto 6px", display: "block" }} />
                  Drag &amp; drop a file here, or <strong>click to browse</strong>
                </div>
              )}
            </div>
          </div>
          {submitting && (
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <div
                style={{
                  height: 6,
                  borderRadius: 999,
                  background: "var(--color-muted)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    height: "100%",
                    width: `${progress}%`,
                    background: "var(--gradient-accent)",
                    transition: "width 150ms ease",
                  }}
                />
              </div>
              <span style={{ fontSize: 11, color: "var(--color-muted-foreground)", textAlign: "right" }}>
                {progress < 100 ? `Uploading ${progress}%...` : "Indexing & summarizing..."}
              </span>
            </div>
          )}
          <div className="field">
            <label htmlFor="modal-category">Category</label>
            <select
              id="modal-category"
              className="select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn btn-primary btn-block" disabled={submitting || !file}>
            {submitting ? "Indexing & summarizing..." : "Upload & Index"}
          </button>
        </form>

        {status && (
          <div className={`upload-status ${status.type}`} style={{ flexDirection: "column", alignItems: "flex-start", gap: 6 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              {status.type === "success" ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
              <span>{status.text}</span>
            </div>
            {status.summary && (
              <div style={{ fontSize: 12, opacity: 0.9, lineHeight: 1.4 }}>
                <strong>Summary:</strong> {status.summary}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
