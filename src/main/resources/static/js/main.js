import { clearSession, getAuthState, initAuth, onAuthChange } from "./components/auth.js";
import { initTheme, toggleTheme } from "./components/theme.js";
import { createRouter, navigate } from "./router.js";
import { clear, el } from "./utils/dom.js";
import { renderLoginView, renderRegisterView } from "./views/authView.js";
import { renderEditView, renderWriteView } from "./views/editorView.js";
import { renderFeedView } from "./views/feedView.js";
import { renderPostView } from "./views/postView.js";

const mainEl = document.getElementById("main-content");
const writeNavLink = document.getElementById("nav-write-link");
const authSlot = document.getElementById("nav-auth-slot");

let currentPath = "/";

function renderHeaderAuth() {
    if (!authSlot) return;
    clear(authSlot);

    const { user, isAuthenticated } = getAuthState();
    if (!isAuthenticated) {
        if (currentPath !== "/login" && currentPath !== "/register") {
            authSlot.appendChild(
                el("a", {
                    className: "btn btn--subtle btn--sm",
                    attrs: { href: "#/login" },
                    text: "Sign in"
                })
            );
        }
        return;
    }

    const displayName = user?.displayName || `User #${user.id}`;
    const initial = displayName.trim().charAt(0).toUpperCase() || "U";

    const chip = el(
        "span",
        { className: "user-chip", attrs: { title: user?.email || displayName } },
        el("span", { className: "user-chip__avatar", text: initial, attrs: { "aria-hidden": "true" } }),
        el("span", { className: "user-chip__name", text: displayName })
    );

    const signOutBtn = el("button", {
        className: "btn btn--subtle btn--sm",
        attrs: { type: "button" },
        text: "Sign out",
        on: {
            click: () => {
                clearSession();
                if (currentPath === "/write" || currentPath.endsWith("/edit")) {
                    navigate("#/");
                }
            }
        }
    });

    authSlot.append(chip, signOutBtn);
}

function syncHeaderNav(path) {
    currentPath = path;
    if (writeNavLink) {
        writeNavLink.hidden = path === "/write" || path === "/login" || path === "/register";
    }
    renderHeaderAuth();
}

function renderNotFound(container) {
    document.title = "Page not found | Inkwell";
    clear(container);
    container.appendChild(
        el(
            "section",
            { className: "container view-enter" },
            el(
                "div",
                { className: "empty-state" },
                el("h1", { className: "empty-state__title", text: "Page not found" }),
                el("p", {
                    className: "empty-state__body",
                    text: "The page you requested does not exist in Inkwell."
                }),
                el("a", {
                    className: "btn btn--primary",
                    attrs: { href: "#/" },
                    text: "Back to posts"
                })
            )
        )
    );
}

const router = createRouter(
    [
        {
            pattern: /^\/$/,
            handler: (_params, ctx) => {
                syncHeaderNav(ctx.path);
                return renderFeedView(mainEl);
            }
        },
        {
            pattern: /^\/login$/,
            handler: (_params, ctx) => {
                syncHeaderNav(ctx.path);
                return renderLoginView(mainEl, [], ctx);
            }
        },
        {
            pattern: /^\/register$/,
            handler: (_params, ctx) => {
                syncHeaderNav(ctx.path);
                return renderRegisterView(mainEl, [], ctx);
            }
        },
        {
            pattern: /^\/write$/,
            handler: (_params, ctx) => {
                syncHeaderNav(ctx.path);
                return renderWriteView(mainEl, [], ctx);
            }
        },
        {
            pattern: /^\/posts\/([^/]+)$/,
            handler: (params, ctx) => {
                syncHeaderNav(ctx.path);
                return renderPostView(mainEl, params);
            }
        },
        {
            pattern: /^\/posts\/([^/]+)\/edit$/,
            handler: (params, ctx) => {
                syncHeaderNav(ctx.path);
                return renderEditView(mainEl, params, ctx);
            }
        }
    ],
    (path) => {
        syncHeaderNav(path);
        renderNotFound(mainEl);
    }
);

function isEditableElement(target) {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

document.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (isEditableElement(event.target)) return;
    if (document.getElementById("modal-root")?.childElementCount > 0) return;

    if (event.key === "/") {
        event.preventDefault();
        const search = document.getElementById("feed-search");
        if (search) {
            search.focus();
        } else {
            navigate("#/");
            setTimeout(() => document.getElementById("feed-search")?.focus(), 60);
        }
    } else if (event.key === "n" || event.key === "N") {
        event.preventDefault();
        navigate(getAuthState().isAuthenticated ? "#/write" : "#/login?next=%23%2Fwrite");
    } else if (event.key === "t" || event.key === "T") {
        event.preventDefault();
        toggleTheme();
    }
});

initTheme();
onAuthChange(renderHeaderAuth);
initAuth();
router.start();
