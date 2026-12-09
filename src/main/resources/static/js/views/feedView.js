import { listPosts } from "../api/posts.js";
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

function buildPostRow(post) {
    const stats = getReadingStats(post.content);
    const dateLabel = formatOptionalDate(post.createdAt || post.updatedAt);

    const metaChildren = [];
    if (dateLabel) {
        metaChildren.push(el("span", { text: dateLabel }));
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
    document.title = "Inkwell — Journal";
    const controller = new AbortController();

    const wrapper = el("section", { className: "container view-enter" });
    const countBadge = el("span", { className: "feed-count" });
    const searchInput = el("input", {
        className: "search-bar__input",
        attrs: {
            id: "feed-search",
            type: "search",
            placeholder: "Search entries…",
            "aria-label": "Search entries",
            autocomplete: "off"
        }
    });
    const clearBtn = el("button", {
        className: "search-bar__clear",
        attrs: { type: "button", "aria-label": "Clear search", hidden: true },
        text: "×"
    });

    const intro = el(
        "div",
        { className: "feed-intro" },
        el(
            "div",
            { className: "feed-intro__top" },
            el(
                "div",
                {},
                el("h1", { className: "feed-intro__title", text: "Journal" }),
                el("p", {
                    className: "feed-intro__subtitle",
                    text: "Notes, essays, and drafts stored in Inkwell."
                })
            ),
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
        )
    );

    const listRegion = el("div", { className: "post-list" });
    renderSkeletons(listRegion);

    wrapper.append(intro, listRegion);
    clear(mainContainer);
    mainContainer.appendChild(wrapper);

    let allPosts = [];

    function renderList() {
        clear(listRegion);
        const query = searchInput.value.trim().toLowerCase();
        clearBtn.hidden = !query;

        const filtered = query
            ? allPosts.filter(
                (p) =>
                    p.title.toLowerCase().includes(query) ||
                    p.content.toLowerCase().includes(query)
            )
            : allPosts;

        if (allPosts.length === 0) {
            countBadge.textContent = "0 entries";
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
                    el("h2", { className: "empty-state__title", text: "Your journal is empty" }),
                    el("p", {
                        className: "empty-state__body",
                        text: "Start with a short note or essay. Inkwell supports clean Markdown formatting."
                    }),
                    el("a", {
                        className: "btn btn--primary",
                        attrs: { href: "#/write" },
                        text: "Write your first post"
                    })
                )
            );
            return;
        }

        if (filtered.length === 0) {
            countBadge.textContent = `0 of ${allPosts.length} entries`;
            listRegion.appendChild(
                el(
                    "div",
                    { className: "empty-state" },
                    el("h2", { className: "empty-state__title", text: "No matching entries" }),
                    el("p", {
                        className: "empty-state__body",
                        text: `Nothing in your journal matches "${searchInput.value.trim()}".`
                    }),
                    el("button", {
                        className: "btn btn--ghost",
                        attrs: { type: "button" },
                        text: "Clear filter",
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
            ? `${filtered.length} of ${allPosts.length} entries`
            : `${allPosts.length} ${allPosts.length === 1 ? "entry" : "entries"}`;

        for (const post of filtered) {
            listRegion.appendChild(buildPostRow(post));
        }
    }

    async function load() {
        clear(listRegion);
        renderSkeletons(listRegion);
        try {
            const posts = await listPosts({ signal: controller.signal });
            // Show newest IDs first in the reading feed for a natural journal order
            allPosts = Array.isArray(posts) ? [...posts].sort((a, b) => b.id - a.id) : [];
            renderList();
        } catch (err) {
            if (err?.name === "AbortError") return;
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

    searchInput.addEventListener("input", renderList);
    clearBtn.addEventListener("click", () => {
        searchInput.value = "";
        renderList();
        searchInput.focus();
    });

    load();

    return () => {
        controller.abort();
    };
}
