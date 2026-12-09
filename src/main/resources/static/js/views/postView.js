import { deletePost, getPost } from "../api/posts.js";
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

    const contentRegion = el("div");
    renderReaderSkeleton(contentRegion);

    wrapper.append(navBar, contentRegion);
    clear(mainContainer);
    mainContainer.appendChild(wrapper);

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

    try {
        const post = await getPost(id, { signal: controller.signal });
        document.title = `${post.title} — Inkwell`;

        const stats = getReadingStats(post.content);
        const dateLabel = formatOptionalDate(post.createdAt || post.updatedAt);

        const editLink = el(
            "a",
            {
                className: "btn btn--ghost btn--sm",
                attrs: { href: `#/posts/${post.id}/edit` }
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
                            message: `"${post.title}" will be permanently deleted and cannot be recovered.`,
                            confirmLabel: "Delete post",
                            pendingLabel: "Deleting…",
                            destructive: true,
                            onConfirm: async () => {
                                try {
                                    await deletePost(post.id);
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

        navBar.appendChild(el("div", { className: "article-actions" }, editLink, deleteBtn));

        const metaChildren = [];
        if (dateLabel) {
            metaChildren.push(el("span", { text: dateLabel }));
            metaChildren.push(el("span", { text: "·" }));
        } else {
            metaChildren.push(el("span", { text: `Entry #${post.id}` }));
            metaChildren.push(el("span", { text: "·" }));
        }
        metaChildren.push(el("span", { text: `${stats.minutes} min read` }));
        metaChildren.push(el("span", { text: "·" }));
        metaChildren.push(el("span", { text: `${stats.words} words` }));

        const proseContainer = el("div", { className: "prose" });
        proseContainer.innerHTML = renderMarkdown(post.content, {
            emptyText: "This post has no content."
        });
        attachCodeCopyHandlers(proseContainer);

        const article = el(
            "article",
            {},
            el(
                "header",
                { className: "article-header" },
                el("div", { className: "article-header__meta" }, ...metaChildren),
                el("h1", { className: "article-header__title", text: post.title })
            ),
            proseContainer
        );

        clear(contentRegion);
        contentRegion.appendChild(article);

        window.addEventListener("scroll", updateProgress, { passive: true });
        requestAnimationFrame(updateProgress);
    } catch (err) {
        if (err?.name === "AbortError") return;
        document.title = "Post not found — Inkwell";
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
                        ? "This entry may have been deleted or the URL identifier is invalid."
                        : err?.message || "Something went wrong while fetching this post."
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
        window.removeEventListener("scroll", updateProgress);
        if (progressEl) {
            progressEl.classList.remove("is-active");
            progressEl.style.width = "0%";
        }
    };
}
