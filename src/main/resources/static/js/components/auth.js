import { getMe } from "../api/auth.js";
import { setAuthTokenProvider, setUnauthorizedHandler } from "../api/client.js";
import { showToast } from "./toast.js";

const TOKEN_KEY = "inkwell-auth-token";
const USER_KEY = "inkwell-auth-user";

let currentToken = null;
let currentUser = null;
const listeners = new Set();

function loadStoredSession() {
    try {
        const token = localStorage.getItem(TOKEN_KEY);
        const rawUser = localStorage.getItem(USER_KEY);
        currentToken = token || null;
        currentUser = rawUser ? JSON.parse(rawUser) : null;
        if (!currentToken) {
            currentUser = null;
        }
    } catch {
        currentToken = null;
        currentUser = null;
    }
}

function persistSession() {
    try {
        if (currentToken) {
            localStorage.setItem(TOKEN_KEY, currentToken);
        } else {
            localStorage.removeItem(TOKEN_KEY);
        }
        if (currentUser) {
            localStorage.setItem(USER_KEY, JSON.stringify(currentUser));
        } else {
            localStorage.removeItem(USER_KEY);
        }
    } catch {
        // Ignore storage restrictions
    }
}

function notify() {
    const snapshot = getAuthState();
    for (const listener of listeners) {
        listener(snapshot);
    }
}

export function getAuthState() {
    return {
        token: currentToken,
        user: currentUser,
        isAuthenticated: Boolean(currentToken && currentUser?.id != null)
    };
}

export function getToken() {
    return currentToken;
}

export function isOwner(post) {
    if (!currentToken || !currentUser || !post) return false;
    if (post.authorId === null || post.authorId === undefined) return false;
    return Number(post.authorId) === Number(currentUser.id);
}

export function setSession(token, user) {
    currentToken = token || null;
    currentUser = user || null;
    persistSession();
    notify();
}

export function clearSession({ silent = false } = {}) {
    const hadSession = Boolean(currentToken || currentUser);
    currentToken = null;
    currentUser = null;
    persistSession();
    if (hadSession) {
        notify();
        if (!silent) {
            showToast("Signed out", { variant: "info" });
        }
    }
}

export function onAuthChange(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export function initAuth() {
    loadStoredSession();

    setAuthTokenProvider(() => currentToken);
    setUnauthorizedHandler(() => {
        if (currentToken) {
            clearSession({ silent: true });
            showToast("Your session expired. Please sign in again.", { variant: "error" });
        }
    });

    notify();

    // Verify stored token in the background against /api/auth/me
    if (currentToken) {
        getMe({ skipAuthRedirect: true })
            .then((me) => {
                if (!me || me.id == null) {
                    clearSession({ silent: true });
                    return;
                }
                currentUser = {
                    ...(currentUser || {}),
                    id: me.id,
                    role: me.role
                };
                persistSession();
                notify();
            })
            .catch((err) => {
                if (err?.status === 401) {
                    clearSession({ silent: true });
                }
            });
    }
}
