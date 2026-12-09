import { clear, el } from "../utils/dom.js";

/**
 * Accessible confirmation modal replacing native confirm() dialogs.
 * Returns a Promise<boolean> indicating whether the user confirmed (and onConfirm succeeded).
 */
export function openConfirmModal({
    title,
    message,
    confirmLabel = "Confirm",
    pendingLabel = "Working…",
    cancelLabel = "Cancel",
    destructive = false,
    onConfirm
}) {
    const root = document.getElementById("modal-root");
    if (!root) return Promise.resolve(false);

    const previouslyFocused = document.activeElement;

    return new Promise((resolve) => {
        let settled = false;
        let busy = false;

        const cancelBtn = el("button", {
            className: "btn btn--ghost",
            attrs: { type: "button" },
            text: cancelLabel
        });

        const confirmBtn = el("button", {
            className: destructive ? "btn btn--danger-solid" : "btn btn--primary",
            attrs: { type: "button" },
            text: confirmLabel
        });

        const card = el(
            "div",
            {
                className: "modal-card",
                attrs: {
                    role: "dialog",
                    "aria-modal": "true",
                    "aria-labelledby": "modal-title",
                    "aria-describedby": "modal-desc"
                }
            },
            el("h2", { className: "modal-card__title", attrs: { id: "modal-title" }, text: title }),
            el("p", { className: "modal-card__body", attrs: { id: "modal-desc" }, text: message }),
            el("div", { className: "modal-card__actions" }, cancelBtn, confirmBtn)
        );

        const backdrop = el("div", { className: "modal-backdrop" }, card);

        function cleanup(result) {
            if (settled) return;
            settled = true;
            document.removeEventListener("keydown", onKeyDown);
            clear(root);
            if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
                previouslyFocused.focus();
            }
            resolve(result);
        }

        function onKeyDown(event) {
            if (event.key === "Escape" && !busy) {
                event.preventDefault();
                cleanup(false);
            }
        }

        backdrop.addEventListener("click", (event) => {
            if (event.target === backdrop && !busy) {
                cleanup(false);
            }
        });

        cancelBtn.addEventListener("click", () => {
            if (!busy) cleanup(false);
        });

        confirmBtn.addEventListener("click", async () => {
            if (busy) return;
            if (typeof onConfirm !== "function") {
                cleanup(true);
                return;
            }

            busy = true;
            cancelBtn.disabled = true;
            confirmBtn.disabled = true;
            confirmBtn.textContent = pendingLabel;

            try {
                await onConfirm();
                cleanup(true);
            } catch {
                busy = false;
                cancelBtn.disabled = false;
                confirmBtn.disabled = false;
                confirmBtn.textContent = confirmLabel;
                cleanup(false);
            }
        });

        document.addEventListener("keydown", onKeyDown);
        clear(root);
        root.appendChild(backdrop);
        cancelBtn.focus();
    });
}
