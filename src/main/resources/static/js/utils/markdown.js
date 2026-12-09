/**
 * Zero-dependency, XSS-safe Markdown renderer.
 * Escapes all raw HTML before formatting Markdown tokens and allowlists URL schemes.
 */

const CODE_BLOCK_TOKEN = "\u0000CB_";
const INLINE_CODE_TOKEN = "\u0001IC_";
const INLINE_EL_TOKEN = "\u0001EL_";

const HTML_ESCAPE_MAP = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
};

export function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

function unescapeAmpersand(str) {
    return String(str).replace(/&amp;/g, "&");
}

/**
 * Validates URLs against an explicit safe scheme allowlist to block javascript:/data: XSS.
 */
export function sanitizeUrl(rawUrl, { allowMailto = true } = {}) {
    if (!rawUrl) return null;
    const cleaned = String(rawUrl)
        .replace(/[\u0000-\u0020\u007F]/g, "")
        .trim();

    if (!cleaned) return null;

    // Allow safe relative paths and in-page anchors, but block protocol-relative "//evil.com"
    if (cleaned.startsWith("#")) return cleaned;
    if (cleaned.startsWith("/") && !cleaned.startsWith("//")) return cleaned;

    try {
        const parsed = new URL(cleaned);
        if (parsed.protocol === "http:" || parsed.protocol === "https:") {
            return cleaned;
        }
        if (allowMailto && parsed.protocol === "mailto:") {
            return cleaned;
        }
        return null;
    } catch {
        return null;
    }
}

function formatEmphasis(escapedText) {
    return escapedText
        .replace(/~~([^~\n]+?)~~/g, "<del>$1</del>")
        .replace(/\*\*([^\n*](?:[^\n]*?[^\n*])?)\*\*/g, "<strong>$1</strong>")
        .replace(/__([^\n_](?:[^\n]*?[^\n_])?)__/g, "<strong>$1</strong>")
        .replace(/(^|[^\w*])\*([^\s*\n](?:[^\n]*?[^\s*\n])?)\*(?!\*)/g, "$1<em>$2</em>")
        .replace(/(^|[^\w_])_([^\s_\n](?:[^\n]*?[^\s_\n])?)_(?!_)/g, "$1<em>$2</em>");
}

export function renderInline(rawText) {
    const cleanInput = String(rawText).replace(/[\u0000\u0001]/g, "");
    const inlineCodes = [];
    const protectedElements = [];

    // 1. Extract inline code spans first so Markdown inside backticks isn't parsed
    const withCodeTokens = cleanInput.replace(/(`+)([^`\n]+?)\1/g, (_, _ticks, code) => {
        const idx = inlineCodes.length;
        inlineCodes.push(`<code>${escapeHtml(code.trim())}</code>`);
        return `${INLINE_CODE_TOKEN}${idx}\u0001`;
    });

    // 2. Escape all raw HTML
    let escaped = escapeHtml(withCodeTokens);

    // 3. Extract Markdown images ![alt](url) before links
    escaped = escaped.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, rawUrl) => {
        const safeUrl = sanitizeUrl(unescapeAmpersand(rawUrl), { allowMailto: false });
        const idx = protectedElements.length;
        if (safeUrl) {
            protectedElements.push(
                `<img src="${escapeHtml(safeUrl)}" alt="${alt}" loading="lazy">`
            );
        } else {
            protectedElements.push(`[image: ${alt}]`);
        }
        return `${INLINE_EL_TOKEN}${idx}\u0001`;
    });

    // 4. Extract Markdown links [label](url) so underscores in URLs are never italicized
    escaped = escaped.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, rawUrl) => {
        const safeUrl = sanitizeUrl(unescapeAmpersand(rawUrl), { allowMailto: true });
        const idx = protectedElements.length;
        const formattedLabel = formatEmphasis(label);

        if (safeUrl) {
            const isExternal = /^https?:\/\//i.test(safeUrl);
            const targetAttrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : "";
            protectedElements.push(
                `<a href="${escapeHtml(safeUrl)}"${targetAttrs}>${formattedLabel}</a>`
            );
        } else {
            protectedElements.push(formattedLabel);
        }
        return `${INLINE_EL_TOKEN}${idx}\u0001`;
    });

    // 5. Apply emphasis to remaining text
    let formatted = formatEmphasis(escaped);

    // 6. Restore protected links/images and inline code tokens
    formatted = formatted.replace(/\u0001EL_(\d+)\u0001/g, (_, idx) => protectedElements[Number(idx)] ?? "");
    formatted = formatted.replace(/\u0001IC_(\d+)\u0001/g, (_, idx) => inlineCodes[Number(idx)] ?? "");

    return formatted;
}

function extractFencedCodeBlocks(lines) {
    const outputLines = [];
    const codeBlocks = [];

    let inFence = false;
    let fenceChar = "";
    let fenceLen = 0;
    let fenceLang = "";
    let buffer = [];

    for (const line of lines) {
        if (!inFence) {
            const openMatch = line.match(/^\s*(`{3,}|~{3,})(.*)$/);
            if (openMatch) {
                inFence = true;
                fenceChar = openMatch[1][0];
                fenceLen = openMatch[1].length;
                fenceLang = openMatch[2].trim().split(/\s+/)[0] || "";
                buffer = [];
                continue;
            }
            outputLines.push(line);
        } else {
            const trimmed = line.trim();
            const isClosing =
                trimmed.length >= fenceLen &&
                [...trimmed].every((c) => c === fenceChar);

            if (isClosing) {
                const idx = codeBlocks.length;
                codeBlocks.push({ lang: fenceLang, code: buffer.join("\n") });
                outputLines.push(`${CODE_BLOCK_TOKEN}${idx}\u0000`);
                inFence = false;
            } else {
                buffer.push(line);
            }
        }
    }

    if (inFence) {
        const idx = codeBlocks.length;
        codeBlocks.push({ lang: fenceLang, code: buffer.join("\n") });
        outputLines.push(`${CODE_BLOCK_TOKEN}${idx}\u0000`);
    }

    return { lines: outputLines, codeBlocks };
}

function renderCodeBlock({ lang, code }) {
    const safeLang = escapeHtml(lang || "text");
    const safeCode = escapeHtml(code);
    return (
        `<div class="code-block">` +
        `<div class="code-block__header">` +
        `<span class="code-block__lang">${safeLang}</span>` +
        `<button type="button" class="code-block__copy" data-copy-code>Copy</button>` +
        `</div>` +
        `<pre><code>${safeCode}</code></pre>` +
        `</div>`
    );
}

function isHorizontalRule(line) {
    return /^\s*(?:(?:-\s*){3,}|(?:\*\s*){3,}|(?:_\s*){3,})$/.test(line);
}

function isTableSeparator(line) {
    return /^\s*\|?(?:\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/.test(line);
}

function splitTableRow(line) {
    return line
        .trim()
        .replace(/^\|/, "")
        .replace(/\|$/, "")
        .split("|")
        .map((cell) => cell.trim());
}

function isBlockBoundary(line, nextLine) {
    if (!line.trim()) return true;
    if (/^\u0000CB_\d+\u0000$/.test(line.trim())) return true;
    if (/^\s{0,3}#{1,6}\s+/.test(line)) return true;
    if (isHorizontalRule(line)) return true;
    if (/^\s{0,3}>\s?/.test(line)) return true;
    if (/^\s*[-*+]\s+/.test(line)) return true;
    if (/^\s*\d+[.)]\s+/.test(line)) return true;
    if (line.includes("|") && nextLine && isTableSeparator(nextLine)) return true;
    return false;
}

export function renderMarkdown(source, { emptyText = "" } = {}) {
    const normalized = String(source ?? "")
        .replace(/[\u0000\u0001]/g, "")
        .replace(/\r\n?/g, "\n");

    if (!normalized.trim()) {
        return emptyText ? `<p class="prose__empty">${escapeHtml(emptyText)}</p>` : "";
    }

    const { lines, codeBlocks } = extractFencedCodeBlocks(normalized.split("\n"));
    const htmlParts = [];
    let i = 0;

    while (i < lines.length) {
        const line = lines[i];
        const trimmed = line.trim();

        if (!trimmed) {
            i += 1;
            continue;
        }

        // Code block placeholder
        const cbMatch = trimmed.match(/^\u0000CB_(\d+)\u0000$/);
        if (cbMatch) {
            htmlParts.push(renderCodeBlock(codeBlocks[Number(cbMatch[1])]));
            i += 1;
            continue;
        }

        // Heading (# -> h2 .. ###### -> h6 so page title stays the sole h1)
        const headingMatch = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*$/);
        if (headingMatch) {
            const level = Math.min(6, headingMatch[1].length + 1);
            htmlParts.push(`<h${level}>${renderInline(headingMatch[2])}</h${level}>`);
            i += 1;
            continue;
        }

        // Horizontal rule
        if (isHorizontalRule(line)) {
            htmlParts.push("<hr>");
            i += 1;
            continue;
        }

        // Table
        if (line.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
            const headers = splitTableRow(line);
            i += 2;
            const bodyRows = [];
            while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
                bodyRows.push(splitTableRow(lines[i]));
                i += 1;
            }
            const thead = `<thead><tr>${headers.map((h) => `<th>${renderInline(h)}</th>`).join("")}</tr></thead>`;
            const tbody = bodyRows.length
                ? `<tbody>${bodyRows.map((row) => `<tr>${headers.map((_, col) => `<td>${renderInline(row[col] || "")}</td>`).join("")}</tr>`).join("")}</tbody>`
                : "";
            htmlParts.push(`<div class="table-wrap"><table>${thead}${tbody}</table></div>`);
            continue;
        }

        // Blockquote
        if (/^\s{0,3}>\s?/.test(line)) {
            const quoteLines = [];
            while (i < lines.length && /^\s{0,3}>\s?/.test(lines[i])) {
                quoteLines.push(lines[i].replace(/^\s{0,3}>\s?/, ""));
                i += 1;
            }
            const inner = renderMarkdown(quoteLines.join("\n"));
            htmlParts.push(`<blockquote>${inner}</blockquote>`);
            continue;
        }

        // Unordered list (including task list items)
        if (/^\s*[-*+]\s+/.test(line)) {
            const items = [];
            while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
                const rawItem = lines[i].replace(/^\s*[-*+]\s+/, "");
                const taskMatch = rawItem.match(/^\[([ xX])\]\s+(.*)$/);
                if (taskMatch) {
                    const checked = taskMatch[1].toLowerCase() === "x";
                    const mark = checked ? "✓" : "";
                    const cls = checked ? "task-box is-checked" : "task-box";
                    items.push(
                        `<li class="task-item"><span class="${cls}" aria-hidden="true">${mark}</span><span>${renderInline(taskMatch[2])}</span></li>`
                    );
                } else {
                    items.push(`<li>${renderInline(rawItem)}</li>`);
                }
                i += 1;
            }
            htmlParts.push(`<ul>${items.join("")}</ul>`);
            continue;
        }

        // Ordered list
        if (/^\s*\d+[.)]\s+/.test(line)) {
            const items = [];
            while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
                const rawItem = lines[i].replace(/^\s*\d+[.)]\s+/, "");
                items.push(`<li>${renderInline(rawItem)}</li>`);
                i += 1;
            }
            htmlParts.push(`<ol>${items.join("")}</ol>`);
            continue;
        }

        // Paragraph
        const paraLines = [];
        while (i < lines.length && !isBlockBoundary(lines[i], lines[i + 1])) {
            paraLines.push(lines[i]);
            i += 1;
        }
        const joined = paraLines
            .map((part, idx) => {
                if (idx < paraLines.length - 1 && (/\s{2}$/.test(part) || /\\$/.test(part))) {
                    return `${renderInline(part.replace(/(?:\s{2}|\\)$/, ""))}<br>`;
                }
                return renderInline(part.trim());
            })
            .join(" ");
        htmlParts.push(`<p>${joined}</p>`);
    }

    return htmlParts.join("\n");
}

/**
 * Attaches delegated copy-to-clipboard behavior for code blocks inside a container.
 */
export function attachCodeCopyHandlers(container) {
    if (!container || container.dataset.copyBound === "true") return;
    container.dataset.copyBound = "true";

    container.addEventListener("click", async (event) => {
        const button = event.target.closest("[data-copy-code]");
        if (!button) return;

        const block = button.closest(".code-block");
        const codeEl = block?.querySelector("pre code");
        if (!codeEl) return;

        try {
            await navigator.clipboard.writeText(codeEl.textContent || "");
            button.textContent = "Copied";
            setTimeout(() => {
                button.textContent = "Copy";
            }, 1500);
        } catch {
            button.textContent = "Copy failed";
        }
    });
}
