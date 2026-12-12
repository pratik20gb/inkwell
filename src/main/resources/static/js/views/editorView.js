import { createPost, getPost, publishPost, updatePost } from "../api/posts.js";
import { getAuthState, isOwner } from "../components/auth.js";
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

function renderSignInRequired(container, nextRoute, heading, body) {
    const encodedNext = encodeURIComponent(nextRoute);
    container.appendChild(
        el(
            "div",
            { className: "empty-state" },
            el(
                "div",
                { className: "empty-state__icon" },
                createSvg("0 0 24 24", [
                    { tag: "rect", x: 3, y: 11, width: 18, height: 11, rx: 2, ry: 2 },
                    { tag: "path", d: "M7 11V7a5 5 0 0 1 10 0v4" }
                ])
            ),
            el("h1", { className: "empty-state__title", text: heading }),
            el("p", { className: "empty-state__body", text: body }),
            el(
                "div",
                { className: "empty-state__actions" },
                el("a", {
                    className: "btn btn--primary",
                    attrs: { href: `#/login?next=${encodedNext}` },
                    text: "Sign in"
                }),
                el("a", {
                    className: "btn btn--ghost",
                    attrs: { href: `#/register?next=${encodedNext}` },
                    text: "Create account"
                })
            )
        )
    );
}

export function renderWriteView(mainContainer, _params, ctx) {
    document.title = "New post | Inkwell";

    const wrapper = el("section", { className: "container view-enter" });
    wrapper.appendChild(buildBackNav("#/", "All posts"));

    const editorHost = el("div");
    wrapper.appendChild(editorHost);

    clear(mainContainer);
    mainContainer.appendChild(wrapper);

    if (!getAuthState().isAuthenticated) {
        renderSignInRequired(
            editorHost,
            "#/write",
            "Sign in to write",
            "Sign in to create posts."
        );
        return () => {};
    }

    const cleanupEditor = mountPostEditor(editorHost, {
        modeLabel: "New post",
        submitLabel: "Publish",
        submittingLabel: "Publishing...",
        secondarySubmitLabel: "Save draft",
        secondarySubmittingLabel: "Saving...",
        cancelHref: "#/",
        setBeforeLeave: ctx.setBeforeLeave,
        onSecondarySubmit: async (payload) => {
            const created = await createPost(payload);
            showToast("Draft saved", { variant: "success" });
            navigate(`#/posts/${created.id}`);
        },
        onSubmit: async (payload) => {
            const created = await createPost(payload);
            try {
                await publishPost(created.id);
                showToast("Post published", { variant: "success" });
            } catch {
                showToast("Draft saved, but publishing failed.", { variant: "error" });
            }
            navigate(`#/posts/${created.id}`);
        }
    });

    return () => {
        cleanupEditor?.();
    };
}

export async function renderEditView(mainContainer, [id], ctx) {
    document.title = "Edit post | Inkwell";
    const controller = new AbortController();

    const wrapper = el("section", { className: "container view-enter" });
    const safeId = encodeURIComponent(String(id));
    const backHref = `#/posts/${safeId}`;
    wrapper.appendChild(buildBackNav(backHref, "Back to post"));

    const editorHost = el("div");
    wrapper.appendChild(editorHost);

    clear(mainContainer);
    mainContainer.appendChild(wrapper);

    if (!getAuthState().isAuthenticated) {
        renderSignInRequired(
            editorHost,
            `#/posts/${safeId}/edit`,
            "Sign in to edit",
            "You need to be signed in as the author to edit this post."
        );
        return () => {};
    }

    editorHost.append(
        el("div", { className: "skeleton-line skeleton-line--title", attrs: { "aria-hidden": "true" } }),
        el("div", { className: "skeleton-line skeleton-line--body", attrs: { "aria-hidden": "true" } })
    );

    let cleanupEditor = null;

    try {
        const post = await getPost(id, { signal: controller.signal });
        if (!isOwner(post)) {
            clear(editorHost);
            editorHost.appendChild(
                el(
                    "div",
                    { className: "empty-state" },
                    el("h1", { className: "empty-state__title", text: "You can’t edit this post" }),
                    el("p", {
                        className: "empty-state__body",
                        text: "Only the author of this entry can modify or delete it."
                    }),
                    el("a", {
                        className: "btn btn--primary",
                        attrs: { href: `#/posts/${post.id}` },
                        text: "Back to post"
                    })
                )
            );
            return () => controller.abort();
        }

        document.title = `Edit: ${post.title} | Inkwell`;
        clear(editorHost);

        const statusLabel = post.status === "PUBLISHED" ? "Published" : "Draft";
        cleanupEditor = mountPostEditor(editorHost, {
            modeLabel: `Editing #${post.id} (${statusLabel})`,
            initialTitle: post.title,
            initialContent: post.content,
            submitLabel: "Save changes",
            submittingLabel: "Saving...",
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
                    text: "Back to posts"
                })
            )
        );
    }

    return () => {
        controller.abort();
        cleanupEditor?.();
    };
}
