/**
 * Safe DOM helpers favoring textContent over HTML string assembly.
 */

export function el(tag, options = {}, ...children) {
    const node = document.createElement(tag);

    if (options.className) {
        node.className = options.className;
    }
    if (options.text !== undefined) {
        node.textContent = options.text;
    }
    if (options.attrs) {
        for (const [key, value] of Object.entries(options.attrs)) {
            if (value !== null && value !== undefined && value !== false) {
                node.setAttribute(key, value === true ? "" : String(value));
            }
        }
    }
    if (options.on) {
        for (const [event, handler] of Object.entries(options.on)) {
            node.addEventListener(event, handler);
        }
    }

    for (const child of children) {
        if (child === null || child === undefined || child === false) continue;
        node.append(typeof child === "string" ? document.createTextNode(child) : child);
    }

    return node;
}

export function clear(node) {
    while (node.firstChild) {
        node.removeChild(node.firstChild);
    }
}

export function createSvg(viewBox, paths, className = "icon") {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", viewBox);
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.8");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    if (className) svg.setAttribute("class", className);

    for (const item of paths) {
        const shape = document.createElementNS(svgNS, item.tag || "path");
        for (const [attr, val] of Object.entries(item)) {
            if (attr !== "tag") shape.setAttribute(attr, String(val));
        }
        svg.appendChild(shape);
    }
    return svg;
}
