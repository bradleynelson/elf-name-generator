// Always set text with textContent, never as HTML.

export const $ = (id) => document.getElementById(id);

export function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

export function button(className, text, label, onClick) {
    const node = element("button", className, text);
    node.type = "button";
    if (label) node.setAttribute("aria-label", label);
    if (onClick) node.addEventListener("click", onClick);
    return node;
}

/** Hidden from screen readers, so the text or label beside it must say what it means. */
export function icon(name) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", `#icon-${name}`);
    svg.setAttribute("aria-hidden", "true");
    svg.append(use);
    return svg;
}

export function iconButton(className, iconName, label, onClick) {
    const node = button(className, undefined, label, onClick);
    node.title = label;
    node.append(icon(iconName));
    return node;
}

/** style.css shows the word on hover and focus, and confirmations replace it. */
export function wordButton(className, iconName, label, word) {
    const node = button(className, undefined, label);
    node.append(icon(iconName));
    renderButtonWord(node, word);
    return node;
}

export const buttonWord = (node) =>
    node.querySelector(".button-word") || node.appendChild(element("span", "button-word"));

/** Leave a confirmation showing alone: it hands back to this word when it ends. */
export function renderButtonWord(node, word) {
    node.dataset.word = word;
    if (!node.hasAttribute("data-confirming")) buttonWord(node).textContent = word;
}

// Use aria-disabled, not disabled, so the button can still be focused and pressed to say why it's off.
export function switchOff(node, isOff) {
    if (isOff) node.setAttribute("aria-disabled", "true");
    else node.removeAttribute("aria-disabled");
}

/**
 * A save bookmark, filled (aria-pressed) while its name is saved. While Saved Names is full, switch off an unsaved
 * name's bookmark but keep it pressable, so it can say why. Returns whether it is off.
 * @param {Element} node
 * @param {{ isSaved: boolean, isFull: boolean, label: string }} state - label names what pressing it saves
 */
export function renderBookmark(node, { isSaved, isFull, label }) {
    const isOff = isFull && !isSaved;
    node.setAttribute("aria-pressed", String(isSaved));
    switchOff(node, isOff);
    renderButtonWord(node, isSaved ? "Unsave" : isOff ? "Full" : "Save");
    node.setAttribute("aria-label", isOff ? `${label} (Saved Names is full)` : label);
    return isOff;
}
