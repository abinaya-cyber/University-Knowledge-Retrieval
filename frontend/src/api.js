const API = "/api";

function authHeaders(token) {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function handleResponse(res, defaultMsg = "Request failed") {
  if (!res.ok) {
    let detail = defaultMsg;
    try {
      const err = await res.json();
      detail = err.detail || err.message || defaultMsg;
    } catch {
      if (res.status === 502 || res.status === 503 || res.status === 504) {
        detail = "Backend server is unreachable. Make sure the backend is running on port 8000.";
      } else {
        try {
          const text = await res.text();
          if (text) detail = text.slice(0, 120);
        } catch {}
      }
    }
    throw new Error(detail);
  }
  try {
    return await res.json();
  } catch {
    return {};
  }
}

export async function signup(email, password) {
  try {
    const res = await fetch(`${API}/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    return await handleResponse(res, "Signup failed");
  } catch (err) {
    if (err.name === "TypeError" && (err.message.includes("fetch") || err.message.includes("NetworkError"))) {
      throw new Error("Cannot connect to server. Ensure backend is running on port 8000.");
    }
    throw err;
  }
}

export async function login(email, password) {
  try {
    const res = await fetch(`${API}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    return await handleResponse(res, "Login failed");
  } catch (err) {
    if (err.name === "TypeError" && (err.message.includes("fetch") || err.message.includes("NetworkError"))) {
      throw new Error("Cannot connect to server. Ensure backend is running on port 8000.");
    }
    throw err;
  }
}

export async function getCategories() {
  try {
    const res = await fetch(`${API}/categories`);
    return await handleResponse(res, "Failed to fetch categories");
  } catch {
    return [];
  }
}

export async function listConversations(token) {
  const res = await fetch(`${API}/conversations`, { headers: authHeaders(token) });
  return handleResponse(res, "Failed to list conversations");
}

export async function createConversation(token) {
  const res = await fetch(`${API}/conversations`, {
    method: "POST",
    headers: authHeaders(token),
  });
  return handleResponse(res, "Failed to create conversation");
}

export async function getConversation(token, id) {
  const res = await fetch(`${API}/conversations/${id}`, { headers: authHeaders(token) });
  return handleResponse(res, "Conversation not found");
}

export async function deleteConversation(token, id) {
  await fetch(`${API}/conversations/${id}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });
}

export async function listDocuments(token) {
  const res = await fetch(`${API}/documents`, { headers: authHeaders(token) });
  return handleResponse(res, "Failed to list documents");
}

export function uploadDocument(token, file, category, onProgress) {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append("file", file);
    form.append("category", category);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API}/documents/upload`);
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && typeof onProgress === "function") {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };

    xhr.onload = () => {
      let data = {};
      try {
        data = JSON.parse(xhr.responseText || "{}");
      } catch {}
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data);
      } else {
        reject(new Error(data.detail || data.message || "Upload failed"));
      }
    };

    xhr.onerror = () => reject(new Error("Network error during upload"));
    xhr.send(form);
  });
}

export async function deleteDocument(token, id) {
  const res = await fetch(`${API}/documents/${id}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });
  return handleResponse(res, "Delete failed");
}

export async function fetchDocumentBlob(token, id, inline = false) {
  const res = await fetch(`${API}/documents/${id}/download?inline=${inline}`, {
    headers: authHeaders(token),
  });
  if (!res.ok) {
    throw new Error("Failed to fetch document file");
  }
  return await res.blob();
}

export async function submitFeedback(token, messageId, rating) {
  const res = await fetch(`${API}/feedback`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders(token) },
    body: JSON.stringify({ message_id: messageId, rating }),
  });
  return handleResponse(res, "Feedback failed");
}

export async function listUsers(token) {
  const res = await fetch(`${API}/admin/users`, { headers: authHeaders(token) });
  return handleResponse(res, "Failed to list users");
}

export async function updateUserRole(token, userId, role) {
  const res = await fetch(`${API}/admin/users/${userId}/role`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders(token) },
    body: JSON.stringify({ role }),
  });
  return handleResponse(res, "Failed to update role");
}

export async function getAnalytics(token) {
  const res = await fetch(`${API}/analytics`, { headers: authHeaders(token) });
  return handleResponse(res, "Failed to load analytics");
}

/**
 * Streams a chat message response via SSE. Calls onToken(text) for each chunk
 * and onDone({ sources, title }) when finished.
 */
export async function streamMessage(token, convoId, content, category, { onToken, onDone, onError }) {
  try {
    const res = await fetch(`${API}/conversations/${convoId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders(token) },
      body: JSON.stringify({ content, category: category || null }),
    });
    if (!res.ok || !res.body) throw new Error("Request failed");

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const parts = buffer.split("\n\n");
      buffer = parts.pop();

      for (const part of parts) {
        const line = part.trim();
        if (!line.startsWith("data:")) continue;
        const payload = JSON.parse(line.slice(5).trim());
        if (payload.token !== undefined) {
          onToken(payload.token);
        } else if (payload.done) {
          onDone(payload);
        }
      }
    }
  } catch (err) {
    onError(err);
  }
}
