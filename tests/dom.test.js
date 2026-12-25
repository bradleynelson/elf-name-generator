import { beforeEach, describe, expect, it, vi } from "vitest";
import { button, element, iconButton, renderBookmark, renderButtonWord, switchOff, wordButton } from "../js/dom.js";
import { readPage } from "./helpers/files.js";

beforeEach(() => {
    document.body.replaceChildren();
});

describe("page building blocks", () => {
    it("sets text as text, never as markup", () => {
        const node = element("p", "panel-note", "<b>Alra</b>");
        expect([node.className, node.textContent, node.children.length]).toEqual(["panel-note", "<b>Alra</b>", 0]);
    });

    it("makes a plain button, named for screen readers when given a label, and calls onClick when pressed", () => {
        const onClick = vi.fn();
        const node = button("message-box-action", "Go", "Go to saved names", onClick);
        node.click();
        expect([node.type, node.getAttribute("aria-label"), onClick.mock.calls.length]).toEqual([
            "button",
            "Go to saved names",
            1
        ]);
    });

    it("hides an icon from screen readers, since its button says what it does", () => {
        const node = iconButton("name-list-remove", "close", "Remove", () => {});
        expect(node.querySelector("svg").getAttribute("aria-hidden")).toBe("true");
        const page = new DOMParser().parseFromString(readPage(), "text/html");
        const heard = [...page.querySelectorAll("button svg")].filter((svg) => !svg.closest('[aria-hidden="true"]'));
        expect(heard.map((svg) => svg.closest("button").id)).toEqual([]);
    });

    it("gives an icon button the sprite's icon and its label as a tooltip", () => {
        const node = iconButton("icon-button", "copy", "Copy Alra");
        expect([node.title, node.querySelector("use").getAttribute("href")]).toEqual(["Copy Alra", "#icon-copy"]);
    });

    it("gives a worded icon button its word to show, instead of a tooltip", () => {
        const node = wordButton("icon-button", "copy", "Copy Alra", "Copy");
        expect([
            node.getAttribute("aria-label"),
            node.querySelector(".button-word").textContent,
            node.hasAttribute("title"),
            node.querySelector("use").getAttribute("href")
        ]).toEqual(["Copy Alra", "Copy", false, "#icon-copy"]);
    });

    it("changes a button's word, but not over a confirmation, which hands back to the latest word", () => {
        const node = wordButton("icon-button", "bookmark", "Save Alra", "Save");
        node.toggleAttribute("data-confirming", true);
        node.querySelector(".button-word").textContent = "Saved";
        renderButtonWord(node, "Unsave");
        expect(node.querySelector(".button-word").textContent).toBe("Saved");
        expect(node.dataset.word).toBe("Unsave");
    });

    it("switches a button off with aria-disabled, so it can still be pressed to say why", () => {
        const node = button("icon-button", "Save");
        switchOff(node, true);
        expect([node.getAttribute("aria-disabled"), node.disabled]).toEqual(["true", false]);
        switchOff(node, false);
        expect(node.hasAttribute("aria-disabled")).toBe(false);
    });
});

describe("renderBookmark", () => {
    const shown = (state) => {
        const node = wordButton("icon-button", "bookmark", undefined, "Save");
        const isOff = renderBookmark(node, { ...state, label: "Save Alra" });
        return [isOff, node.getAttribute("aria-pressed"), node.dataset.word, node.getAttribute("aria-label")];
    };

    it("is filled while the name is saved, and pressing it again unsaves it", () => {
        expect(shown({ isSaved: true, isFull: true })).toEqual([false, "true", "Unsave", "Save Alra"]);
    });

    it("is switched off for an unsaved name while Saved Names is full, and says so", () => {
        expect(shown({ isSaved: false, isFull: true })).toEqual([
            true,
            "false",
            "Full",
            "Save Alra (Saved Names is full)"
        ]);
        expect(shown({ isSaved: false, isFull: false })).toEqual([false, "false", "Save", "Save Alra"]);
    });
});
