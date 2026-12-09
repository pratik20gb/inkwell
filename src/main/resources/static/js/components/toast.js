import { el } from "../utils/dom.js";

export function showToast(message, { variant = "info", duration = 3600 } = {}) {
    const region = document.getElementById("toast-region");
    if (!region) return;

    const toast = el(
        "div",
        { className: `toast toast--${variant}`, attrs: { role: "status" } },
        el("span", { className: "toast__dot", attrs: { "aria-hidden": "true" } }),
        el("span", { className: "toast__msg", text: message })
    );

    region.appendChild(toast);

    const dismiss = () => {
        if (!toast.isConnected) return;
        toast.classList.add("is-leaving");
        setTimeout(() => toast.remove(), 160);
    };

    const timer = setTimeout(dismiss, duration);
    toast.addEventListener("click", () => {
        clearTimeout(timer);
        dismiss();
    });
}
