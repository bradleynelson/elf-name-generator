import { beforeEach, describe, expect, it } from "vitest";
import { wireLore } from "../js/lore.js";
import { renderResult } from "../js/ui.js";
import { readPage, readScene, readStylesheet } from "./helpers/files.js";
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
    it("is only grayed; the engraving filter stays on the button text", () => {
        const button = document.querySelector(".generate-button");
        button.setAttribute("aria-disabled", "true");
        expect(getComputedStyle(button.closest(".generate")).filter).toBe("grayscale(0.8)");
        expect(getComputedStyle(document.querySelector(".generate-button-text")).filter).toMatch(/generate-engraving/);
    });
});

describe("name in its script", () => {
    it("breaks a word too long for the card, whose letters past the edge would not be painted", () => {
        expect(getComputedStyle(document.querySelector("#nameScript")).overflowWrap).toBe("anywhere");
    });
});

describe("Wild Magic info button's word", () => {
    const BESIDE = "(min-width: 23rem)";
    const placed = () => {
        const word = document.querySelector("#expandedInfo .button-word");
        return getComputedStyle(word).insetInlineStart;
    };

    it("sits beside the button where there is room", () => {
        restyle([BESIDE, ALWAYS]);
        expect(placed()).toBe("calc(100% + 3.2px)");
    });

    it("rises above it from its start edge on a narrow screen, clear of the lineage picker and the page edge", () => {
        restyle([BESIDE, NEVER]);
        expect(placed()).toBe("0px");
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

// jsdom matches light mode and the screen; these swap a media condition so the cascade runs as it would there
const restyle = (...swaps) => {
    const sheet = document.querySelector("head style");
    sheet.textContent = swaps.reduce((text, [from, to]) => text.replaceAll(from, to), readStylesheet());
};
const ALWAYS = "(min-width: 0px)";
const NEVER = "(max-width: 0px)";
const DARK = ["(prefers-color-scheme: light)", NEVER];
// jsdom cannot hover, so :hover becomes an attribute that hover() sets on a node and its ancestors, as a pointer would
const HOVERABLE = [":hover", "[data-hover]"];
const asDark = () => restyle(DARK);
const asForcedColors = () => restyle(["(forced-colors: active)", ALWAYS], HOVERABLE);
const asPrint = () => restyle(["@media print", "@media all"], ["screen and", "print and"]);
const hover = (node) => {
    for (let parent = node; parent; parent = parent.parentElement) parent.setAttribute("data-hover", "");
};

const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const rgb = (hex) => `rgb(${channels(hex).join(", ")})`;
// a #rrggbb token or a computed color: rgb(), rgba() or jsdom's color(srgb …) for a mixed one
const channelsOf = (color) => {
    if (color.startsWith("#")) return channels(color);
    const srgb = color.match(/^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)/);
    return srgb
        ? srgb.slice(1).map((c) => Number(c) * 255)
        : color
              .match(/[\d.]+/g)
              .slice(0, 3)
              .map(Number);
};
const isClear = (color) => color === "rgba(0, 0, 0, 0)" || color === "transparent";
// a computed background image's layers, split at the top-level commas
const layersOf = (image) => {
    let depth = 0;
    const cuts = [...image].map((char) => {
        depth += { "(": 1, ")": -1 }[char] ?? 0;
        return char === "," && depth === 0 ? "\n" : char;
    });
    return cuts
        .join("")
        .split("\n")
        .map((layer) => layer.trim());
};
const colorsIn = (layer) => layer.match(/(?:rgba?|color)\([^()]*\)/g) ?? [];
const isFill = (layer) => {
    const colors = colorsIn(layer);
    return colors.length === 2 && colors[0] === colors[1];
};
// what a word or icon sits on: the node's flat fill (a gradient of one color), its background color, or its parent's
const groundOf = (node) => {
    const style = getComputedStyle(node);
    const fill = layersOf(style.backgroundImage).find(isFill);
    if (fill) return colorsIn(fill)[0];
    return isClear(style.backgroundColor) ? groundOf(node.parentElement) : style.backgroundColor;
};
// a computed font size in px; a clamp() counts at its smallest size
const sizeOf = (node) => {
    const rootSize = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const fontSize = getComputedStyle(node).fontSize.replace(/^clamp\(\s*([^,]+),.*$/, "$1");
    return parseFloat(fontSize) * (fontSize.endsWith("rem") ? rootSize : 1);
};
// WCAG large text is 24px, or 18.67px (14pt) bold
const isLargeText = (node) =>
    sizeOf(node) >= 24 || (Number(getComputedStyle(node).fontWeight) >= 700 && sizeOf(node) >= 18.66);
// the contrast WCAG asks of a word at its computed size and weight
const neededFor = (node) => (isLargeText(node) ? 3 : 4.5);
// WCAG 2.2 contrast ratio of two colors
const contrast = (a, b) => {
    const luminance = (color) => {
        const [r, g, bl] = channelsOf(color).map((value) => {
            const c = value / 255;
            return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
    };
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
};
// jsdom draws no scroll bars, so their tests read the rules: each one's selector, style and the conditions it sits under
const scrollbarRules = () => {
    const found = [];
    const walk = (rules, conditions) =>
        [...rules].forEach((rule) => {
            const inner = rule.conditionText ? [...conditions, rule.conditionText] : conditions;
            if (rule.cssRules) walk(rule.cssRules, inner);
            const selector = rule.selectorText ?? "";
            if (/scrollbar/.test(selector) || /scrollbar-color/.test(rule.style?.cssText ?? ""))
                found.push({ selector, style: rule.style, conditions: inner.join(" ") });
        });
    walk(document.querySelector("head style").sheet.cssRules, []);
    return found;
};
const pressedWildMagic = () => {
    const toggle = document.querySelector(".expanded-toggle");
    toggle.setAttribute("aria-pressed", "true");
    return toggle;
};
const currentPickerText = () => {
    document.body.insertAdjacentHTML(
        "beforeend",
        '<button class="part-picker-option" aria-current="true"><span class="part-picker-text">Ara</span></button>'
    );
    return document.querySelector(".part-picker-option .part-picker-text");
};

describe("metal-edged controls", () => {
    it("draw the edge under a transparent border, so a state's border color paints over the metal", () => {
        const save = document.querySelector(".name-card-save");
        // the page starts with no name, so the button starts switched off, with dashes of its own color
        save.removeAttribute("aria-disabled");
        expect(getComputedStyle(save).borderTopColor).toBe("rgba(0, 0, 0, 0)");
        save.setAttribute("aria-pressed", "true");
        expect(getComputedStyle(save).borderTopColor).toBe(rgb(token("--color-on-strong")));
    });

    it("let a kept name component drop its brass underline for the plain line in the on color", () => {
        renderResult(elf, new Set([elf.parts[0].key]), { onToggleLock: () => {}, onChoose: () => {} });
        const kept = getComputedStyle(document.querySelector(".name-part.is-locked .name-part-text"));
        expect(kept.borderImageSource).toBe("none");
        expect(kept.borderBottomColor).toBe(rgb(token("--color-on-strong")));
    });
});

describe("the active color in light mode", () => {
    it("is a vivid orange holding 3:1 for borders, icons and large text on every parchment", () => {
        ["--color-page", "--color-surface", "--color-raised"].forEach((ground) => {
            expect(contrast(token("--color-on-strong"), token(ground))).toBeGreaterThanOrEqual(3);
        });
    });

    it("takes a deeper shade for small words, which need 4.5:1, on every parchment, and holds it on the hover fill", () => {
        ["--color-page", "--color-surface", "--color-raised"].forEach((ground) => {
            expect(contrast(token("--color-on-text"), token(ground))).toBeGreaterThanOrEqual(4.5);
        });
        restyle(HOVERABLE);
        const toggle = pressedWildMagic();
        hover(toggle);
        expect(contrast(getComputedStyle(toggle).color, groundOf(toggle))).toBeGreaterThanOrEqual(neededFor(toggle));
    });

    // the vivid shade holds only 3:1, so it may color a word only while that word is large text
    it("may color a kept name component's word, since the name is large text", () => {
        renderResult(elf, new Set([elf.parts[0].key]), { onToggleLock: () => {}, onChoose: () => {} });
        const word = document.querySelector(".name-part.is-locked .name-part-text");
        expect(isLargeText(word)).toBe(true);
        expect(getComputedStyle(word).color).toBe(rgb(token("--color-on-strong")));
        expect(contrast(getComputedStyle(word).color, groundOf(word))).toBeGreaterThanOrEqual(neededFor(word));
    });

    it("puts the deeper shade on the small words and keeps the icon and border vivid", () => {
        const toggle = pressedWildMagic();
        expect(getComputedStyle(toggle).color).toBe(rgb(token("--color-on-text")));
        expect(getComputedStyle(toggle.querySelector("svg")).color).toBe(rgb(token("--color-on-strong")));
        expect(getComputedStyle(currentPickerText()).color).toBe(rgb(token("--color-on-text")));
    });

    it("is one color in dark mode, where the kept gold already meets text contrast", () => {
        asDark();
        expect(token("--color-on-text")).toBe(token("--color-on-strong"));
        const toggle = pressedWildMagic();
        expect(getComputedStyle(toggle).color).toBe(getComputedStyle(toggle.querySelector("svg")).color);
    });
});

describe.each([
    ["light", []],
    ["dark", [DARK]]
])("contrast in %s mode, at rest and hovered", (_theme, swaps) => {
    beforeEach(() => restyle(...swaps, HOVERABLE));
    // checks before and after hovering the node, since hovering changes both the fill and the ink
    const atRestAndHovered = (node, check) => {
        check();
        hover(node);
        check();
    };
    const expectReadable = (node) =>
        expect(contrast(getComputedStyle(node).color, groundOf(node))).toBeGreaterThanOrEqual(neededFor(node));

    it("grays out an unavailable picker option clearly, yet keeps it readable", () => {
        document.body.insertAdjacentHTML(
            "beforeend",
            `<dialog class="part-picker" open>
                <button class="part-picker-option"><span class="part-picker-text">Glen</span></button>
                <button class="part-picker-option" aria-disabled="true"><span class="part-picker-text">Glim</span
                ><span class="part-picker-detail">Book</span></button>
            </dialog>`
        );
        const [available, unavailable] = document.querySelectorAll(".part-picker-text");
        expectReadable(unavailable);
        expectReadable(document.querySelector('[aria-disabled="true"] .part-picker-detail'));
        expect(contrast(getComputedStyle(available).color, getComputedStyle(unavailable).color)).toBeGreaterThan(2.4);
    });

    it("tells a picker option's name, description and book apart by color, each readable", () => {
        document.body.insertAdjacentHTML(
            "beforeend",
            `<dialog class="part-picker" open><button class="part-picker-option part-picker-option-described">
                <span class="part-picker-text">Glen</span><span class="part-picker-detail"
                ><span class="part-picker-gloss">Dwarf village</span><span class="part-picker-origin">Book</span></span>
            </button></dialog>`
        );
        const words = ["text", "gloss", "origin"].map((name) => document.querySelector(`.part-picker-${name}`));
        atRestAndHovered(words[0].parentElement, () => {
            words.forEach(expectReadable);
            expect(new Set(words.map((word) => getComputedStyle(word).color)).size).toBe(3);
        });
    });

    it("gives the select arrow 3:1 on the select, both facets", () => {
        const select = document.querySelector("select");
        atRestAndHovered(select, () => {
            const facets = layersOf(getComputedStyle(select).backgroundImage)
                .slice(0, 2)
                .map((layer) => colorsIn(layer).find((color) => !isClear(color)));
            facets.forEach((facet) => expect(contrast(facet, groundOf(select))).toBeGreaterThanOrEqual(3));
        });
    });

    it("gives the privacy switch's thumb 3:1 on the switched-on track", () => {
        const input = document.querySelector(".toggle-switch input");
        input.checked = true;
        const thumb = getComputedStyle(input, "::before").backgroundColor;
        expect(contrast(thumb, getComputedStyle(input).backgroundColor)).toBeGreaterThanOrEqual(3);
    });

    it("gives the footer's link the contrast its size needs on the footer", () => {
        expectReadable(document.querySelector(".site-footer .privacy-link"));
    });

    it("gives each kind of source in the key the contrast its size needs", () => {
        document.querySelectorAll(".source-key .source-kind").forEach((kind) => {
            expect(getComputedStyle(kind).color).not.toBe(getComputedStyle(kind.parentElement).color);
            expectReadable(kind);
        });
    });

    it("gives About's terms and details the contrast their size needs", () => {
        document.querySelectorAll(".about-site-term, .about-site-detail").forEach(expectReadable);
    });

    it("gives the words on selects and metal-edged buttons the contrast their size needs, on the hover fill too", () => {
        ["select", ".cookie-banner > button", ".privacy-dialog-close button"].forEach((selector) => {
            const control = document.querySelector(selector);
            atRestAndHovered(control, () => expectReadable(control));
        });
    });

    it("gives a confirming Copy All's own label the contrast its size needs", () => {
        const copyAll = document.querySelector("#copyAllListButton");
        copyAll.setAttribute("data-confirming", "");
        atRestAndHovered(copyAll, () => expectReadable(copyAll));
    });

    it("gives the open Wild Magic info button's word the contrast its size needs, and keeps the on color while hovered", () => {
        const info = document.querySelector("#expandedInfo");
        info.setAttribute("aria-expanded", "true");
        const word = info.querySelector(".button-word");
        const onColor = getComputedStyle(info).color;
        atRestAndHovered(info, () => {
            expectReadable(word);
            expect(getComputedStyle(info).color).toBe(onColor);
        });
    });
});

describe("hover", () => {
    beforeEach(() => restyle(HOVERABLE));

    it("shows on .part-picker-tab, a plain-line button, as on the others", () => {
        document
            .querySelector(".part-picker-tabs")
            .insertAdjacentHTML("beforeend", '<button class="part-picker-tab">x</button>');
        const control = document.querySelector(".part-picker-tab");
        const before = getComputedStyle(control);
        const [fill, line] = [before.backgroundColor, before.borderTopColor];
        hover(control);
        expect(getComputedStyle(control).backgroundColor).not.toBe(fill);
        expect(getComputedStyle(control).borderTopColor).not.toBe(line);
    });

    it("brightens the Wild Magic toggle's metal edge and glows, like the dropdowns above it", () => {
        const toggle = document.querySelector(".expanded-toggle");
        const edge = getComputedStyle(toggle).backgroundImage;
        hover(toggle);
        expect(getComputedStyle(toggle).backgroundImage).not.toBe(edge);
        expect(getComputedStyle(toggle).boxShadow).not.toBe("none");
    });

    it("gives no glow to the sources panel's 'and N more', a borderless text button", () => {
        document.body.insertAdjacentHTML("beforeend", '<button class="name-sources-more">and 3 more</button>');
        const more = document.querySelector(".name-sources-more");
        hover(more);
        expect(getComputedStyle(more).boxShadow).toBe("none");
    });

    it("leaves the cookie banner's 'Learn more' looking like the footer's link", () => {
        const [banner, footer] = [".cookie-banner .privacy-link", ".site-footer .privacy-link"].map((selector) =>
            document.querySelector(selector)
        );
        const look = (node) => ["color", "fontWeight", "textDecorationLine"].map((p) => getComputedStyle(node)[p]);
        expect(look(banner)).toEqual(look(footer));
        hover(banner);
        hover(footer);
        expect(look(banner)).toEqual(look(footer));
    });
});

describe("the Lore section", () => {
    it("starts its text where the panels' text starts, inside their metal border and padding", () => {
        const [panel, lore] = [
            getComputedStyle(document.querySelector(".panel")),
            getComputedStyle(document.querySelector(".lore"))
        ];
        const px = (value) => parseFloat(value) * (value.endsWith("rem") ? 16 : 1);
        const inset = (value) =>
            value
                .match(/[\d.]+(?:rem|px)/g)
                .map(px)
                .reduce((sum, n) => sum + n, 0);
        expect(inset(lore.paddingLeft)).toBe(px(panel.borderLeftWidth) + px(panel.paddingLeft));
    });
});

describe("a switched-off button", () => {
    it("shows no metal through the gaps of its dashed border, hovered or not", () => {
        restyle(HOVERABLE);
        const save = document.querySelector(".name-card-save");
        const isPlain = () =>
            layersOf(getComputedStyle(save).backgroundImage).every((layer) => layer === "none" || isFill(layer));
        expect(save.getAttribute("aria-disabled")).toBe("true");
        expect(getComputedStyle(save).borderTopStyle).toBe("dashed");
        expect(isPlain()).toBe(true);
        hover(save);
        expect(isPlain()).toBe(true);
    });
});

describe("disclosure arrows", () => {
    const arrowOf = (details) => getComputedStyle(details.querySelector("summary"), "::before");

    it("turn without animating when the visitor asks for reduced motion", () => {
        restyle(["(prefers-reduced-motion: reduce)", ALWAYS], ["(prefers-reduced-motion: no-preference)", NEVER]);
        expect(arrowOf(document.querySelector("details")).transitionProperty).not.toMatch(/rotate/);
    });

    it("turn with a short animation otherwise", () => {
        restyle(["(prefers-reduced-motion: no-preference)", ALWAYS]);
        expect(arrowOf(document.querySelector("details")).transitionProperty).toMatch(/rotate/);
    });
});

describe("icons", () => {
    it("are drawn with the 2.4 stroke that sits with the bold button words", () => {
        const widths = [...document.querySelectorAll(".icon-sprite [stroke-width]")].map((node) =>
            node.getAttribute("stroke-width")
        );
        expect(widths.length).toBeGreaterThan(0);
        expect(new Set(widths)).toEqual(new Set(["2.4"]));
    });
});

describe("light mode", () => {
    // the shapes live once in the theme; light mode swaps colors, except where paper needs its own texture
    it("declares only colors, apart from the metal textures paper needs", () => {
        const light = readStylesheet().match(/@media \(prefers-color-scheme: light\) \{\s*:root \{([^}]*)\}/)[1];
        const shapes = [...light.matchAll(/(--[\w-]+):\s*(?:[^;]*?)(?:gradient|drop-shadow)\(/g)].map(
            ([, name]) => name
        );
        expect(shapes.sort()).toEqual(
            [
                "--groove",
                "--metal-edge",
                "--metal-edge-bright",
                "--metal-fill",
                "--metal-line",
                "--metal-text-depth"
            ].sort()
        );
    });
});

const HEADINGS = [".about-site-title", ".lore h2"];
const expectPlainText = (selector) => {
    const heading = getComputedStyle(document.querySelector(selector));
    expect(heading.color).not.toBe("rgba(0, 0, 0, 0)");
    expect(heading.backgroundImage).toBe("none");
};

describe.each([
    ["light", []],
    ["dark", [DARK]]
])("the brass headings in %s mode", (theme, swaps) => {
    beforeEach(() => restyle(...swaps));

    it.each(HEADINGS)("give %s a flat metal finish: a top-down brass sweep, no bevel or shadow", (selector) => {
        const heading = getComputedStyle(document.querySelector(selector));
        expect(heading.color).toBe("rgba(0, 0, 0, 0)");
        expect(heading.backgroundImage).toMatch(/^linear-gradient\(180deg/);
        expect(heading.filter).toBe("none");
        expect(heading.textShadow).toBe("none");
    });

    it.each(HEADINGS)("sizes %s as large text, so its sweep may light to 3:1", (selector) => {
        expect(isLargeText(document.querySelector(selector))).toBe(true);
    });

    // on the frame, or on the page itself where About moves into the wide-screen gutter
    it.each(HEADINGS)("keep every color of %s's sweep readable for its size on the frame and the page", (selector) => {
        const heading = document.querySelector(selector);
        const stops = colorsIn(getComputedStyle(heading).backgroundImage);
        expect(stops.length).toBeGreaterThan(1);
        [groundOf(heading.parentElement), token("--color-page")].forEach((ground) =>
            stops.forEach((stop) => expect(contrast(stop, ground)).toBeGreaterThanOrEqual(neededFor(heading)))
        );
    });

    // dark mode's lit stop is already far above 4.5:1, so only light mode has a paler one to give
    it.runIf(theme === "light")("lights every heading's sweep alike, as pale as large text allows", () => {
        const lits = HEADINGS.map(
            (selector) => colorsIn(getComputedStyle(document.querySelector(selector)).backgroundImage)[0]
        );
        expect(new Set(lits).size).toBe(1);
        expect(contrast(lits[0], token("--color-page"))).toBeLessThan(4.5);
    });

    it("leave the Beta badge flat: the title's shadow falls on its letters only", () => {
        const badge = document.querySelector(".site-beta");
        for (let node = badge; node; node = node.parentElement) expect(getComputedStyle(node).filter).toBe("none");
        expect(getComputedStyle(document.querySelector(".site-title-text")).filter).toMatch(/drop-shadow/);
    });
});

describe("the subtitle under the title", () => {
    const subtitle = () => document.querySelector(".site-subtitle");

    it("is part of the heading, so a screen reader hears the whole name", () => {
        const heading = subtitle().closest("h1");
        expect(heading.textContent.replace(/\s+/g, " ").trim()).toBe(
            "Herald’s Holdfast Unofficial Forgotten Realms Name Generator Beta"
        );
    });

    it("casts the title's own shadow from the emblem", () => {
        const shadowOf = (selector) => getComputedStyle(document.querySelector(selector)).filter;
        expect(shadowOf(".site-emblem")).toMatch(/drop-shadow/);
        expect(shadowOf(".site-emblem")).toBe(shadowOf(".site-title-text"));
    });

    it("leaves the emblem unspoken, since the name is beside it", () => {
        expect(document.querySelector(".site-emblem").getAttribute("aria-hidden")).toBe("true");
    });

    it("rings the emblem in the title's own metal, lit from the top only", () => {
        const colors = [...document.querySelectorAll("#emblem-ring stop")].map((stop) => stop.getAttribute("style"));
        const metal = ["--letter-lit", "--color-bronze", "--color-bronze-deep"];
        expect(colors).toEqual(metal.map((name) => `stop-color: var(${name})`));
    });

    it("is never under the Small role on a narrow screen", () => {
        document.querySelector(".site-title").style.fontSize = "32px";
        expect(parseFloat(getComputedStyle(subtitle()).fontSize)).toBeGreaterThanOrEqual(14.4);
    });

    describe.each([
        ["light", []],
        ["dark", [DARK]]
    ])("in %s mode", (theme, swaps) => {
        beforeEach(() => restyle(...swaps));

        it("is lettered in metal, taking the title's shadow rather than doubling it", () => {
            const style = getComputedStyle(subtitle());
            expect(style.color).toBe("rgba(0, 0, 0, 0)");
            expect(style.backgroundImage).toMatch(/^linear-gradient/);
            expect(style.filter).toBe("none");
        });

        const titleMetal = () => getComputedStyle(document.querySelector(".site-title-name")).backgroundImage;

        it.runIf(theme === "dark")("uses the title's own metal, already readable as small text", () => {
            expect(getComputedStyle(subtitle()).backgroundImage).toBe(titleMetal());
        });

        it.runIf(theme === "light")("lights the title's metal only as far as bronze, as small text needs", () => {
            const stops = colorsIn(getComputedStyle(subtitle()).backgroundImage);
            expect(stops[0]).toBe(rgb(token("--color-bronze")));
            stops.forEach((stop) => expect(colorsIn(titleMetal())).toContain(stop));
        });

        it("keeps every color of its metal readable as small text on the page", () => {
            // it's large text on a wide screen, but not on a phone
            document.querySelector(".site-title").style.fontSize = "32px";
            expect(neededFor(subtitle())).toBe(4.5);
            const stops = colorsIn(getComputedStyle(subtitle()).backgroundImage);
            expect(stops.length).toBeGreaterThan(1);
            [groundOf(subtitle()), token("--color-page")].forEach((ground) =>
                stops.forEach((stop) => expect(contrast(stop, ground)).toBeGreaterThanOrEqual(4.5))
            );
        });
    });
});

describe("text roles", () => {
    // the tokens layer defines the roles; every other rule names a role, or a weight, family or style token
    it("set every font through a token, with no raw size, weight, family, style or line height", () => {
        const [, afterTokens] = readStylesheet()
            .replace(/\/\*[\s\S]*?\*\//g, "")
            .split("@layer base {");
        const declarations = afterTokens.matchAll(
            /(?<![\w-])(font(?:-size|-weight|-family|-style)?|line-height)\s*:\s*([^;]+);/g
        );
        const raw = [...declarations]
            .map(([, property, value]) => `${property}: ${value.trim()}`)
            .filter((declaration) => !/: (var\(--[\w-]+\)|inherit|normal)$/.test(declaration));
        expect(raw).toEqual([]);
    });

    it("set no word on the page smaller than the Small role, 14.4px", () => {
        renderResult(elf, new Set(), { onToggleLock: () => {}, onChoose: () => {} });
        const words = [...document.body.querySelectorAll("*:not(script, style)")].filter((node) =>
            [...node.childNodes].some((child) => child.nodeType === Node.TEXT_NODE && child.textContent.trim())
        );
        const small = words.filter((node) => sizeOf(node) < 14.4).map((node) => node.className || node.tagName);
        expect(words.length).toBeGreaterThan(100);
        expect(small).toEqual([]);
    });
});

describe("a dropdown list's scroll bar", () => {
    const fillOf = (part) => {
        const rule = scrollbarRules().find(({ selector }) => selector === `select::-webkit-scrollbar-${part}`);
        return rule?.style.backgroundColor.match(/^var\((--[\w-]+)\)$/)?.[1];
    };

    // Chromium draws the open list in its own window, where a gradient thumb and a transparent track do not show
    it.each([
        ["dark", DARK],
        ["light", ["(prefers-color-scheme: light)", ALWAYS]]
    ])("has a plain thumb that stands out from its track, the list's own color, in %s mode", (_theme, scheme) => {
        restyle(scheme);
        expect(fillOf("track")).toBe("--color-raised");
        expect(fillOf("thumb")).toBeDefined();
        expect(contrast(token(fillOf("thumb")), token("--color-raised"))).toBeGreaterThanOrEqual(3);
    });
});

describe("a word too long for its line", () => {
    it("breaks between its components, centered, instead of running off a phone's screen", () => {
        document.body.insertAdjacentHTML("beforeend", '<span class="name-word-parts"></span>');
        const word = getComputedStyle(document.querySelector("body > .name-word-parts"));
        expect(word.flexWrap).toBe("wrap");
        expect(word.justifyContent).toBe("center");
    });
});

describe("forced colors", () => {
    beforeEach(asForcedColors);

    it.each(HEADINGS)("shows %s as plain text", expectPlainText);

    it("draws an open disclosure's arrow in the system text color, as a closed one", () => {
        const details = document.querySelector("details");
        const arrow = () => getComputedStyle(details.querySelector("summary"), "::before");
        const closed = arrow().backgroundColor;
        details.open = true;
        expect(arrow().backgroundImage).toBe("none");
        expect(arrow().backgroundColor).toBe(closed);
    });

    it("leaves the scroll bars to the system, since the brass thumb is a gradient forced colors drop", () => {
        restyle();
        const rules = scrollbarRules();
        expect(rules.length).toBeGreaterThan(0);
        rules.forEach(({ conditions }) => expect(conditions).toMatch(/not \(forced-colors: active\)/));
    });

    it("keeps the - nearer the words it takes away: those before it, not the surname it leads", () => {
        const step = '<button class="name-structure-step"></button>';
        document.body.insertAdjacentHTML(
            "beforeend",
            `<div class="name-card-dials"><span class="name-word-parts">${step}<i></i>${step}</span></div>`
        );
        const [before, after] = document.querySelectorAll("body > .name-card-dials .name-structure-step");
        const px = (node, property) => parseFloat(getComputedStyle(node)[property]);
        const wordGap = px(document.querySelector("body > .name-card-dials"), "columnGap");
        const fromWordBefore = wordGap + px(before, "marginInlineStart");
        expect(fromWordBefore).toBeCloseTo(px(after, "marginInlineStart"));
        expect(fromWordBefore).toBeGreaterThan(0);
        expect(px(before, "marginInlineEnd")).toBeCloseTo(wordGap);
    });

    it("keeps a plain ring round the + / -, a hovered empty slot too", () => {
        document.body.insertAdjacentHTML(
            "beforeend",
            '<button class="name-structure-step">+</button><button class="name-structure-step is-slot">+</button>'
        );
        const [step, slot] = document.querySelectorAll("body > .name-structure-step");
        hover(slot);
        [step, slot].forEach((node) => expect(getComputedStyle(node).borderTopColor).toBe("rgb(0, 0, 0)"));
    });

    it("shows the title in the system text color, with no metal fill or shadow", () => {
        const title = getComputedStyle(document.querySelector(".site-title"));
        expect(title.color).not.toBe("rgba(0, 0, 0, 0)");
        expect(title.filter).toBe("none");
        const subtitle = getComputedStyle(document.querySelector(".site-subtitle"));
        expect(subtitle.color).not.toBe("rgba(0, 0, 0, 0)");
        expect(subtitle.backgroundImage).toBe("none");
    });

    it("gives controls a plain system border and the browser's own select arrow", () => {
        // jsdom resolves the system color ButtonText to black
        expect(getComputedStyle(document.querySelector("select")).borderTopColor).toBe("rgb(0, 0, 0)");
        expect(getComputedStyle(document.querySelector("select")).appearance).toBe("auto");
    });

    it("drops the brass underline under name components for the plain line", () => {
        renderResult(elf, new Set(), { onToggleLock: () => {}, onChoose: () => {} });
        expect(getComputedStyle(document.querySelector(".name-part-text")).borderImageSource).toBe("none");
    });
});

describe("print", () => {
    beforeEach(asPrint);

    it.each(HEADINGS)("prints %s as plain text", expectPlainText);

    it("prints the title in plain bronze, with no metal fill or shadow", () => {
        const title = getComputedStyle(document.querySelector(".site-title"));
        expect(title.color).toBe(rgb(token("--color-bronze")));
        expect(title.filter).toBe("none");
        const subtitle = getComputedStyle(document.querySelector(".site-subtitle"));
        expect(subtitle.color).toBe(rgb(token("--color-bronze")));
        expect(subtitle.backgroundImage).toBe("none");
    });

    it("gives controls and name components a plain border line, since printing drops the metal backgrounds", () => {
        renderResult(elf, new Set(), { onToggleLock: () => {}, onChoose: () => {} });
        expect(getComputedStyle(document.querySelector("select")).borderTopColor).not.toBe("rgba(0, 0, 0, 0)");
        expect(getComputedStyle(document.querySelector(".name-part-text")).borderImageSource).toBe("none");
    });

    it("prints the + / - with a plain ring, since its metal ring is a background", () => {
        document.body.insertAdjacentHTML("beforeend", '<button class="name-structure-step">+</button>');
        expect(getComputedStyle(document.querySelector("body > .name-structure-step")).borderTopColor).not.toBe(
            "rgba(0, 0, 0, 0)"
        );
    });
});

describe("Back to Top link at the end of a species' lore", () => {
    const backLink = () => document.querySelector(".lore-back");
    beforeEach(() => wireLore({ onLinkClick: () => {} }));

    it("is drawn as an icon button, not as an amber underlined link", () => {
        const style = getComputedStyle(backLink());
        const copy = getComputedStyle(document.querySelector("#copyButton"));
        expect(style.textDecorationLine).toBe("none");
        expect(style.color).toBe(copy.color);
        expect(style.color).not.toBe(getComputedStyle(document.querySelector(".lore a")).color);
        expect(style.width).toBe(copy.width);
    });

    it("is square, the size of the privacy dialog's Close button", () => {
        const close = getComputedStyle(document.querySelector(".privacy-dialog-close button"));
        const style = getComputedStyle(backLink());
        expect(style.width).toBe(close.width);
        expect(style.height).toBe(close.height);
    });

    it("has the buttons' metal edge, and a plain line where forced colors and print drop it", () => {
        expect(getComputedStyle(backLink()).borderStyle).toBe("solid");
        expect(getComputedStyle(backLink()).borderWidth).toBe(
            getComputedStyle(document.querySelector("#copyButton")).borderWidth
        );
        expect(readStylesheet()).toMatch(/@media print \{\s+button,\s+select,\s+\.lore-back \{/);
        expect(readStylesheet()).toMatch(/@media \(forced-colors: active\) \{\s+button,\s+select,\s+\.lore-back \{/);
    });

    it("keeps its word to the left of the arrow, level with it, so the button never moves", () => {
        const word = getComputedStyle(backLink().querySelector(".button-word"));
        expect(word.position).toBe("absolute");
        expect(word.insetInlineStart).toBe("auto");
        expect(word.insetBlockEnd).toBe("auto");
    });

    it("leaves room above the name card it returns to", () => {
        expect(
            parseFloat(getComputedStyle(document.querySelector("#nameCard")).scrollMarginBlockStart)
        ).toBeGreaterThan(0);
    });
});

describe("link to the lore ending the sources panel", () => {
    it("adds no paragraph margin of its own, so the card ends as far below it as below its closed summary", () => {
        renderResult(elf, new Set(), {});
        const style = getComputedStyle(document.querySelector(".name-sources-lore"));
        expect([style.marginBlockStart, style.marginBlockEnd]).toEqual(["0px", "0px"]);
    });
});

describe("the scene beside the page", () => {
    const BESIDE = ["(min-width: 96rem)", ALWAYS];
    const DAY = ["(prefers-color-scheme: light)", ALWAYS];
    const scene = (name) =>
        getComputedStyle(document.querySelector(".site-backdrop")).getPropertyValue(`--scene-${name}`).trim();

    it.each([
        [ALWAYS, "block"],
        [NEVER, "none"]
    ])("is there from 62rem wide, the width at which js/scene.js draws it (%s)", (width, display) => {
        restyle(["(min-width: 62rem)", width]);
        expect(getComputedStyle(document.querySelector(".site-backdrop")).display).toBe(display);
    });

    it("colors every part the drawing names, since a part without a rule is drawn black", () => {
        const styled = readStylesheet();
        const named = new Set([...readScene().matchAll(/class="([^"]+)"/g)].flatMap(([, names]) => names.split(" ")));
        // found by js/scene.js, which only places them
        const placed = ["scene-gutter", "scene-sky", "scene-drop", "scene-lit"];
        const missing = [...named].filter(
            (name) => !placed.includes(name) && !new RegExp(`\\.${name}(?![\\w-])`).test(styled)
        );
        expect(missing).toEqual([]);
    });

    it.each([
        ["dark", [DARK, BESIDE]],
        ["light", [DAY, BESIDE]]
    ])("keeps the About text readable on the sky, haze and far mountain in %s mode", (_, media) => {
        restyle(...media);
        for (const selector of [".about-site-title", ".about-site-intro", ".about-site-term", ".about-site-detail"]) {
            const { color } = getComputedStyle(document.querySelector(selector));
            for (const ground of ["sky-1", "sky-2", "sky-3", "haze-1", "haze-2", "far-1", "far-2"]) {
                expect(contrast(color, scene(ground)), `${selector} on ${ground}`).toBeGreaterThanOrEqual(4.5);
            }
        }
    });
});
