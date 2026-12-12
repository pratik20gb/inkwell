import { el, createSvg } from "../utils/dom.js";
import { attachCodeCopyHandlers, renderMarkdown } from "../utils/markdown.js";
import { openConfirmModal } from "./modal.js";

const TITLE_MAX = 200;

/**
 * Renders the shared Markdown Write / Edit studio.
 * Maps backend ErrorResponse.errors (title, content) directly to inline fields.
 */
export function mountPostEditor(
    container,
    {
        modeLabel = "New post",
        initialTitle = "",
        initialContent = "",
        submitLabel = "Publish",
        submittingLabel = "Publishing...",
        secondarySubmitLabel = null,
        secondarySubmittingLabel = "Saving...",
        cancelHref = "#/",
        onSubmit,
        onSecondarySubmit,
        setBeforeLeave
    }
) {
    let activeTab = "write";
    let submitting = false;
    let savedClean = false;

    const form = el("form", {
        className: "studio-card",
        attrs: { novalidate: true }
    });

    const bannerSlot = el("div");
    const titleError = el("div", { className: "field__error", attrs: { id: "title-error", role: "alert" } });
    const contentError = el("div", { className: "field__error", attrs: { id: "content-error", role: "alert" } });

    const charCounter = el("span", { className: "char-counter" });

    const titleInput = el("textarea", {
        className: "studio-title-input",
        attrs: {
            id: "post-title-input",
            rows: "1",
            placeholder: "Post title",
            "aria-describedby": "title-error",
            maxlength: String(TITLE_MAX + 50)
        }
    });
    titleInput.value = initialTitle;

    const contentInput = el("textarea", {
        className: "studio-content-input",
        attrs: {
            id: "post-content-input",
            rows: "13",
            placeholder: "Write your post here (Markdown supported)...",
            "aria-describedby": "content-error"
        }
    });
    contentInput.value = initialContent;

    const previewPane = el("div", {
        className: "studio-preview",
        attrs: { hidden: true }
    });
    attachCodeCopyHandlers(previewPane);

    const writeTabBtn = el("button", {
        className: "segmented__btn is-active",
        attrs: { type: "button", role: "tab", "aria-selected": "true" },
        text: "Write"
    });
    const previewTabBtn = el("button", {
        className: "segmented__btn",
        attrs: { type: "button", role: "tab", "aria-selected": "false" },
        text: "Preview"
    });

    const secondaryBtn = secondarySubmitLabel
        ? el("button", {
            className: "btn btn--ghost",
            attrs: { type: "button" },
            text: secondarySubmitLabel
        })
        : null;

    const submitBtn = el("button", {
        className: "btn btn--primary",
        attrs: { type: "submit" },
        text: submitLabel
    });

    const cancelLink = el("a", {
        className: "btn btn--ghost",
        attrs: { href: cancelHref },
        text: "Cancel"
    });

    const writeArea = el(
        "div",
        {},
        contentInput,
        el(
            "div",
            { className: "markdown-hints" },
            el("span", { text: "# Heading" }),
            el("span", { text: "**bold**" }),
            el("span", { text: "*italic*" }),
            el("span", { text: "`code`" }),
            el("span", { text: "> quote" }),
            el("span", { text: "[link](url)" })
        )
    );

    function autoGrowTitle() {
        titleInput.style.height = "auto";
        titleInput.style.height = `${titleInput.scrollHeight}px`;
    }

    function updateCounter() {
        const len = titleInput.value.length;
        charCounter.textContent = `${len} / ${TITLE_MAX}`;
        charCounter.classList.remove("is-warn", "is-over");
        if (len > TITLE_MAX) {
            charCounter.classList.add("is-over");
        } else if (len >= 175) {
            charCounter.classList.add("is-warn");
        }
    }

    function isDirty() {
        if (savedClean) return false;
        return titleInput.value !== initialTitle || contentInput.value !== initialContent;
    }

    function clearErrors() {
        bannerSlot.replaceChildren();
        titleError.textContent = "";
        contentError.textContent = "";
        titleInput.classList.remove("has-error");
        contentInput.classList.remove("has-error");
    }

    function showBanner(message) {
        bannerSlot.replaceChildren(
            el(
                "div",
                { className: "alert-banner", attrs: { role: "alert" } },
                createSvg("0 0 24 24", [
                    { tag: "circle", cx: 12, cy: 12, r: 10 },
                    { tag: "line", x1: 12, y1: 8, x2: 12, y2: 12 },
                    { tag: "line", x1: 12, y1: 16, x2: 12.01, y2: 16 }
                ]),
                el("span", { text: message })
            )
        );
    }

    function switchTab(nextTab) {
        activeTab = nextTab;
        const isWrite = nextTab === "write";

        writeTabBtn.classList.toggle("is-active", isWrite);
        writeTabBtn.setAttribute("aria-selected", String(isWrite));
        previewTabBtn.classList.toggle("is-active", !isWrite);
        previewTabBtn.setAttribute("aria-selected", String(!isWrite));

        writeArea.hidden = !isWrite;
        previewPane.hidden = isWrite;

        if (!isWrite) {
            previewPane.replaceChildren();
            const heading = el("h2", {
                className: "studio-preview__title",
                text: titleInput.value.trim() || "Untitled post"
            });
            const proseBody = el("div", { className: "prose" });
            proseBody.innerHTML = renderMarkdown(contentInput.value, {
                emptyText: "Start writing in the editor to preview your post."
            });
            previewPane.append(heading, proseBody);
        }
    }

    writeTabBtn.addEventListener("click", () => switchTab("write"));
    previewTabBtn.addEventListener("click", () => switchTab("preview"));

    titleInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
            event.preventDefault();
            contentInput.focus();
        }
    });

    titleInput.addEventListener("input", () => {
        autoGrowTitle();
        updateCounter();
        if (titleError.textContent) {
            titleError.textContent = "";
            titleInput.classList.remove("has-error");
        }
    });

    contentInput.addEventListener("input", () => {
        if (contentError.textContent) {
            contentError.textContent = "";
            contentInput.classList.remove("has-error");
        }
    });

    async function handleSubmit(handler = onSubmit, activeBtn = submitBtn, busyLabel = submittingLabel, idleLabel = submitLabel) {
        if (submitting) return;
        clearErrors();

        submitting = true;
        submitBtn.disabled = true;
        if (secondaryBtn) secondaryBtn.disabled = true;
        activeBtn.textContent = busyLabel;

        try {
            await handler({
                title: titleInput.value,
                content: contentInput.value
            });
            savedClean = true;
        } catch (err) {
            const fieldErrors = err?.fieldErrors || {};
            if (fieldErrors.title) {
                titleError.textContent = fieldErrors.title;
                titleInput.classList.add("has-error");
            }
            if (fieldErrors.content) {
                contentError.textContent = fieldErrors.content;
                contentInput.classList.add("has-error");
            }

            if (!fieldErrors.title && !fieldErrors.content) {
                showBanner(err?.message || "Could not save post. Please try again.");
            } else if (fieldErrors.title) {
                titleInput.focus();
            } else if (fieldErrors.content) {
                if (activeTab !== "write") switchTab("write");
                contentInput.focus();
            }
        } finally {
            submitting = false;
            submitBtn.disabled = false;
            if (secondaryBtn) secondaryBtn.disabled = false;
            activeBtn.textContent = idleLabel;
        }
    }

    if (secondaryBtn && typeof onSecondarySubmit === "function") {
        secondaryBtn.addEventListener("click", () => {
            handleSubmit(onSecondarySubmit, secondaryBtn, secondarySubmittingLabel, secondarySubmitLabel);
        });
    }

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        handleSubmit();
    });

    function onShortcutKeydown(event) {
        if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
            event.preventDefault();
            handleSubmit();
        }
    }

    function onBeforeUnload(event) {
        if (isDirty()) {
            event.preventDefault();
            event.returnValue = "";
        }
    }

    form.addEventListener("keydown", onShortcutKeydown);
    window.addEventListener("beforeunload", onBeforeUnload);

    if (typeof setBeforeLeave === "function") {
        setBeforeLeave(async () => {
            if (!isDirty()) return true;
            return openConfirmModal({
                title: "Discard unsaved changes?",
                message: "You have unsubmitted edits in this draft. Leaving now will discard them.",
                confirmLabel: "Discard",
                cancelLabel: "Keep writing",
                destructive: true
            });
        });
    }

    form.append(
        el(
            "div",
            { className: "studio-topbar" },
            el("h1", { className: "studio-heading", text: modeLabel }),
            el(
                "div",
                { className: "segmented", attrs: { role: "tablist", "aria-label": "Editor mode" } },
                writeTabBtn,
                previewTabBtn
            )
        ),
        bannerSlot,
        el(
            "div",
            { className: "field" },
            el(
                "div",
                { className: "field__header" },
                el("label", { className: "field__label", attrs: { for: "post-title-input" }, text: "Title" }),
                charCounter
            ),
            titleInput,
            titleError
        ),
        el(
            "div",
            { className: "field" },
            el(
                "div",
                { className: "field__header" },
                el("label", { className: "field__label", attrs: { for: "post-content-input" }, text: "Content" })
            ),
            writeArea,
            previewPane,
            contentError
        ),
        el(
            "div",
            { className: "studio-footer" },
            el("span", { className: "studio-footer__hint", text: "Ctrl / Cmd + Enter to save" }),
            el("div", { className: "studio-footer__actions" }, cancelLink, secondaryBtn, submitBtn)
        )
    );

    container.appendChild(form);
    updateCounter();
    requestAnimationFrame(() => {
        autoGrowTitle();
        titleInput.focus();
    });

    return () => {
        window.removeEventListener("beforeunload", onBeforeUnload);
    };
}
