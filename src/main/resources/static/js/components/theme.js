import { clear, createSvg } from "../utils/dom.js";

const STORAGE_KEY = "inkwell-theme";

function getCurrentTheme() {
    return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

function renderToggleIcon(container, theme) {
    clear(container);
    if (theme === "dark") {
        // Sun icon to switch to light mode
        container.appendChild(
            createSvg("0 0 24 24", [
                { tag: "circle", cx: 12, cy: 12, r: 4 },
                { tag: "path", d: "M12 2v2" },
                { tag: "path", d: "M12 20v2" },
                { tag: "path", d: "m4.93 4.93 1.41 1.41" },
                { tag: "path", d: "m17.66 17.66 1.41 1.41" },
                { tag: "path", d: "M2 12h2" },
                { tag: "path", d: "M20 12h2" },
                { tag: "path", d: "m6.34 17.66-1.41 1.41" },
                { tag: "path", d: "m19.07 4.93-1.41 1.41" }
            ], "")
        );
    } else {
        // Moon icon to switch to dark mode
        container.appendChild(
            createSvg("0 0 24 24", [
                { tag: "path", d: "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" }
            ], "")
        );
    }
}

export function applyTheme(theme) {
    const resolved = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", resolved);

    try {
        localStorage.setItem(STORAGE_KEY, resolved);
    } catch {
        // Ignore storage errors in restricted contexts
    }

    const button = document.getElementById("theme-toggle");
    const iconSlot = document.getElementById("theme-toggle-icon");
    if (button && iconSlot) {
        renderToggleIcon(iconSlot, resolved);
        button.setAttribute(
            "aria-label",
            resolved === "dark" ? "Switch to light theme" : "Switch to dark theme"
        );
    }
}

export function toggleTheme() {
    const next = getCurrentTheme() === "dark" ? "light" : "dark";
    applyTheme(next);
}

export function initTheme() {
    applyTheme(getCurrentTheme());
    const button = document.getElementById("theme-toggle");
    button?.addEventListener("click", toggleTheme);
}
