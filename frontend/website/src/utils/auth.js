import { useSyncExternalStore } from "react";

// Shared helpers for the token/user pair stored in localStorage by the
// login and registration pages. Centralising the keys and JSON parsing
// stops the route guards and pages from drifting out of sync — e.g. a
// corrupt "user" entry throwing on every render, or a page wiping a
// valid session because of a transient network error.

export const TOKEN_KEY = "token";
export const USER_KEY = "user";
export const PLAYER_TOKEN_KEY = "playerToken";
export const PLAYER_USER_KEY = "playerUser";
export const ADMIN_TOKEN_KEY = "adminToken";
export const ADMIN_USER_KEY = "adminUser";

const isAdminPath = () =>
  typeof window !== "undefined" && window.location.pathname.startsWith("/admin");

export const setPlayerSession = (token, user) => {
  localStorage.setItem(PLAYER_TOKEN_KEY, token);
  localStorage.setItem(PLAYER_USER_KEY, JSON.stringify(user));
};

export const setAdminSession = (token, user) => {
  sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
  sessionStorage.setItem(ADMIN_USER_KEY, JSON.stringify(user));
};

export const getStoredUser = () => {
  try {
    const raw = isAdminPath()
      ? sessionStorage.getItem(ADMIN_USER_KEY)
      : localStorage.getItem(PLAYER_USER_KEY) || localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const getToken = () => isAdminPath()
  ? sessionStorage.getItem(ADMIN_TOKEN_KEY)
  : localStorage.getItem(PLAYER_TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);

// Player and admin logins share the same token/user keys, so a stale
// "user" entry from a previous admin session can outlive the session it
// belonged to. The JWT's accountType claim (set by the backend on every
// token) is the more reliable signal for UI routing — the backend still
// re-validates the token on each request. Falls back to the stored
// user's role for older tokens issued before the claim existed.
export const getStoredAccountType = () => {
  const token = getToken();
  if (token) {
    try {
      const payload = token.split(".")[1];
      const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
      const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
      const claims = JSON.parse(atob(padded));
      if (claims.accountType === "admin" || claims.accountType === "player") {
        return claims.accountType;
      }
    } catch {
      // Malformed/legacy token — fall through to the stored user role.
    }
  }
  const role = getStoredUser()?.role;
  return role === "admin" || role === "player" ? role : null;
};

// Only call this after a confirmed 401 (invalid/expired token) — never
// for generic request failures, or a flaky network would log users out.
export const clearSession = (accountType) => {
  const type = accountType || (isAdminPath() ? "admin" : "player");
  if (type === "admin") {
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    sessionStorage.removeItem(ADMIN_USER_KEY);
  } else {
    localStorage.removeItem(PLAYER_TOKEN_KEY);
    localStorage.removeItem(PLAYER_USER_KEY);
  }
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};

// Cross-tab sync: the "storage" event fires in every *other* tab when
// token/user change (login, logout, or role switch elsewhere). The
// snapshot is the raw stored strings, so it only changes when the
// session actually does. key === null means localStorage.clear() ran.
const getAuthSnapshot = () =>
  `${localStorage.getItem(PLAYER_TOKEN_KEY) || ""}|${localStorage.getItem(PLAYER_USER_KEY) || ""}|${sessionStorage.getItem(ADMIN_TOKEN_KEY) || ""}|${sessionStorage.getItem(ADMIN_USER_KEY) || ""}|${localStorage.getItem(TOKEN_KEY) || ""}|${localStorage.getItem(USER_KEY) || ""}`;

const subscribeAuthChanges = onStoreChange => {
  const handler = event => {
    if (event.key === null || event.key === TOKEN_KEY || event.key === USER_KEY) {
      onStoreChange();
    }
  };
  window.addEventListener("storage", handler);
  return () => window.removeEventListener("storage", handler);
};

// Call in any component that reads auth state during render (Navbar,
// route guards) so it re-renders immediately when the session changes
// in another tab, instead of showing stale role/nav state until the
// next navigation.
export const useAuthChange = () => {
  useSyncExternalStore(subscribeAuthChanges, getAuthSnapshot, getAuthSnapshot);
};
