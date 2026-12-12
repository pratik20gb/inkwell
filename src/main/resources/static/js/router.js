/**
 * Lightweight hash-based router for zero-backend SPA navigation:
 *   #/                  -> feed
 *   #/write             -> create post
 *   #/posts/:id         -> read post
 *   #/posts/:id/edit    -> edit post
 */

export function navigate(hashPath) {
    const normalized = hashPath.startsWith("#") ? hashPath : `#${hashPath}`;
    if (window.location.hash === normalized) {
        window.dispatchEvent(new HashChangeEvent("hashchange"));
        return;
    }
    window.location.hash = normalized;
}

export function getCurrentPath() {
    const raw = window.location.hash.replace(/^#/, "");
    const withoutQuery = raw.split("?")[0];
    return withoutQuery || "/";
}

export function createRouter(routes, onNotFound) {
    let activeCleanup = null;
    let activeGuard = null;
    let lastHash = window.location.hash || "#/";
    let bypassGuard = false;

    function matchRoute(path) {
        for (const route of routes) {
            const match = path.match(route.pattern);
            if (match) {
                return { route, params: match.slice(1) };
            }
        }
        return null;
    }

    async function renderCurrent() {
        if (bypassGuard) {
            bypassGuard = false;
            return;
        }

        const nextHash = window.location.hash || "#/";
        if (typeof activeGuard === "function") {
            const canLeave = await activeGuard();
            if (!canLeave) {
                bypassGuard = true;
                window.location.hash = lastHash;
                return;
            }
        }
        lastHash = nextHash;

        if (typeof activeCleanup === "function") {
            activeCleanup();
            activeCleanup = null;
        }
        activeGuard = null;

        const path = getCurrentPath();
        const matched = matchRoute(path);
        const context = {
            path,
            setBeforeLeave(guardFn) {
                activeGuard = guardFn;
            }
        };

        if (matched) {
            const cleanup = await matched.route.handler(matched.params, context);
            if (typeof cleanup === "function") {
                activeCleanup = cleanup;
            }
        } else if (typeof onNotFound === "function") {
            const cleanup = await onNotFound(path, context);
            if (typeof cleanup === "function") {
                activeCleanup = cleanup;
            }
        }
    }

    window.addEventListener("hashchange", renderCurrent);

    return {
        start() {
            if (!window.location.hash) {
                history.replaceState(null, "", "#/");
            }
            return renderCurrent();
        },
        navigate
    };
}
