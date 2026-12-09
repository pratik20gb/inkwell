import { createPost, getPost, updatePost } from "../api/posts.js";
import { mountPostEditor } from "../components/editor.js";
import { showToast } from "../components/toast.js";
import { navigate } from "../router.js";
import { clear, createSvg, el } from "../utils/dom.js";

function buildBackNav(href, label) {
    return el(
        "div",
        { className: "article-nav" },
        el(
            "a",
            { className: "back-link", attrs: { href } },
            createSvg("0 0 24 24", [{ tag: "path", d: "m15 18-6-6 6-6" }]),
            el("span", { text: label })
        )
    );
}

export function renderWriteView(mainContainer, _params, ctx) {
    document.title = "New post — Inkwell";

    const wrapper = el("section", { className: "container view-enter" });
    wrapper.appendChild(buildBackNav("#/", "All posts"));

    const editorHost = el("div");
    wrapper.appendChild(editorHost);

    clear(mainContainer);
    mainContainer.appendChild(wrapper);

    const cleanupEditor = mountPostEditor(editorHost, {
        modeLabel: "New entry",
        submitLabel: "Publish post",
        submittingLabel: "Publishing…",
        cancelHref: "#/",
        setBeforeLeave: ctx.setBeforeLeave,
        onSubmit: async (payload) => {
            const created = await createPost(payload);
            showToast("Post published", { variant: "success" });
            navigate(`#/posts/${created.id}`);
        }
    });

    return () => {
        cleanupEditor?.();
    };
}

export async function renderEditView(mainContainer, [id], ctx) {
    document.title = "Edit post — Inkwell";
    const controller = new AbortController();

    const wrapper = el("section", { className: "container view-enter" });
    const backHref = `#/posts/${encodeURIComponent(String(id))}`;
    wrapper.appendChild(buildBackNav(backHref, "Back to post"));

    const editorHost = el("div");
    editorHost.append(
        el("div", { className: "skeleton-line skeleton-line--title", attrs: { "aria-hidden": "true" } }),
        el("div", { className: "skeleton-line skeleton-line--body", attrs: { "aria-hidden": "true" } })
    );
    wrapper.appendChild(editorHost);

    clear(mainContainer);
    mainContainer.appendChild(wrapper);

    let cleanupEditor = null;

    try {
        const post = await getPost(id, { signal: controller.signal });
        document.title = `Edit: ${post.title} — Inkwell`;
        clear(editorHost);

        cleanupEditor = mountPostEditor(editorHost, {
            modeLabel: `Editing #${post.id}`,
            initialTitle: post.title,
            initialContent: post.content,
            submitLabel: "Save changes",
            submittingLabel: "Saving…",
            cancelHref: `#/posts/${post.id}`,
            setBeforeLeave: ctx.setBeforeLeave,
            onSubmit: async (payload) => {
                const updated = await updatePost(post.id, payload);
                showToast("Changes saved", { variant: "success" });
                navigate(`#/posts/${updated.id}`);
            }
        });
    } catch (err) {
        if (err?.name === "AbortError") return;
        clear(editorHost);
        const isNotFound = err?.status === 404 || err?.status === 400;
        editorHost.appendChild(
            el(
                "div",
                { className: "empty-state" },
                el("h1", {
                    className: "empty-state__title",
                    text: isNotFound ? "Post not found" : "Could not load post for editing"
                }),
                el("p", {
                    className: "empty-state__body",
                    text: isNotFound
                        ? "This entry does not exist or its ID is invalid."
                        : err?.message || "Something went wrong while loading this entry."
                }),
                el("a", {
                    className: "btn btn--primary",
                    attrs: { href: "#/" },
                    text: "Back to journal"
                })
            )
        );
    }

    return () => {
        controller.abort();
        cleanupEditor?.();
    };
}
