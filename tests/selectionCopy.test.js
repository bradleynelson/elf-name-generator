import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { wireSelectionCopy } from "../js/selectionCopy.js";
import { readPage } from "./helpers/files.js";

const page = readPage();
const $ = (id) => document.getElementById(id);
const textIn = (selector) => document.querySelector(selector).firstChild;

/** Selects from the start of one text node to the end of another, then copies; returns what reached the clipboard. */
function copy(from, to = from) {
    document.getSelection().setBaseAndExtent(from, 0, to, to.length);
    return copyEvent();
}

function copyEvent() {
    const data = {};
    const event = new Event("copy", { bubbles: true, cancelable: true });
    event.clipboardData = { setData: (type, value) => (data[type] = value) };
    document.body.dispatchEvent(event);
    const html = document.createElement("template");
    html.innerHTML = data["text/html"] ?? "";
    return { taken: event.defaultPrevented, text: data["text/plain"], html: html.content };
}

beforeAll(() => {
    // jsdom lays nothing out and has no innerText
    Object.defineProperty(HTMLElement.prototype, "innerText", {
        configurable: true,
        get() {
            return this.textContent;
        }
    });
    // once: the listener is on the document, which outlives the page each test sets up
    wireSelectionCopy();
});
beforeEach(() => {
    document.documentElement.innerHTML = page;
    document.querySelectorAll("#lore details").forEach((details) => (details.open = true));
});

describe("copying out of a collapsible section", () => {
    const lastParagraph = () => textIn("#lore-orcs > details > p:last-of-type");

    it("copies what is selected, as text and as formatted text, and nothing after it", () => {
        const { taken, text, html } = copy(lastParagraph());

        expect(taken).toBe(true);
        expect(text).toBe(document.getSelection().toString().replace(/\s+/g, " ").trim());
        expect(html.textContent).toBe(text);
        expect(document.querySelectorAll("#lore-orcs")).toHaveLength(1);
    });

    it("leaves the page's own line breaks and indentation behind", () => {
        const { html } = copy(textIn("#lore-orcs > p"), textIn("#lore-orcs > details > p"));
        const paragraph = html.querySelector("p").textContent;

        expect(paragraph).toMatch(/^Orcs use proper names only when necessary, otherwise addressing/);
        expect(paragraph).toContain("(Forgotten Realms Campaign Setting, 2e). Orc names");
        const all = document.createElement("div");
        all.append(html);
        expect(all.innerHTML).not.toMatch(/\n| {2}|> <\/?(p|details|summary)|<\/(p|details|summary)> /);
    });

    it("keeps a space that was highlighted at the end of a word", () => {
        const node = lastParagraph();
        const start = node.data.indexOf("Orcs");
        document.getSelection().setBaseAndExtent(node, start, node, start + "Orcs ".length);

        expect(copyEvent().text).toBe("Orcs ");
    });

    it("keeps the formatting of what is selected, with links that work away from the page", () => {
        const paragraph = document.querySelector("#lore-orcs > details > p");
        document.getSelection().selectAllChildren(paragraph);

        const { html } = copyEvent();

        expect(html.querySelector("cite").textContent).toBe(paragraph.querySelector("cite").textContent);
        expect(html.querySelector("a").getAttribute("href")).toBe(paragraph.querySelector("a").href);
    });

    it("leaves out what a closed section hides, keeping its heading", () => {
        $("lore-orcs").open = false;

        const { text, html } = copy(textIn("#lore-mixed-species > p"), textIn("#lore-scripts > p"));

        expect(html.querySelector("#lore-orcs").textContent.trim()).toBe("Orcs");
        expect(text).toContain("Orcs");
        expect(text).not.toContain("Orcs use proper names");
    });

    it("leaves out the Back to Top buttons and their icons", () => {
        const { html } = copy(textIn("#lore-mixed-species > p"), textIn("#lore-orcs > p"));

        expect(html.querySelectorAll(".lore-back, svg")).toHaveLength(0);
    });

    it("leaves out the choices of a drop-down it passes over", () => {
        const { text } = copy(textIn("#aboutEspruar dt"), textIn("#lore > details > p"));

        expect(text).not.toContain("Newest first");
        expect(text).not.toContain("Sort");
    });

    it("also takes a selection that only starts in a section", () => {
        expect(copy(lastParagraph(), textIn(".site-footer p")).taken).toBe(true);
    });
});

describe("copying anything else", () => {
    it("leaves a selection outside the sections to the browser", () => {
        expect(copy(textIn(".site-footer p")).taken).toBe(false);
    });

    it("leaves a selection of several separate stretches to the browser", () => {
        // only some browsers allow it, and jsdom does not
        const several = vi.spyOn(Selection.prototype, "rangeCount", "get").mockReturnValue(2);

        expect(copy(textIn("#lore-orcs > p")).taken).toBe(false);
        several.mockRestore();
    });

    it("leaves the clipboard alone when nothing is selected", () => {
        document.getSelection().removeAllRanges();

        expect(copyEvent().taken).toBe(false);
    });
});
