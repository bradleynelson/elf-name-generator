import { beforeEach, describe, expect, it } from "vitest";
import { renderResult } from "../js/ui.js";
import { readPage, readStylesheet } from "./helpers/files.js";
import { elf, meaning, split } from "./helpers/results.js";

// jsdom applies the real stylesheet (layers, :has) to the real page but lays nothing out, so these check the style the
// cascade gives each element, not the stylesheet's wording
beforeEach(() => {
    document.documentElement.innerHTML = readPage();
    const sheet = document.createElement("style");
    sheet.textContent = readStylesheet();
    document.head.append(sheet);
});

describe("footer 'Privacy and cookies' button", () => {
    it("is at least 24px tall, so it passes WCAG 2.2 target size (Lighthouse target-size)", () => {
        const style = getComputedStyle(document.querySelector(".site-footer .privacy-link"));
        // a minimum height does nothing on an inline box
        expect(style.display).not.toBe("inline");
        expect(parseFloat(style.minBlockSize)).toBeGreaterThanOrEqual(24);
    });
});

describe("Roll Name gem switched off", () => {
    it("is only greyed; the engraving filter stays on the button text", () => {
        const button = document.querySelector(".generate-button");
        button.setAttribute("aria-disabled", "true");
        expect(getComputedStyle(button.closest(".generate")).filter).toBe("grayscale(0.8)");
        expect(getComputedStyle(document.querySelector(".generate-button-text")).filter).toMatch(/generate-engraving/);
    });
});

describe("caption over a word or component with no meaning", () => {
    const mixed = {
        ...elf,
        name: "Sapral Starym",
        parts: [meaning("t0", "prefix", "sap", "Sapphire"), split("t1", "suffix", "ral"), elf.parts[2]]
    };
    const dashOf = (node) => getComputedStyle(node, "::after");

    it("shows a dash in the caption color, sized to the component or name under it", () => {
        renderResult(mixed, new Set(), { onToggleLock: () => {}, onChoose: () => {} });
        const splitCaption = document.querySelector('[data-key="t1"] .name-part-meaning');
        const surnameCaption = document.querySelector(`[data-key="${elf.parts[2].key}"] .name-part-meaning`);
        [splitCaption, surnameCaption].forEach((caption) => {
            expect(caption.textContent).toBe("");
            expect(getComputedStyle(caption).alignSelf).toBe("stretch");
            expect(dashOf(caption).content).toBe('""');
            expect(dashOf(caption).inlineSize).toBe("60%");
            expect(dashOf(caption).borderBlockStartColor).toBe(getComputedStyle(caption).color);
            // a solid line reads brighter than letters of the same color
            expect(dashOf(caption).opacity).toBe("0.9");
        });
    });

    it("shows none over a component with a meaning, or on the line above a whole word", () => {
        renderResult(mixed, new Set(), { onToggleLock: () => {}, onChoose: () => {} });
        const tableCaption = document.querySelector('[data-key="t0"] .name-part-meaning');
        expect(dashOf(tableCaption).content).not.toBe('""');
        document.querySelectorAll(".name-word-meaning").forEach((caption) => {
            expect(dashOf(caption).content).not.toBe('""');
        });
    });
});
