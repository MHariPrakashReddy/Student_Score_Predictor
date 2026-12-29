const API_BASE = import.meta.env.VITE_API_URL || "";

let authToken = null;
try {
  authToken = localStorage.getItem("edupredict_token");
} catch {
  authToken = null;
}

export function setAuthToken(token) {
  authToken = token;
  try {
    if (token) localStorage.setItem("edupredict_token", token);
    else localStorage.removeItem("edupredict_token");
  } catch {
    // ignore storage errors
  }
}

export function getAuthToken() {
  return authToken;
}

async function request(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "API request failed");
  }
  return res.json();
}

export const api = {
  login: (email, password, role) =>
    request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, role }),
    }),
  me: () => request("/api/auth/me"),
  predict: (payload) =>
    request("/api/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  predictBatch: (file, modelType = "ridge") => {
    const form = new FormData();
    form.append("file", file);
    return request(`/api/predict/batch?model_type=${encodeURIComponent(modelType)}`, {
      method: "POST",
      body: form,
    });
  },
  listStudents: (riskLevel = "") =>
    request(`/api/students${riskLevel ? `?risk_level=${encodeURIComponent(riskLevel)}` : ""}`),
  saveStudent: (payload) =>
    request("/api/students", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  updateStudent: (id, payload) =>
    request(`/api/students/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  deleteStudent: (id) => request(`/api/students/${id}`, { method: "DELETE" }),
  getMetrics: (modelType = "ridge") =>
    request(`/api/model/metrics?model_type=${encodeURIComponent(modelType)}`),
  retrain: () => request("/api/model/retrain", { method: "POST" }),
  listUsers: () => request("/api/admin/users"),
  createUser: (payload) =>
    request("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  toggleUser: (userId) =>
    request(`/api/admin/users/${encodeURIComponent(userId)}/toggle`, { method: "PATCH" }),
};
