import {
  Sparkles,
  LayoutDashboard,
  Bot,
  FileText,
  UploadCloud,
  History,
  Settings,
  Users,
  GraduationCap,
  Plus,
  MessageSquare,
  Trash2,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";

export default function Sidebar({
  auth,
  activeView,
  onNavigate,
  conversations,
  documentsCount,
  activeChatId,
  onSelectChat,
  onNewChat,
  onDeleteChat,
  canUpload,
  onOpenUpload,
  onOpenSettings,
  onLogout,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) {
  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "student", label: "Student Portal", icon: GraduationCap },
    { id: "chat", label: "AI Assistant", icon: Bot },
    { id: "documents", label: "Documents", icon: FileText, badge: documentsCount },
    ...(canUpload ? [{ id: "upload", label: "Upload Documents", icon: UploadCloud, action: onOpenUpload }] : []),
    ...(auth.role === "admin" ? [{ id: "users", label: "Manage Users", icon: Users }] : []),
    { id: "history", label: "Chat History", icon: History, badge: conversations.length },
    { id: "settings", label: "Settings", icon: Settings, action: onOpenSettings },
  ];

  function handleNavClick(item) {
    if (item.action) {
      item.action();
    } else {
      onNavigate(item.id);
    }
    onCloseMobile?.();
  }

  return (
    <>
      <aside className={`sidebar ${collapsed ? "collapsed" : ""} ${mobileOpen ? "mobile-open" : ""}`}>
        <div className="sidebar-header">
          <div
            className="sidebar-brand"
            onClick={() => {
              onNavigate("dashboard");
              onCloseMobile?.();
            }}
            title="Vel Tech AI — Knowledge Hub"
          >
            <div className="sidebar-brand-icon">
              <Sparkles size={18} strokeWidth={2.25} />
            </div>
            {!collapsed && (
              <div className="sidebar-brand-text">
                <span className="sidebar-brand-title">Vel Tech AI</span>
                <span className="sidebar-brand-sub">Knowledge Hub</span>
              </div>
            )}
          </div>
          <button
            type="button"
            className="sidebar-collapse-btn"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
          </button>
        </div>

        <div className="sidebar-cta-wrap">
          <button
            type="button"
            className="sidebar-new-chat"
            onClick={() => {
              onNewChat();
              onCloseMobile?.();
            }}
            title="New AI Chat"
          >
            <Plus size={16} />
            {!collapsed && <span>New Chat</span>}
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = !item.action && activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`sidebar-nav-item ${isActive ? "active" : ""}`}
                onClick={() => handleNavClick(item)}
                title={collapsed ? item.label : undefined}
              >
                <Icon size={18} />
                {!collapsed && <span>{item.label}</span>}
                {!collapsed && item.badge !== undefined && item.badge > 0 && (
                  <span className="sidebar-nav-badge">{item.badge}</span>
                )}
              </button>
            );
          })}
        </nav>

        {!collapsed && (
          <div className="sidebar-recent">
            <div className="sidebar-section-label">Recent Chats</div>
            <div className="sidebar-recent-list">
              {conversations.length === 0 ? (
                <div style={{ padding: "8px 10px", fontSize: 12, color: "var(--color-muted-foreground)" }}>
                  No conversations yet
                </div>
              ) : (
                conversations.slice(0, 8).map((c) => (
                  <div
                    key={c.id}
                    className={`sidebar-chat-item ${activeView === "chat" && c.id === activeChatId ? "active" : ""}`}
                  >
                    <button
                      type="button"
                      className="sidebar-chat-btn"
                      onClick={() => {
                        onSelectChat(c.id);
                        onCloseMobile?.();
                      }}
                      title={c.title}
                    >
                      <MessageSquare size={14} style={{ flexShrink: 0 }} />
                      <span className="sidebar-chat-title">{c.title}</span>
                    </button>
                    <button
                      type="button"
                      className="sidebar-chat-del"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteChat(c.id);
                      }}
                      aria-label="Delete conversation"
                      title="Delete conversation"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        <div className="sidebar-footer">
          <div className="user-avatar" title={`${auth.email} · ${auth.role}`}>
            {auth.email[0].toUpperCase()}
          </div>
          {!collapsed && (
            <div className="user-meta">
              <span className="user-email">{auth.email}</span>
              <span className="user-role">{auth.role}</span>
            </div>
          )}
          <button
            type="button"
            className="btn-icon"
            onClick={onLogout}
            aria-label="Log out"
            title="Log out"
          >
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      <div
        className={`sidebar-backdrop ${mobileOpen ? "open" : ""}`}
        onClick={onCloseMobile}
      />
    </>
  );
}
