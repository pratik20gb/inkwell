/**
 * Text utilities for plain-text excerpts, reading time, and optional timestamps.
 */

export function stripMarkdown(source) {
    if (!source) return "";
    return String(source)
        .replace(/```[\s\S]*?```/g, " ")
        .replace(/~~~[\s\S]*?~~~/g, " ")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/^\s{0,3}#{1,6}\s+/gm, "")
        .replace(/^\s{0,3}>\s?/gm, "")
        .replace(/^\s*[-*+]\s+(?:\[[ xX]\]\s+)?/gm, "")
        .replace(/^\s*\d+[.)]\s+/gm, "")
        .replace(/(\*\*|__|\*|_|~~)/g, "")
        .replace(/\|/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

export function getExcerpt(content, maxLength = 175) {
    const plain = stripMarkdown(content);
    if (!plain) return "";
    if (plain.length <= maxLength) return plain;

    const slice = plain.slice(0, maxLength);
    const lastSpace = slice.lastIndexOf(" ");
    const cutoff = lastSpace > maxLength * 0.6 ? lastSpace : maxLength;
    return slice.slice(0, cutoff).trimEnd() + "…";
}

export function getReadingStats(content) {
    const plain = stripMarkdown(content);
    if (!plain) {
        return { words: 0, minutes: 1 };
    }
    const words = plain.split(/\s+/).filter(Boolean).length;
    const minutes = Math.max(1, Math.ceil(words / 220));
    return { words, minutes };
}

/**
 * Formats an ISO timestamp if present on the Post DTO (gracefully returns "" when omitted).
 */
export function formatOptionalDate(isoString) {
    if (!isoString) return "";
    const parsed = new Date(isoString);
    if (Number.isNaN(parsed.getTime())) return "";
    return new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric"
    }).format(parsed);
}
