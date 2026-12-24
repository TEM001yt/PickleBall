
import { clearSession, getToken } from "../utils/auth";

export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export const getAssetUrl = path => path ? new URL(path, API_URL).toString() : "";

export async function apiRequest(endpoint, options = {}) {
  const token = endpoint.startsWith("/api/admin") || endpoint.startsWith("/api/subscriptions/admin")
    ? sessionStorage.getItem("adminToken")
    : getToken();

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    cache: "no-store",
    headers: {
      ...(typeof FormData === "undefined" || !(options.body instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });

  const data = await response.json().catch(() => ({}));

  if (response.status === 401) {
    // Genuine auth rejection (expired/invalid token) — clear the dead
    // session so the guards stop trusting it. Other failures (400/403/
    // 500/network) must NOT touch storage, or a transient error would
    // silently log the customer out mid-flow.
    if (token) clearSession();
    const error = new Error(data.message || "Session expired. Please log in again.");
    error.status = 401;
    throw error;
  }

  if (!response.ok) {
    const error = new Error(data.message || "Something went wrong");
    error.status = response.status;
    throw error;
  }

  return data;
}
