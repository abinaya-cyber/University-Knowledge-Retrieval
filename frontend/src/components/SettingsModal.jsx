import { X, Sun, Moon, Monitor, Settings as SettingsIcon } from "lucide-react";

export default function SettingsModal({ auth, theme, onSetTheme, onClose }) {
  const themeOptions = [
    { id: "light", label: "Light", icon: Sun },
    { id: "dark", label: "Dark", icon: Moon },
    { id: "system", label: "System", icon: Monitor },
  ];

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="card-header">
            <SettingsIcon size={18} className="icon" />
            <h3>Settings</h3>
          </div>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div>
            <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--color-muted-foreground)", marginBottom: 8 }}>
              Appearance
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
              {themeOptions.map((opt) => {
                const Icon = opt.icon;
                const active = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSetTheme(opt.id)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                      height: 40,
                      borderRadius: 12,
                      border: `1px solid ${active ? "var(--accent-1)" : "var(--color-border)"}`,
                      background: active ? "var(--color-accent-soft)" : "var(--color-bg)",
                      color: active ? "var(--accent-1)" : "var(--color-foreground)",
                      fontSize: 13,
                      fontWeight: active ? 600 : 500,
                    }}
                  >
                    <Icon size={15} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            style={{
              padding: 14,
              borderRadius: 14,
              border: "1px solid var(--color-border)",
              background: "var(--color-bg)",
              display: "flex",
              flexDirection: "column",
              gap: 6,
            }}
          >
            <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--color-muted-foreground)" }}>
              Account
            </div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>{auth.email}</div>
            <div style={{ fontSize: 12.5, color: "var(--color-muted-foreground)", textTransform: "capitalize" }}>
              Role: {auth.role}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
