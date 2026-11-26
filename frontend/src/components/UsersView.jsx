import { useState, useMemo, useEffect, useCallback } from "react";
import { Users, Search, ShieldCheck, GraduationCap, UserCheck } from "lucide-react";
import * as api from "../api";

export default function UsersView({ token, currentUserEmail, onNotify }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [updatingId, setUpdatingId] = useState(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.listUsers(token);
      setUsers(data);
    } catch (err) {
      onNotify?.("error", err.message || "Failed to load users");
    } finally {
      setLoading(false);
    }
  }, [token, onNotify]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function handleRoleChange(userObj, newRole) {
    if (userObj.role === newRole) return;
    setUpdatingId(userObj.id);
    try {
      const updated = await api.updateUserRole(token, userObj.id, newRole);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? { ...u, role: updated.role } : u)));
      onNotify?.("success", `Updated ${userObj.email} to ${newRole}`);
    } catch (err) {
      onNotify?.("error", err.message || "Failed to update role");
    } finally {
      setUpdatingId(null);
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const matchRole = roleFilter === "all" || u.role === roleFilter;
      const matchSearch = !q || u.email.toLowerCase().includes(q);
      return matchRole && matchSearch;
    });
  }, [users, search, roleFilter]);

  const counts = useMemo(() => {
    return {
      student: users.filter((u) => u.role === "student").length,
      faculty: users.filter((u) => u.role === "faculty").length,
      admin: users.filter((u) => u.role === "admin").length,
    };
  }, [users]);

  return (
    <div className="page-scroll">
      <div className="dashboard-container" style={{ gap: 20 }}>
        <div className="page-header">
          <div>
            <h1 className="page-title">Manage Users</h1>
            <p className="page-subtitle">
              Promote or demote registered accounts between Student, Faculty, and Admin roles.
            </p>
          </div>
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon">
              <GraduationCap size={20} />
            </div>
            <div>
              <div className="stat-value">{counts.student}</div>
              <div className="stat-label">Students</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">
              <UserCheck size={20} />
            </div>
            <div>
              <div className="stat-value">{counts.faculty}</div>
              <div className="stat-label">Faculty</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">
              <ShieldCheck size={20} />
            </div>
            <div>
              <div className="stat-value">{counts.admin}</div>
              <div className="stat-label">Admins</div>
            </div>
          </div>
        </div>

        <div className="docs-toolbar">
          <div className="search-box">
            <Search size={16} style={{ color: "var(--color-muted-foreground)", flexShrink: 0 }} />
            <input
              type="text"
              placeholder="Search users by email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="select"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            style={{ minHeight: 38, fontSize: 13 }}
            aria-label="Filter by role"
          >
            <option value="all">All Roles ({users.length})</option>
            <option value="student">Student ({counts.student})</option>
            <option value="faculty">Faculty ({counts.faculty})</option>
            <option value="admin">Admin ({counts.admin})</option>
          </select>
        </div>

        {loading ? (
          <div className="docs-table-wrap" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="skeleton" style={{ height: 42, width: "100%" }} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-box">
            <Users size={36} style={{ opacity: 0.5 }} />
            <div style={{ fontSize: 15, fontWeight: 700, color: "var(--color-foreground)" }}>
              No users found
            </div>
            <div style={{ fontSize: 13 }}>Try adjusting your search or role filter.</div>
          </div>
        ) : (
          <div className="docs-table-wrap">
            <table className="docs-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Current Role</th>
                  <th>Joined</th>
                  <th style={{ textAlign: "right" }}>Assign Role</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => {
                  const isSelf = u.email === currentUserEmail;
                  return (
                    <tr key={u.id}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <div className="user-avatar" style={{ width: 30, height: 30, fontSize: 12 }}>
                            {u.email[0].toUpperCase()}
                          </div>
                          <div>
                            <div style={{ fontWeight: 600 }}>
                              {u.email} {isSelf && <span style={{ fontSize: 11, color: "var(--accent-1)" }}>(You)</span>}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="doc-category-badge" style={{ textTransform: "capitalize" }}>
                          {u.role}
                        </span>
                      </td>
                      <td style={{ color: "var(--color-muted-foreground)" }}>
                        {u.created_at ? new Date(u.created_at).toLocaleDateString() : "—"}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <select
                          className="select"
                          value={u.role}
                          disabled={updatingId === u.id || isSelf}
                          onChange={(e) => handleRoleChange(u, e.target.value)}
                          style={{ minHeight: 34, fontSize: 12.5, padding: "0 10px" }}
                          title={isSelf ? "You cannot change your own admin role" : "Change user role"}
                        >
                          <option value="student">Student</option>
                          <option value="faculty">Faculty</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
