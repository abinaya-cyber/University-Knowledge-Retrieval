import { useState, useMemo } from "react";
import {
  Search,
  FileText,
  FileSpreadsheet,
  FileImage,
  UploadCloud,
  Download,
  Eye,
  Trash2,
  LayoutGrid,
  List,
  X,
  FolderOpen,
} from "lucide-react";
import * as api from "../api";

function getFileIcon(filename = "") {
  const ext = filename.split(".").pop()?.toLowerCase();
  if (["png", "jpg", "jpeg", "webp"].includes(ext)) return FileImage;
  if (["csv", "xlsx", "xls"].includes(ext)) return FileSpreadsheet;
  return FileText;
}

function formatDate(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "—";
  }
}

export default function DocumentsView({
  token,
  documents = [],
  categories = [],
  loading,
  canUpload,
  onOpenUpload,
  onDeleteDocument,
  onNotify,
}) {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [viewMode, setViewMode] = useState("grid"); // "grid" | "table"
  const [previewDoc, setPreviewDoc] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((d) => {
      const matchCat = selectedCategory === "All" || d.category === selectedCategory;
      const matchSearch =
        !q ||
        d.filename.toLowerCase().includes(q) ||
        (d.summary || "").toLowerCase().includes(q) ||
        (d.uploaded_by || "").toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [documents, search, selectedCategory]);

  async function handleDownload(doc) {
    try {
      const blob = await api.fetchDocumentBlob(token, doc.id, false);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = doc.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotify?.("success", `Downloaded ${doc.filename}`);
    } catch (err) {
      onNotify?.("error", err.message || "Download failed");
    }
  }

  async function handlePreview(doc) {
    setPreviewDoc(doc);
    setPreviewUrl(null);
    const ext = doc.filename.split(".").pop()?.toLowerCase();
    if (["pdf", "png", "jpg", "jpeg", "txt", "md"].includes(ext)) {
      setPreviewLoading(true);
      try {
        const blob = await api.fetchDocumentBlob(token, doc.id, true);
        const url = URL.createObjectURL(blob);
        setPreviewUrl(url);
      } catch {
        // Fallback to showing summary only
      } finally {
        setPreviewLoading(false);
      }
    }
  }

  function closePreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewDoc(null);
    setPreviewUrl(null);
  }

  async function handleDelete(doc) {
    try {
      await onDeleteDocument(doc.id);
      onNotify?.("success", `Deleted "${doc.filename}"`);
    } catch (err) {
      onNotify?.("error", err.message || "Failed to delete document");
    }
  }

  return (
    <div className="page-scroll">
      <div className="dashboard-container" style={{ gap: 20 }}>
        {/* Header */}
        <div className="page-header">
          <div>
            <h1 className="page-title">Document Management</h1>
            <p className="page-subtitle">
              Browse, search, preview, and download indexed university knowledge files.
            </p>
          </div>
          {canUpload && (
            <button type="button" className="btn btn-primary" onClick={onOpenUpload}>
              <UploadCloud size={16} />
              <span>Upload Document</span>
            </button>
          )}
        </div>

        {/* Search & Filters Toolbar */}
        <div className="docs-toolbar">
          <div className="search-box">
            <Search size={16} style={{ color: "var(--color-muted-foreground)", flexShrink: 0 }} />
            <input
              type="text"
              placeholder="Search documents by name, summary, or uploader..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="select"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            style={{ minHeight: 38, fontSize: 13 }}
            aria-label="Filter by category"
          >
            <option value="All">All Categories ({documents.length})</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div style={{ display: "flex", gap: 4 }}>
            <button
              type="button"
              className="btn-icon"
              onClick={() => setViewMode("grid")}
              title="Card Grid View"
              style={{
                background: viewMode === "grid" ? "var(--color-accent-soft)" : undefined,
                color: viewMode === "grid" ? "var(--accent-1)" : undefined,
              }}
            >
              <LayoutGrid size={16} />
            </button>
            <button
              type="button"
              className="btn-icon"
              onClick={() => setViewMode("table")}
              title="Table View"
              style={{
                background: viewMode === "table" ? "var(--color-accent-soft)" : undefined,
                color: viewMode === "table" ? "var(--accent-1)" : undefined,
              }}
            >
              <List size={16} />
            </button>
          </div>
        </div>

        {/* Loading Skeletons */}
        {loading ? (
          <div className="docs-grid">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="doc-card" style={{ gap: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <div className="skeleton" style={{ width: 38, height: 38 }} />
                  <div className="skeleton" style={{ width: 76, height: 22, borderRadius: 999 }} />
                </div>
                <div className="skeleton" style={{ width: "80%", height: 18 }} />
                <div className="skeleton" style={{ width: "100%", height: 42 }} />
                <div className="skeleton" style={{ width: "60%", height: 14 }} />
              </div>
            ))}
          </div>
        ) : filteredDocs.length === 0 ? (
          <div className="empty-box">
            <FolderOpen size={36} style={{ opacity: 0.5 }} />
            <div style={{ fontSize: 15, fontWeight: 700, color: "var(--color-foreground)" }}>
              No documents found
            </div>
            <div style={{ fontSize: 13 }}>
              {search || selectedCategory !== "All"
                ? "Try adjusting your search query or category filter."
                : "Upload your first university document to start indexing."}
            </div>
          </div>
        ) : viewMode === "grid" ? (
          <div className="docs-grid">
            {filteredDocs.map((doc) => {
              const FileIcon = getFileIcon(doc.filename);
              return (
                <div key={doc.id} className="doc-card">
                  <div className="doc-card-top">
                    <div className="doc-file-icon">
                      <FileIcon size={18} />
                    </div>
                    <span className="doc-category-badge">{doc.category}</span>
                  </div>

                  <div className="doc-title">{doc.filename}</div>

                  <div className="doc-summary">
                    {doc.summary || "Indexed in vector store and ready for AI retrieval."}
                  </div>

                  <div className="doc-meta">
                    <span>{formatDate(doc.uploaded_at)}</span>
                    <div className="doc-actions">
                      <button
                        type="button"
                        className="doc-action-btn"
                        onClick={() => handlePreview(doc)}
                        title="Preview document"
                      >
                        <Eye size={13} />
                        <span>Preview</span>
                      </button>
                      <button
                        type="button"
                        className="doc-action-btn"
                        onClick={() => handleDownload(doc)}
                        title="Download file"
                      >
                        <Download size={13} />
                      </button>
                      {canUpload && (
                        <button
                          type="button"
                          className="doc-action-btn danger"
                          onClick={() => handleDelete(doc)}
                          title="Delete document"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="docs-table-wrap">
            <table className="docs-table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Category</th>
                  <th>Uploaded By</th>
                  <th>Date</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDocs.map((doc) => {
                  const FileIcon = getFileIcon(doc.filename);
                  return (
                    <tr key={doc.id}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <div className="doc-file-icon" style={{ width: 32, height: 32, borderRadius: 9 }}>
                            <FileIcon size={15} />
                          </div>
                          <span style={{ fontWeight: 600 }}>{doc.filename}</span>
                        </div>
                      </td>
                      <td>
                        <span className="doc-category-badge">{doc.category}</span>
                      </td>
                      <td style={{ color: "var(--color-muted-foreground)" }}>{doc.uploaded_by}</td>
                      <td style={{ color: "var(--color-muted-foreground)" }}>{formatDate(doc.uploaded_at)}</td>
                      <td>
                        <div className="doc-actions" style={{ justifyContent: "flex-end" }}>
                          <button
                            type="button"
                            className="doc-action-btn"
                            onClick={() => handlePreview(doc)}
                          >
                            <Eye size={13} />
                            <span>Preview</span>
                          </button>
                          <button
                            type="button"
                            className="doc-action-btn"
                            onClick={() => handleDownload(doc)}
                            title="Download"
                          >
                            <Download size={13} />
                          </button>
                          {canUpload && (
                            <button
                              type="button"
                              className="doc-action-btn danger"
                              onClick={() => handleDelete(doc)}
                              title="Delete"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Preview Modal */}
      {previewDoc && (
        <div className="modal-overlay" onClick={closePreview}>
          <div className="modal-card modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ minWidth: 0 }}>
                <h3 style={{ fontSize: 16, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {previewDoc.filename}
                </h3>
                <div style={{ fontSize: 12, color: "var(--color-muted-foreground)", marginTop: 2 }}>
                  {previewDoc.category} · Uploaded {formatDate(previewDoc.uploaded_at)} by {previewDoc.uploaded_by}
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <button
                  type="button"
                  className="doc-action-btn"
                  onClick={() => handleDownload(previewDoc)}
                >
                  <Download size={13} />
                  <span>Download</span>
                </button>
                <button type="button" className="btn-icon" onClick={closePreview} aria-label="Close">
                  <X size={18} />
                </button>
              </div>
            </div>

            {previewDoc.summary && (
              <div
                style={{
                  padding: "10px 14px",
                  borderRadius: 12,
                  background: "var(--gradient-subtle)",
                  fontSize: 13,
                  marginBottom: 12,
                  lineHeight: 1.5,
                }}
              >
                <strong>AI Summary:</strong> {previewDoc.summary}
              </div>
            )}

            <div
              style={{
                flex: 1,
                minHeight: 0,
                borderRadius: 12,
                border: "1px solid var(--color-border)",
                overflow: "hidden",
                background: "var(--color-bg)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {previewLoading ? (
                <div style={{ color: "var(--color-muted-foreground)", fontSize: 13 }}>
                  Loading preview...
                </div>
              ) : previewUrl ? (
                /\.(png|jpg|jpeg)$/i.test(previewDoc.filename) ? (
                  <img
                    src={previewUrl}
                    alt={previewDoc.filename}
                    style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }}
                  />
                ) : (
                  <iframe
                    src={previewUrl}
                    title={previewDoc.filename}
                    style={{ width: "100%", height: "100%", border: "none" }}
                  />
                )
              ) : (
                <div style={{ textAlign: "center", padding: 24, color: "var(--color-muted-foreground)", fontSize: 13 }}>
                  Inline preview is unavailable for this file type. Use the Download button above to open it locally.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
