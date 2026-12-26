// Page controls that sit among the text; nobody means to copy them.
const CONTROLS = ".lore-back, .button-word, label, select, svg, [hidden]";
// Elements that start their own line, so a space beside one shows up as a gap.
const BLOCKS = "br, dd, details, div, dl, dt, h1, h2, h3, h4, h5, h6, li, ol, p, section, summary, ul";

const isInDetails = (node) => (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement).closest("details");

// Some editors keep the page's source line breaks and indentation when pasting.
function collapseSpaces(copy) {
    copy.normalize();
    const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
        const node = walker.currentNode;
        // at either end of the selection, only a source line break makes the space one to drop
        const isGap = (beside, sourceBreak) => {
            if (beside) return beside.matches?.(BLOCKS);
            return node.parentNode === copy ? sourceBreak.test(node.data) : node.parentNode.matches(BLOCKS);
        };
        // not \s, which would take non-breaking spaces too
        let text = node.data.replace(/[ \t\r\n]+/g, " ");
        if (isGap(node.previousSibling, /^[ \t]*[\r\n]/)) text = text.replace(/^ /, "");
        if (isGap(node.nextSibling, /[\r\n][ \t]*$/)) text = text.replace(/ $/, "");
        node.data = text;
    }
}

function copyOfRange(range) {
    const copy = document.createElement("div");
    copy.append(range.cloneContents());
    copy.querySelectorAll(CONTROLS).forEach((control) => control.remove());
    copy.querySelectorAll("details:not([open])").forEach((closed) => {
        closed.replaceChildren(...closed.querySelectorAll(":scope > summary"));
    });
    // A pasted page can't resolve our relative links.
    copy.querySelectorAll("a[href]").forEach((link) => link.setAttribute("href", link.href));
    collapseSpaces(copy);
    return copy;
}

// The selection's own text can take in what a closed section hides, so read the trimmed copy, laid out out of sight.
function textOf(copy) {
    copy.className = "visually-hidden";
    document.body.append(copy);
    const text = copy.innerText;
    copy.remove();
    return text;
}

function handleCopy(event) {
    const selection = document.getSelection();
    if (selection.isCollapsed || selection.rangeCount > 1) return;
    const range = selection.getRangeAt(0);
    if (!isInDetails(range.startContainer) && !isInDetails(range.endContainer)) return;
    const copy = copyOfRange(range);
    event.clipboardData.setData("text/plain", textOf(copy));
    event.clipboardData.setData("text/html", copy.innerHTML);
    event.preventDefault();
}

/**
 * Writes the clipboard ourselves for a selection that starts or ends in a collapsible section: Chrome's own formatted
 * copy can run on to the end of the page there.
 */
export function wireSelectionCopy() {
    document.addEventListener("copy", handleCopy);
}
