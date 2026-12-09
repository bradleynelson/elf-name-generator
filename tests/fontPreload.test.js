import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readPage, readStylesheet } from "./helpers/files.js";

// The title and default script fonts are found only after first paint, so preloading starts them with the first
// requests; a preload that misses the @font-face URL or its CORS mode is fetched twice
const head = new DOMParser().parseFromString(readPage(), "text/html").head;
const preloads = [...head.querySelectorAll('link[rel="preload"][as="font"]')];
const fontFaces = readStylesheet().match(/@font-face\s*\{[^}]*\}/g);

describe("font preloads", () => {
    it.each([
        ["Dalelands Uncial", "fonts/dalelands-uncial.otf"],
        ["Espruar", "fonts/espruar.otf"]
    ])("preloads %s, with CORS, at the URL its @font-face fetches", (family, file) => {
        const link = preloads.find((node) => node.getAttribute("href") === file);
        expect(link, `a preload for ${file}`).toBeDefined();
        expect(link.hasAttribute("crossorigin")).toBe(true);
        expect(link.getAttribute("type")).toBe("font/otf");
        expect(existsSync(file), `${file} on disk`).toBe(true);
        expect(fontFaces.find((rule) => rule.includes(`"${family}"`))).toContain(`url("${file}")`);
    });

    it("leaves the script fonts that load on use unpreloaded", () => {
        expect(preloads.map((node) => node.getAttribute("href")).join(" ")).not.toMatch(/high-drowic|dethek/);
    });
});
