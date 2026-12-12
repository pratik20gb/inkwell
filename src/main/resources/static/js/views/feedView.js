import { listMyPosts, listPosts } from "../api/posts.js";
import { getAuthState, isOwner, onAuthChange } from "../components/auth.js";
import { clear, createSvg, el } from "../utils/dom.js";
import { formatOptionalDate, getExcerpt, getReadingStats } from "../utils/text.js";

function renderSkeletons(container) {
    for (let i = 0; i < 4; i++) {
        container.appendChild(
            el(
                "div",
                { className: "skeleton-row", attrs: { "aria-hidden": "true" } },
                el("div", { className: "skeleton-line skeleton-line--meta" }),
                el("div", { className: "skeleton-line skeleton-line--title" }),
                el("div", { className: "skeleton-line skeleton-line--body" }),
                el("div", { className: "skeleton-line skeleton-line--short" })
            )
        );
    }
}

function buildStatusBadge(status) {
    if (!status) return null;
    const isPublished = status === "PUBLISHED";
    return el("span", {
        className: `status-badge ${isPublished ? "status-badge--published" : "status-badge--draft"}`,
        text: isPublished ? "Published" : "Draft"
    });
}

function buildPostRow(post) {
    const stats = getReadingStats(post.content);
    const dateLabel = formatOptionalDate(post.createdAt || post.updatedAt);

    const metaChildren = [];
    const statusBadge = buildStatusBadge(post.status);
    if (statusBadge) {
        metaChildren.push(statusBadge);
    }

    if (dateLabel) {
        metaChildren.push(el("span", { text: dateLabel }));
        metaChildren.push(el("span", { className: "post-row__dot", text: "·" }));
    } else if (post.authorId != null) {
        metaChildren.push(el("span", { text: isOwner(post) ? "By you" : `Author #${post.authorId}` }));
        metaChildren.push(el("span", { className: "post-row__dot", text: "·" }));
    } else {
        metaChildren.push(el("span", { text: `#${post.id}` }));
        metaChildren.push(el("span", { className: "post-row__dot", text: "·" }));
    }

    metaChildren.push(el("span", { text: `${stats.minutes} min read` }));
    metaChildren.push(el("span", { className: "post-row__dot", text: "·" }));
    metaChildren.push(el("span", { text: `${stats.words} words` }));

    const excerpt = getExcerpt(post.content);

    return el(
        "a",
        {
            className: "post-row",
            attrs: { href: `#/posts/${post.id}` }
        },
        el("div", { className: "post-row__meta" }, ...metaChildren),
        el(
            "div",
            { className: "post-row__title-wrap" },
            el("h2", { className: "post-row__title", text: post.title }),
            createSvg(
                "0 0 24 24",
                [
                    { tag: "path", d: "M5 12h14" },
                    { tag: "path", d: "m12 5 7 7-7 7" }
                ],
                "icon post-row__arrow"
            )
        ),
        excerpt ? el("p", { className: "post-row__excerpt", text: excerpt }) : null
    );
}

export async function renderFeedView(mainContainer) {
    document.title = "Inkwell";
    let fetchController = null;
    let disposed = false;

    const wrapper = el("section", { className: "container view-enter" });
    const countBadge = el("span", { className: "feed-count" });
    const searchInput = el("input", {
        className: "search-bar__input",
        attrs: {
            id: "feed-search",
            type: "search",
            placeholder: "Search posts",
            "aria-label": "Search posts",
            autocomplete: "off"
        }
    });
    const clearBtn = el("button", {
        className: "search-bar__clear",
        attrs: { type: "button", "aria-label": "Clear search", hidden: true },
        text: "×"
    });

    // "PUBLISHED" fetches GET /api/posts; "MINE" and "DRAFTS" fetch GET /api/posts/mine
    let activeScope = "PUBLISHED";
    const filterRow = el("div", {
        className: "filter-pills",
        attrs: { role: "tablist", "aria-label": "Post scope" }
    });

    const scopeOptions = [
        { key: "PUBLISHED", label: "Published" },
        { key: "MINE", label: "My posts" },
        { key: "DRAFTS", label: "Drafts" }
    ];

    const scopeButtons = new Map();
    for (const opt of scopeOptions) {
        const btn = el("button", {
            className: `filter-pill${opt.key === activeScope ? " is-active" : ""}`,
            attrs: {
                type: "button",
                role: "tab",
                "aria-selected": String(opt.key === activeScope)
            },
            text: opt.label,
            on: {
                click: () => {
                    if (activeScope === opt.key) return;
                    const previousSource = activeScope === "PUBLISHED" ? "public" : "mine";
                    const nextSource = opt.key === "PUBLISHED" ? "public" : "mine";
                    activeScope = opt.key;
                    syncScopeButtons();
                    if (previousSource !== nextSource) {
                        load();
                    } else {
                        renderList();
                    }
                }
            }
        });
        scopeButtons.set(opt.key, btn);
        filterRow.appendChild(btn);
    }

    function syncScopeButtons() {
        const isAuthed = getAuthState().isAuthenticated;
        filterRow.hidden = !isAuthed;
        for (const [key, b] of scopeButtons.entries()) {
            const isActive = key === activeScope;
            b.classList.toggle("is-active", isActive);
            b.setAttribute("aria-selected", String(isActive));
        }
    }

    const intro = el(
        "div",
        { className: "feed-intro" },
        el(
            "div",
            { className: "feed-intro__top" },
            el("h1", { className: "feed-intro__title", text: "Posts" }),
            countBadge
        ),
        el(
            "div",
            { className: "search-bar" },
            createSvg(
                "0 0 24 24",
                [
                    { tag: "circle", cx: 11, cy: 11, r: 8 },
                    { tag: "path", d: "m21 21-4.3-4.3" }
                ],
                "search-bar__icon"
            ),
            searchInput,
            el(
                "div",
                { className: "search-bar__suffix" },
                clearBtn,
                el("kbd", { className: "search-bar__kbd", text: "/" })
            )
        ),
        filterRow
    );

    const listRegion = el("div", { className: "post-list" });
    wrapper.append(intro, listRegion);
    clear(mainContainer);
    mainContainer.appendChild(wrapper);

    let loadedPosts = [];

    function renderList() {
        clear(listRegion);
        const query = searchInput.value.trim().toLowerCase();
        clearBtn.hidden = !query;

        const scoped = activeScope === "DRAFTS"
            ? loadedPosts.filter((p) => p.status === "DRAFT")
            : loadedPosts;

        const filtered = query
            ? scoped.filter(
                (p) =>
                    p.title.toLowerCase().includes(query) ||
                    p.content.toLowerCase().includes(query)
            )
            : scoped;

        if (scoped.length === 0) {
            countBadge.textContent = "0 posts";
            const emptyTitle = activeScope === "DRAFTS"
                ? "No drafts"
                : activeScope === "MINE"
                    ? "You haven't written any posts yet"
                    : "No published posts yet";
            const emptyBody = activeScope === "DRAFTS"
                ? "Drafts you save will appear here until you publish them."
                : "Write a post using Markdown or plain text.";

            listRegion.appendChild(
                el(
                    "div",
                    { className: "empty-state" },
                    el(
                        "div",
                        { className: "empty-state__icon" },
                        createSvg("0 0 24 24", [
                            { tag: "path", d: "M12 20h9" },
                            { tag: "path", d: "M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z" }
                        ])
                    ),
                    el("h2", { className: "empty-state__title", text: emptyTitle }),
                    el("p", { className: "empty-state__body", text: emptyBody }),
                    el("a", {
                        className: "btn btn--primary",
                        attrs: { href: "#/write" },
                        text: "Write a post"
                    })
                )
            );
            return;
        }

        if (filtered.length === 0) {
            countBadge.textContent = `0 of ${scoped.length} posts`;
            listRegion.appendChild(
                el(
                    "div",
                    { className: "empty-state" },
                    el("h2", { className: "empty-state__title", text: "No matching posts" }),
                    el("p", {
                        className: "empty-state__body",
                        text: `No posts match "${searchInput.value.trim()}".`
                    }),
                    el("button", {
                        className: "btn btn--ghost",
                        attrs: { type: "button" },
                        text: "Clear search",
                        on: {
                            click: () => {
                                searchInput.value = "";
                                renderList();
                                searchInput.focus();
                            }
                        }
                    })
                )
            );
            return;
        }

        countBadge.textContent = query
            ? `${filtered.length} of ${scoped.length} posts`
            : `${scoped.length} ${scoped.length === 1 ? "post" : "posts"}`;

        for (const post of filtered) {
            listRegion.appendChild(buildPostRow(post));
        }
    }

    async function load() {
        fetchController?.abort();
        fetchController = new AbortController();
        const { signal } = fetchController;

        clear(listRegion);
        renderSkeletons(listRegion);

        try {
            const posts = activeScope === "PUBLISHED"
                ? await listPosts({ signal })
                : await listMyPosts({ signal });
            if (disposed || signal.aborted) return;
            loadedPosts = Array.isArray(posts) ? [...posts].sort((a, b) => b.id - a.id) : [];
            renderList();
        } catch (err) {
            if (disposed || err?.name === "AbortError") return;
            clear(listRegion);
            countBadge.textContent = "";
            listRegion.appendChild(
                el(
                    "div",
                    { className: "empty-state" },
                    el("h2", { className: "empty-state__title", text: "Could not load posts" }),
                    el("p", {
                        className: "empty-state__body",
                        text: err?.message || "An unexpected error occurred while contacting the server."
                    }),
                    el("button", {
                        className: "btn btn--primary",
                        attrs: { type: "button" },
                        text: "Retry",
                        on: { click: load }
                    })
                )
            );
        }
    }

    const unsubscribeAuth = onAuthChange(({ isAuthenticated }) => {
        if (!isAuthenticated && activeScope !== "PUBLISHED") {
            activeScope = "PUBLISHED";
            syncScopeButtons();
            load();
            return;
        }
        syncScopeButtons();
        if (loadedPosts.length > 0) {
            renderList();
        }
    });

    searchInput.addEventListener("input", renderList);
    clearBtn.addEventListener("click", () => {
        searchInput.value = "";
        renderList();
        searchInput.focus();
    });

    syncScopeButtons();
    load();

    return () => {
        disposed = true;
        fetchController?.abort();
        unsubscribeAuth();
    };
}
