import { deletePost, getPost, publishPost, unpublishPost } from "../api/posts.js";
import { isOwner, onAuthChange } from "../components/auth.js";
import { openConfirmModal } from "../components/modal.js";
import { showToast } from "../components/toast.js";
import { navigate } from "../router.js";
import { clear, createSvg, el } from "../utils/dom.js";
import { attachCodeCopyHandlers, renderMarkdown } from "../utils/markdown.js";
import { formatOptionalDate, getReadingStats } from "../utils/text.js";

function renderReaderSkeleton(container) {
    container.append(
        el(
            "div",
            { className: "article-header", attrs: { "aria-hidden": "true" } },
            el("div", { className: "skeleton-line skeleton-line--meta" }),
            el("div", { className: "skeleton-line skeleton-line--title" })
        ),
        el("div", { className: "skeleton-line skeleton-line--body", attrs: { "aria-hidden": "true" } }),
        el("div", { className: "skeleton-line skeleton-line--body", attrs: { "aria-hidden": "true" } }),
        el("div", { className: "skeleton-line skeleton-line--short", attrs: { "aria-hidden": "true" } })
    );
}

function buildStatusBadge(status) {
    if (!status) return null;
    const isPublished = status === "PUBLISHED";
    return el("span", {
        className: `status-badge ${isPublished ? "status-badge--published" : "status-badge--draft"}`,
        text: isPublished ? "Published" : "Draft"
    });
}

export async function renderPostView(mainContainer, [id]) {
    const controller = new AbortController();
    const progressEl = document.getElementById("reading-progress");

    const wrapper = el("div", { className: "container view-enter" });

    const navBar = el(
        "div",
        { className: "article-nav" },
        el(
            "a",
            { className: "back-link", attrs: { href: "#/" } },
            createSvg("0 0 24 24", [
                { tag: "path", d: "m15 18-6-6 6-6" }
            ]),
            el("span", { text: "All posts" })
        )
    );

    const actionsSlot = el("div", { className: "article-actions" });
    navBar.appendChild(actionsSlot);

    const contentRegion = el("div");
    renderReaderSkeleton(contentRegion);

    wrapper.append(navBar, contentRegion);
    clear(mainContainer);
    mainContainer.appendChild(wrapper);

    let unsubscribeAuth = null;

    function updateProgress() {
        if (!progressEl) return;
        const scrollable = document.documentElement.scrollHeight - window.innerHeight;
        if (scrollable <= 0) {
            progressEl.classList.remove("is-active");
            progressEl.style.width = "0%";
            return;
        }
        const ratio = Math.min(1, Math.max(0, window.scrollY / scrollable));
        progressEl.classList.add("is-active");
        progressEl.style.width = `${(ratio * 100).toFixed(1)}%`;
    }

    function renderMeta(post) {
        const stats = getReadingStats(post.content);
        const dateLabel = formatOptionalDate(post.createdAt || post.updatedAt);

        const metaChildren = [];
        const statusBadge = buildStatusBadge(post.status);
        if (statusBadge) {
            metaChildren.push(statusBadge);
        }

        if (dateLabel) {
            metaChildren.push(el("span", { text: dateLabel }));
            metaChildren.push(el("span", { text: "·" }));
        } else if (post.authorId != null) {
            metaChildren.push(el("span", { text: isOwner(post) ? "By you" : `Author #${post.authorId}` }));
            metaChildren.push(el("span", { text: "·" }));
        } else {
            metaChildren.push(el("span", { text: `#${post.id}` }));
            metaChildren.push(el("span", { text: "·" }));
        }

        metaChildren.push(el("span", { text: `${stats.minutes} min read` }));
        metaChildren.push(el("span", { text: "·" }));
        metaChildren.push(el("span", { text: `${stats.words} words` }));
        return el("div", { className: "article-header__meta" }, ...metaChildren);
    }

    try {
        let post = await getPost(id, { signal: controller.signal });
        document.title = `${post.title} | Inkwell`;

        let metaEl = renderMeta(post);

        function refreshHeaderAndActions() {
            const nextMeta = renderMeta(post);
            metaEl.replaceWith(nextMeta);
            metaEl = nextMeta;
            renderActionsFor(post);
        }

        function renderActionsFor(current) {
            clear(actionsSlot);
            if (!isOwner(current)) return;

            const isPublished = current.status === "PUBLISHED";
            const statusBtn = el(
                "button",
                {
                    className: isPublished ? "btn btn--ghost btn--sm" : "btn btn--primary btn--sm",
                    attrs: { type: "button" },
                    text: isPublished ? "Unpublish" : "Publish",
                    on: {
                        click: async () => {
                            statusBtn.disabled = true;
                            statusBtn.textContent = isPublished ? "Unpublishing..." : "Publishing...";
                            try {
                                const updated = isPublished
                                    ? await unpublishPost(current.id)
                                    : await publishPost(current.id);
                                post = updated;
                                showToast(
                                    isPublished ? "Moved to drafts" : "Post published",
                                    { variant: "success" }
                                );
                                refreshHeaderAndActions();
                            } catch (err) {
                                showToast(
                                    err?.message || (isPublished ? "Could not unpublish post" : "Could not publish post"),
                                    { variant: "error" }
                                );
                                statusBtn.disabled = false;
                                statusBtn.textContent = isPublished ? "Unpublish" : "Publish";
                            }
                        }
                    }
                }
            );

            const editLink = el(
                "a",
                {
                    className: "btn btn--ghost btn--sm",
                    attrs: { href: `#/posts/${current.id}/edit` }
                },
                createSvg("0 0 24 24", [
                    { tag: "path", d: "M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" }
                ]),
                el("span", { text: "Edit" })
            );

            const deleteBtn = el(
                "button",
                {
                    className: "btn btn--danger btn--sm",
                    attrs: { type: "button" },
                    on: {
                        click: async () => {
                            await openConfirmModal({
                                title: "Delete this post?",
                                message: `"${current.title}" will be permanently deleted and cannot be recovered.`,
                                confirmLabel: "Delete post",
                                pendingLabel: "Deleting...",
                                destructive: true,
                                onConfirm: async () => {
                                    try {
                                        await deletePost(current.id);
                                        showToast("Post deleted", { variant: "success" });
                                        navigate("#/");
                                    } catch (err) {
                                        showToast(err?.message || "Could not delete post", { variant: "error" });
                                        throw err;
                                    }
                                }
                            });
                        }
                    }
                },
                createSvg("0 0 24 24", [
                    { tag: "path", d: "M3 6h18" },
                    { tag: "path", d: "M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" },
                    { tag: "path", d: "M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" }
                ]),
                el("span", { text: "Delete" })
            );

            actionsSlot.append(statusBtn, editLink, deleteBtn);
        }

        renderActionsFor(post);

        const proseContainer = el("div", { className: "prose" });
        proseContainer.innerHTML = renderMarkdown(post.content, {
            emptyText: "This post has no content."
        });
        attachCodeCopyHandlers(proseContainer);

        const headerEl = el(
            "header",
            { className: "article-header" },
            metaEl,
            el("h1", { className: "article-header__title", text: post.title })
        );

        const article = el("article", {}, headerEl, proseContainer);

        clear(contentRegion);
        contentRegion.appendChild(article);

        unsubscribeAuth = onAuthChange(() => {
            if (!isOwner(post) && post.status === "DRAFT") {
                navigate("#/");
                return;
            }
            refreshHeaderAndActions();
        });

        window.addEventListener("scroll", updateProgress, { passive: true });
        requestAnimationFrame(updateProgress);
    } catch (err) {
        if (err?.name === "AbortError") return;
        document.title = "Post not found | Inkwell";
        clear(contentRegion);

        const isNotFound = err?.status === 404 || err?.status === 400;
        contentRegion.appendChild(
            el(
                "div",
                { className: "empty-state" },
                el("h1", {
                    className: "empty-state__title",
                    text: isNotFound ? "Post not found" : "Unable to load post"
                }),
                el("p", {
                    className: "empty-state__body",
                    text: isNotFound
                        ? "This post may have been deleted or the ID is invalid."
                        : err?.message || "Something went wrong while fetching this post."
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
        unsubscribeAuth?.();
        window.removeEventListener("scroll", updateProgress);
        if (progressEl) {
            progressEl.classList.remove("is-active");
            progressEl.style.width = "0%";
        }
    };
}
