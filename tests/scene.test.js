import { beforeEach, describe, expect, it, vi } from "vitest";
import { placeScene, wireScene } from "../js/scene.js";
import { readPage, readScene } from "./helpers/files.js";

// The frame is 992px wide in the middle of the window; the scene is drawn 1920 by 1080 and scaled to cover the window.
const FRAME = 992;
const windowOf = (width, height, changes = {}) => ({
    width,
    height,
    frame: FRAME,
    isDay: false,
    about: null,
    ...changes
});
const toWindow = (width, height) => {
    const scale = Math.max(width / 1920, height / 1080);
    return (x) => (x - (1920 - width / scale) / 2) * scale;
};

describe("placing the scene", () => {
    it.each([
        [1100, 800],
        [1280, 720],
        [1536, 730],
        [1920, 970],
        [2560, 1300],
        [3840, 1900]
    ])("keeps the tower and the moon or sun whole in the strip beside the frame at %i by %i", (width, height) => {
        const inWindow = toWindow(width, height);
        const frameStart = (width - FRAME) / 2;
        for (const [isDay, radius] of [
            [false, 27],
            [true, 54]
        ]) {
            const { tower, light } = placeScene(windowOf(width, height, { isDay }));
            const towerHalf = 43 * tower.size;
            expect(inWindow(tower.x + (248 - 222) * tower.size - towerHalf)).toBeGreaterThan(0);
            expect(inWindow(tower.x + (248 - 222) * tower.size + towerHalf)).toBeLessThan(frameStart);
            expect(inWindow(light.x - radius * tower.size)).toBeGreaterThan(0);
            expect(inWindow(light.x + radius * tower.size)).toBeLessThan(frameStart);
        }
    });

    it("draws the tower at full size only where the strip has room for it", () => {
        expect(placeScene(windowOf(1920, 970)).tower.size).toBe(1);
        expect(placeScene(windowOf(1280, 720)).tower.size).toBeLessThan(0.9);
    });

    it("keeps the moon and sun above the hills in a narrow strip", () => {
        expect(placeScene(windowOf(1100, 800)).light.y).toBeLessThanOrEqual(345);
        expect(placeScene(windowOf(1100, 800, { isDay: true })).light.y).toBeLessThanOrEqual(410);
    });

    it("lowers the land on the right to just below the About text, and only when the text would run into it", () => {
        const longText = placeScene(windowOf(1920, 970, { about: { bottom: 760, right: 1700 } }));
        expect(longText.drop).toBeGreaterThan(0);
        const longer = placeScene(windowOf(1920, 970, { about: { bottom: 800, right: 1700 } }));
        expect(longer.drop - longText.drop).toBeCloseTo(40);
        expect(placeScene(windowOf(1920, 970, { about: { bottom: 300, right: 1700 } })).drop).toBe(0);
        expect(placeScene(windowOf(1920, 970)).drop).toBe(0);
    });

    it("leaves out the tall pine on the right only where the About text reaches it", () => {
        expect(placeScene(windowOf(1920, 970, { about: { bottom: 700, right: 1800 } })).isPineCrowded).toBe(true);
        expect(placeScene(windowOf(1920, 970, { about: { bottom: 700, right: 1600 } })).isPineCrowded).toBe(false);
        expect(placeScene(windowOf(1920, 970)).isPineCrowded).toBe(false);
    });

    it("lowers the land further where the About text stands over its trees", () => {
        const dropUnder = (right) => placeScene(windowOf(1920, 970, { about: { bottom: 760, right } })).drop;
        expect(dropUnder(1800)).toBeGreaterThan(dropUnder(1600));
    });
});

// jsdom answers no media queries; this answers them for a window of a given width and a person's preferences
function fakeMedia() {
    const asked = new Map();
    const state = { widthInRem: 120, preferences: new Set() };
    const holds = (condition) => {
        const [, opposite] = condition.match(/^\(not (\(.+\))\)$/) ?? [];
        if (opposite) return !holds(opposite);
        const [, minWidth] = condition.match(/^\(min-width: ([\d.]+)rem\)$/) ?? [];
        if (minWidth) return state.widthInRem >= Number(minWidth);
        return condition === "screen" || state.preferences.has(condition);
    };
    const answer = (text) => text.split(" and ").every(holds);
    return {
        matchMedia(text) {
            if (!asked.has(text)) asked.set(text, Object.assign(new EventTarget(), { matches: answer(text) }));
            return asked.get(text);
        },
        change({ widthInRem = state.widthInRem, preferences = [...state.preferences] }) {
            Object.assign(state, { widthInRem, preferences: new Set(preferences) });
            for (const [text, query] of asked) {
                if (query.matches === answer(text)) continue;
                query.matches = answer(text);
                query.dispatchEvent(new Event("change"));
            }
        }
    };
}
const LIGHT = "(prefers-color-scheme: light)";
const LESS_MOTION = "(prefers-reduced-motion: reduce)";
const FORCED_COLORS = "(forced-colors: active)";

describe("the backdrop", () => {
    let media, watched, frames, fetched;
    const failed = vi.fn();
    const backdrop = () => document.querySelector(".site-backdrop");
    const layers = () => [...backdrop().querySelectorAll("[data-speed]")];
    const shiftOf = (layer) => Number(layer.style.transform.match(/translateY\((-?[\d.]+)px\)/)[1]);
    const box = (selector, { left = 0, top = 0, width, height }) => {
        document.querySelector(selector).getBoundingClientRect = () => new DOMRect(left, top, width, height);
    };
    const resize = (selector) =>
        watched.filter(({ node }) => node.matches(selector)).forEach(({ onChange }) => onChange());
    const drawFrame = () => frames.splice(0).forEach((draw) => draw());
    const scrollTo = (y) => {
        window.scrollY = y;
        window.dispatchEvent(new Event("scroll"));
    };
    const scrollAndDraw = (y) => {
        scrollTo(y);
        drawFrame();
    };
    const numbersIn = (selector) =>
        backdrop()
            .querySelector(selector)
            .getAttribute("transform")
            .match(/-?[\d.]+/g)
            .map(Number);
    const towerSize = () => numbersIn(".scene-gutter")[2];
    const drop = () => numbersIn(".scene-drop")[1];
    const drawn = () => vi.waitFor(() => expect(layers().length).toBeGreaterThan(5));

    beforeEach(() => {
        document.documentElement.innerHTML = readPage();
        media = fakeMedia();
        watched = [];
        frames = [];
        fetched = [];
        failed.mockClear();
        vi.stubGlobal("matchMedia", media.matchMedia);
        vi.stubGlobal("requestAnimationFrame", (draw) => frames.push(draw));
        vi.stubGlobal(
            "ResizeObserver",
            class {
                constructor(onChange) {
                    this.onChange = onChange;
                }
                observe(node) {
                    watched.push({ node, onChange: this.onChange });
                }
            }
        );
        vi.stubGlobal("fetch", async (path) => {
            fetched.push(path);
            return { ok: true, text: async () => readScene() };
        });
        window.scrollY = 0;
        box(".site-backdrop", { width: 1920, height: 1080 });
        box(".site-frame", { left: 464, width: 992, height: 5000 });
        box(".about-site", { left: 1480, width: 224, height: 500 });
    });

    it("downloads nothing on a phone or narrow window, and draws once the window is wide enough", async () => {
        media.change({ widthInRem: 61 });
        wireScene(failed);
        expect(fetched).toEqual([]);
        media.change({ widthInRem: 62 });
        await drawn();
        media.change({ widthInRem: 61 });
        media.change({ widthInRem: 62 });
        expect(fetched).toEqual([expect.stringMatching(/^scene\.svg/)]);
    });

    it("downloads nothing in forced colors, where the backdrop is hidden", () => {
        media.change({ preferences: [FORCED_COLORS] });
        wireScene(failed);
        expect(fetched).toEqual([]);
    });

    it("raises near layers faster than far ones as the page scrolls, easing to a stop on a long page", async () => {
        wireScene(failed);
        await drawn();
        expect(layers().every((layer) => shiftOf(layer) === 0)).toBe(true);
        scrollAndDraw(400);
        const shifts = layers().map(shiftOf);
        expect(shifts).toEqual([...shifts].sort((a, b) => b - a));
        expect(shifts.at(-1)).toBeLessThan(shifts[0] * 10);
        expect(shifts.at(-1)).toBeLessThan(-200);
        scrollAndDraw(8000);
        const nearly = shiftOf(layers().at(-1));
        expect(nearly).toBeLessThan(shifts.at(-1));
        scrollAndDraw(20000);
        expect(Math.abs(shiftOf(layers().at(-1)) - nearly)).toBeLessThan(1);
    });

    it("moves the layers once a frame, however often the page scrolls in it", async () => {
        wireScene(failed);
        await drawn();
        scrollTo(100);
        // pages left by earlier tests still listen, so count from here
        const asked = frames.length;
        expect(asked).toBeGreaterThan(0);
        scrollTo(200);
        expect(frames).toHaveLength(asked);
    });

    it("moves the layers as far as the drawing is enlarged", async () => {
        wireScene(failed);
        await drawn();
        scrollAndDraw(400);
        const shift = shiftOf(layers().at(-1));
        box(".site-backdrop", { width: 3840, height: 2160 });
        resize(".site-backdrop");
        expect(shiftOf(layers().at(-1))).toBeCloseTo(shift * 2);
    });

    it("holds still for a person who asks for reduced motion, whenever they ask", async () => {
        media.change({ preferences: [LESS_MOTION] });
        wireScene(failed);
        await drawn();
        scrollAndDraw(400);
        expect(layers().every((layer) => shiftOf(layer) === 0)).toBe(true);
        media.change({ preferences: [] });
        expect(shiftOf(layers().at(-1))).toBeLessThan(0);
    });

    it("places the sky again when the theme changes", async () => {
        wireScene(failed);
        await drawn();
        const night = numbersIn(".scene-sky");
        media.change({ preferences: [LIGHT] });
        expect(numbersIn(".scene-sky")).not.toEqual(night);
    });

    it("shrinks the tower and moves the sky into the narrower strip when the window is resized", async () => {
        wireScene(failed);
        await drawn();
        const sky = numbersIn(".scene-sky");
        expect(towerSize()).toBe(1);
        box(".site-backdrop", { width: 1280, height: 720 });
        box(".site-frame", { left: 144, width: 992, height: 5000 });
        resize(".site-backdrop");
        expect(towerSize()).toBeLessThan(1);
        expect(numbersIn(".scene-sky")).not.toEqual(sky);
    });

    it("lights the land from where the moon or sun hangs", async () => {
        wireScene(failed);
        await drawn();
        const [x, y] = numbersIn(".scene-sky");
        for (const haze of backdrop().querySelectorAll(".scene-lit")) {
            expect([haze.getAttribute("cx"), haze.getAttribute("cy")].map(Number)).toEqual([x, y]);
        }
    });

    it("keeps its place while hidden, when nothing has a size", async () => {
        wireScene(failed);
        await drawn();
        const placed = numbersIn(".scene-gutter");
        box(".site-backdrop", { width: 0, height: 0 });
        resize(".site-backdrop");
        expect(numbersIn(".scene-gutter")).toEqual(placed);
    });

    it("lowers the right-hand land only for About text that stands beside the frame", async () => {
        box(".about-site", { left: 1480, width: 224, height: 800 });
        wireScene(failed);
        await drawn();
        expect(drop()).toBeGreaterThan(0);
        box(".about-site", { left: 544, width: 832, height: 800 });
        resize(".about-site");
        expect(drop()).toBe(0);
    });

    it("lowers the right-hand land with About text that a taller header pushes down", async () => {
        box(".about-site", { left: 1480, width: 224, height: 800 });
        wireScene(failed);
        await drawn();
        const before = drop();
        box(".about-site", { left: 1480, top: 70, width: 224, height: 800 });
        resize(".site-header");
        expect(drop() - before).toBeCloseTo(70);
    });

    it("keeps the right-hand land where it was when the window is resized partway down the page", async () => {
        box(".about-site", { left: 1480, width: 224, height: 800 });
        wireScene(failed);
        await drawn();
        const atTop = drop();
        scrollAndDraw(400);
        box(".about-site", { left: 1480, top: -400, width: 224, height: 800 });
        resize(".site-backdrop");
        expect(drop()).toBeCloseTo(atTop);
    });

    it("hides the tall pine while the About text reaches it", async () => {
        box(".about-site", { left: 1580, width: 224, height: 500 });
        wireScene(failed);
        await drawn();
        const pine = backdrop().querySelector(".scene-lone-pine");
        expect(pine.hasAttribute("hidden")).toBe(true);
        box(".about-site", { left: 1480, width: 224, height: 500 });
        resize(".about-site");
        expect(pine.hasAttribute("hidden")).toBe(false);
    });

    it.each([
        ["cannot be loaded", { ok: false, status: 503 }],
        ["arrives cut off", { ok: true, text: async () => readScene().slice(0, 60000) }],
        [
            "arrives cut off and the browser keeps the start, as Chrome does",
            { ok: true, text: async () => readScene().replace("<defs>", "<parsererror>Cut off</parsererror><defs>") }
        ],
        ["is another page, such as a Wi-Fi sign-in", { ok: true, text: async () => "<html><p>Sign in</p></html>" }]
    ])("leaves the plain sky and reports the error when the drawing %s", async (_, response) => {
        vi.stubGlobal("fetch", async () => response);
        wireScene(failed);
        await vi.waitFor(() => expect(failed).toHaveBeenCalledTimes(1));
        expect(backdrop().childNodes).toHaveLength(0);
    });
});
