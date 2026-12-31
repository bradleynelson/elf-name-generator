import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SPECIES } from "../js/core/species.js";
import { readPage, readStylesheet } from "./helpers/files.js";

// The title and default script fonts are found only after first paint, so preloading starts them with the first
// requests; a preload that misses the @font-face URL or its CORS mode is fetched twice
const head = new DOMParser().parseFromString(readPage(), "text/html").head;
const preloads = [...head.querySelectorAll('link[rel="preload"][as="font"]')];
const fontFaces = readStylesheet().match(/@font-face\s*\{[^}]*\}/g);

describe("font preloads", () => {
    it.each([
        ["Dalelands Uncial", "fonts/dalelands-uncial.otf", "font/otf"],
        ["Espruar", "fonts/espruar.ttf", "font/ttf"]
    ])("preloads %s, with CORS, at the URL its @font-face fetches", (family, file, type) => {
        const link = preloads.find((node) => node.getAttribute("href") === file);
        expect(link, `a preload for ${file}`).toBeDefined();
        expect(link.hasAttribute("crossorigin")).toBe(true);
        expect(link.getAttribute("type")).toBe(type);
        expect(existsSync(file), `${file} on disk`).toBe(true);
        expect(fontFaces.find((rule) => rule.includes(`"${family}"`))).toContain(`url("${file}")`);
    });

    it("leaves the script fonts that load on use unpreloaded", () => {
        expect(preloads.map((node) => node.getAttribute("href")).join(" ")).not.toMatch(
            /dethek|iokharic|thorass|celestial|infernal/
        );
    });
});

// every script a species or lineage is written in: a font file, its @font-face, and the name card set in it
describe("script fonts", () => {
    const fonts = [
        ...new Set(
            Object.values(SPECIES).flatMap((species) => [
                species.script.font,
                ...species.lineages.map((l) => l.script?.font).filter(Boolean)
            ])
        )
    ];
    const css = readStylesheet();

    // the chain from the name card to the file: its rule names the font token, the token the family, the family's
    // @font-face the file
    it.each(fonts)("%s has its file, an @font-face and a name card rule set in that family", (font) => {
        const family = css.match(new RegExp(`--font-${font}:\\s*"([^"]+)"`))?.[1];
        expect(family, `--font-${font} names a family`).toBeDefined();
        const face = fontFaces.find((rule) => rule.includes(`font-family: "${family}"`));
        const file = face?.match(/url\("([^"]+)"\)/)?.[1];
        expect(file, `${family}'s file`).toMatch(new RegExp(`^fonts/${font}\\.(?:otf|ttf)$`));
        expect(existsSync(file), `${file} on disk`).toBe(true);
        // Espruar is the name card's own script; every other one switches to it by data-script
        const isDefault = /--text-script:[^;]*--font-espruar/.test(css) && font === "espruar";
        const cardRule = css.match(new RegExp(`\\.name-card-script\\[data-script="${font}"\\]\\s*\\{([^}]*)\\}`))?.[1];
        // a script with a size of its own has a type token, which names the family
        const ownToken = new RegExp(`--text-script-${font}:[^;]*var\\(--font-${font}\\)`).test(css);
        const setting = ownToken ? `font: var(--text-script-${font})` : `font-family: var(--font-${font})`;
        expect(isDefault || cardRule?.includes(setting), `${font}'s name card rule`).toBe(true);
    });
});
