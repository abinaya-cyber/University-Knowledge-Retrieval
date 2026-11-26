import { useEffect, useState, useCallback } from "react";
import { Menu, Sparkles, CheckCircle2, AlertCircle } from "lucide-react";
import AuthForm from "./components/AuthForm.jsx";
import PortalLanding from "./components/PortalLanding.jsx";
import Sidebar from "./components/Sidebar.jsx";
import DashboardView from "./components/DashboardView.jsx";
import ChatWindow from "./components/ChatWindow.jsx";
import DocumentsView from "./components/DocumentsView.jsx";
import ChatHistoryView from "./components/ChatHistoryView.jsx";
import UsersView from "./components/UsersView.jsx";
import StudentPortalView from "./components/StudentPortalView.jsx";
import UploadModal from "./components/UploadModal.jsx";
import SettingsModal from "./components/SettingsModal.jsx";
import * as api from "./api";
import "./App.css";

export default function App() {
  const [auth, setAuth] = useState(null);
  const [portalMode, setPortalMode] = useState(null); // null | "student" | "admin"
  const [activeView, setActiveView] = useState("dashboard"); // "dashboard" | "chat" | "documents" | "history"
  const [categories, setCategories] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [analytics, setAnalytics] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(false);

  const [showUpload, setShowUpload] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [theme, setTheme] = useState(() => localStorage.getItem("theme") || "system");

  const notify = useCallback((type, text) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  useEffect(() => {
    api.getCategories().then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    if (theme === "system") {
      document.documentElement.removeAttribute("data-theme");
    } else {
      document.documentElement.setAttribute("data-theme", theme);
    }
    localStorage.setItem("theme", theme);
  }, [theme]);

  const refreshConversations = useCallback(async () => {
    if (!auth) return [];
    try {
      const list = await api.listConversations(auth.token);
      setConversations(list);
      return list;
    } catch {
      return [];
    }
  }, [auth]);

  const refreshDocuments = useCallback(async () => {
    if (!auth) return;
    setDocsLoading(true);
    try {
      const docs = await api.listDocuments(auth.token);
      setDocuments(docs);
    } catch {
      notify("error", "Failed to load documents");
    } finally {
      setDocsLoading(false);
    }
  }, [auth, notify]);

  const refreshAnalytics = useCallback(async () => {
    if (!auth || (auth.role !== "faculty" && auth.role !== "admin")) {
      setAnalytics(null);
      return;
    }
    try {
      const data = await api.getAnalytics(auth.token);
      setAnalytics(data);
    } catch {}
  }, [auth]);

  useEffect(() => {
    if (auth) {
      refreshConversations();
      refreshDocuments();
      refreshAnalytics();
    }
  }, [auth, refreshConversations, refreshDocuments, refreshAnalytics]);

  async function handleDeleteDocument(docId) {
    await api.deleteDocument(auth.token, docId);
    await refreshDocuments();
  }

  async function handleSelectChat(id) {
    try {
      setActiveId(id);
      setActiveView("chat");
      const convo = await api.getConversation(auth.token, id);
      setMessages(convo.messages);
    } catch {
      notify("error", "Failed to load conversation");
    }
  }

  async function handleNewChat() {
    try {
      const convo = await api.createConversation(auth.token);
      await refreshConversations();
      setActiveId(convo.id);
      setMessages([]);
      setActiveView("chat");
    } catch {
      notify("error", "Could not start a new chat");
    }
  }

  async function handleDeleteChat(id) {
    await api.deleteConversation(auth.token, id);
    const list = await refreshConversations();
    notify("success", "Conversation deleted");
    if (activeId === id) {
      setActiveId(null);
      setMessages([]);
      if (list.length > 0 && activeView === "chat") {
        handleSelectChat(list[0].id);
      }
    }
  }

  async function handleSend(content, forceNewChat = false) {
    let convoId = forceNewChat ? null : activeId;
    if (!convoId) {
      const convo = await api.createConversation(auth.token);
      convoId = convo.id;
      setActiveId(convoId);
    }

    setActiveView("chat");
    setMessages((prev) => [
      ...(forceNewChat ? [] : prev),
      { role: "user", content },
      { role: "assistant", content: "", sources: [], streaming: true },
    ]);
    setLoading(true);

    await api.streamMessage(auth.token, convoId, content, category, {
      onToken: (token) => {
        setMessages((prev) => {
          const next = [...prev];
          const last = next[next.length - 1];
          next[next.length - 1] = { ...last, content: last.content + token };
          return next;
        });
      },
      onDone: ({ sources, message_id, followups }) => {
        setMessages((prev) => {
          const next = [...prev];
          const last = next[next.length - 1];
          next[next.length - 1] = {
            ...last,
            id: message_id,
            sources,
            followups: followups || [],
            streaming: false,
          };
          return next;
        });
        setLoading(false);
        refreshConversations();
      },
      onError: () => {
        setMessages((prev) => {
          const next = [...prev];
          const last = next[next.length - 1];
          next[next.length - 1] = {
            ...last,
            content: last.content || "Something went wrong. Please try again.",
            streaming: false,
          };
          return next;
        });
        setLoading(false);
        notify("error", "Failed to generate response");
      },
    });
  }

  if (!auth) {
    if (!portalMode) return <PortalLanding onChoose={setPortalMode} />;
    return (
      <AuthForm
        portalMode={portalMode}
        onBack={() => setPortalMode(null)}
        onAuthed={(data) => {
          setAuth(data);
          if (data.role === "student") setActiveView("student");
          else setActiveView("dashboard");
        }}
      />
    );
  }

  const canUpload = auth.role === "faculty" || auth.role === "admin";
  const activeConvo = conversations.find((c) => c.id === activeId);

  return (
    <div className="app-layout">
      <Sidebar
        auth={auth}
        activeView={activeView}
        onNavigate={setActiveView}
        conversations={conversations}
        documentsCount={documents.length}
        activeChatId={activeId}
        onSelectChat={handleSelectChat}
        onNewChat={handleNewChat}
        onDeleteChat={handleDeleteChat}
        canUpload={canUpload}
        onOpenUpload={() => setShowUpload(true)}
        onOpenSettings={() => setShowSettings(true)}
        onLogout={() => {
          setAuth(null);
          setPortalMode(null);
          setActiveView("dashboard");
          setActiveId(null);
          setMessages([]);
        }}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <main className="app-main">
        <div className="mobile-topbar">
          <button
            type="button"
            className="btn-icon"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
          <div className="mobile-brand">
            <div className="mobile-brand-icon">
              <Sparkles size={15} />
            </div>
            <span>Vel Tech AI</span>
          </div>
          <div style={{ width: 32 }} />
        </div>

        {activeView === "dashboard" && (
          <DashboardView
            categories={categories}
            category={category}
            onCategoryChange={setCategory}
            onSend={(q) => handleSend(q, true)}
            loading={loading}
            documents={documents}
            docsLoading={docsLoading}
            canUpload={canUpload}
            onOpenUpload={() => setShowUpload(true)}
            onOpenDocuments={() => setActiveView("documents")}
            analytics={analytics}
          />
        )}

        {activeView === "chat" && (
          <ChatWindow
            messages={messages}
            categories={categories}
            category={category}
            onCategoryChange={setCategory}
            onSend={(q) => handleSend(q, false)}
            loading={loading}
            token={auth.token}
            chatTitle={activeConvo?.title}
            canUpload={canUpload}
            onOpenUpload={() => setShowUpload(true)}
            onNewChat={handleNewChat}
          />
        )}

        {activeView === "documents" && (
          <DocumentsView
            token={auth.token}
            documents={documents}
            categories={categories}
            loading={docsLoading}
            canUpload={canUpload}
            onOpenUpload={() => setShowUpload(true)}
            onDeleteDocument={handleDeleteDocument}
            onNotify={notify}
          />
        )}

        {activeView === "history" && (
          <ChatHistoryView
            conversations={conversations}
            onSelectChat={handleSelectChat}
            onNewChat={handleNewChat}
            onDeleteChat={handleDeleteChat}
          />
        )}

        {activeView === "student" && (
          <StudentPortalView
            auth={auth}
            conversations={conversations}
            onSend={(q) => handleSend(q, true)}
            onNavigate={setActiveView}
          />
        )}

        {activeView === "users" && auth.role === "admin" && (
          <UsersView
            token={auth.token}
            currentUserEmail={auth.email}
            onNotify={notify}
          />
        )}
      </main>

      {showUpload && (
        <UploadModal
          auth={auth}
          categories={categories}
          onClose={() => setShowUpload(false)}
          onUploaded={() => {
            refreshDocuments();
            notify("success", "Document uploaded & indexed");
          }}
        />
      )}

      {showSettings && (
        <SettingsModal
          auth={auth}
          theme={theme}
          onSetTheme={setTheme}
          onClose={() => setShowSettings(false)}
        />
      )}

      {toasts.length > 0 && (
        <div className="toast-stack" role="status" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast ${t.type}`}>
              {t.type === "success" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
              <span>{t.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
