import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NEW_SITE, openMover, opened, pressMove, shownOnLeaving } from "./helpers/mover.js";

const $ = (id) => document.getElementById(id);
const save = (...names) =>
    localStorage.setItem("faerunNameFavorites", JSON.stringify(names.map((name) => ({ name, savedAt: 1 }))));

// what a browser too old to compress the names does
async function pressAndFail() {
    vi.spyOn(console, "error").mockImplementation(() => {});
    save("Ilsevel");
    await openMover();
    vi.stubGlobal("CompressionStream", undefined);
    $("moverButton").click();
    await vi.waitFor(() => expect($("moverError").textContent).toContain("couldn’t be moved"));
}

beforeEach(() => {
    opened.length = 0;
    shownOnLeaving.length = 0;
});
afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe("the mover page", () => {
    it("says what this browser holds and moves nothing until the button is pressed", async () => {
        save("Ilsevel", "Aerith");
        await openMover();
        expect($("moverOffer").hidden).toBe(false);
        expect($("moverHolds").textContent).toBe(
            "This browser holds 2 saved names, along with any recent names and settings."
        );
        expect(opened).toEqual([]);
        expect(await pressMove()).toMatch(/^https:\/\/heraldsholdfast\.com\/#moved=[\w-]+$/);
    });

    it("says the move is needed once, and in each browser that holds names", async () => {
        save("Ilsevel");
        await openMover();
        const offer = $("moverOffer").textContent.replace(/\s+/g, " ");
        expect(offer).toContain("You only need to do this once in this browser.");
        expect(offer).toContain("another browser or on another device");
    });

    it("counts one name as one", async () => {
        save("Ilsevel");
        await openMover();
        expect($("moverHolds").textContent).toContain("1 saved name,");
    });

    it.each([
        ["a recent name", "faerunNameHistory", '[{"name":"Aerith"}]'],
        ["a setting switched off", "faerunNameSetting.expandedVariety", "false"],
        ["a sort order", "faerunNameSetting.savedNamesSort", '"name"']
    ])("offers the move for %s alone", async (_what, key, value) => {
        localStorage.setItem(key, value);
        await openMover();
        expect($("moverHolds").textContent).toBe("This browser holds your recent names and settings.");
        expect(opened).toEqual([]);
    });

    it.each([
        ["nothing", {}],
        ["only a cookie answer", { analytics_consent: "true" }],
        ["emptied lists", { faerunNameFavorites: "[]", faerunNameHistory: "[]" }],
        ["unreadable lists", { faerunNameFavorites: "[{", faerunNameHistory: '{"name":"x"}' }],
        ["records without a name", { faerunNameFavorites: '[null,{},{"name":""}]' }]
    ])("sends a visitor who holds %s straight on", async (_what, stored) => {
        Object.entries(stored).forEach(([key, value]) => localStorage.setItem(key, value));
        await openMover();
        expect(opened).toEqual([NEW_SITE]);
        expect($("moverOffer").hidden).toBe(true);
    });

    it("sends a visitor straight on when the browser blocks storage, even on a reset", async () => {
        const blocked = () => {
            throw new Error("blocked");
        };
        vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked, removeItem: blocked });
        await openMover("?reset");
        expect(opened).toEqual([NEW_SITE]);
    });

    it("sends a visitor who has moved straight on, with the names again in case they never arrived", async () => {
        save("Ilsevel");
        await openMover();
        await pressMove();
        expect(localStorage.getItem("faerunNameMove")).not.toBeNull();
        await openMover();
        await vi.waitFor(() => expect(opened).toHaveLength(2));
        expect(opened[1]).toMatch(/#moved=/);
        expect($("moverOffer").hidden).toBe(true);
    });

    it.each([
        ["2 saved names", () => save("Ilsevel", "Aerith"), "Moving your 2 saved names"],
        ["1 saved name", () => save("Ilsevel"), "Moving your 1 saved name"],
        [
            "only settings",
            () => localStorage.setItem("faerunNameSetting.expandedVariety", "true"),
            "Moving your recent names and settings"
        ]
    ])("shows that %s are on the way before it leaves", async (_what, store, said) => {
        store();
        await openMover();
        expect($("moverDone").classList).not.toContain("is-shown");
        await pressMove();
        expect(shownOnLeaving).toEqual([`${said} to Herald’s Holdfast…`]);
        expect($("moverDone").classList).toContain("is-shown");
        expect($("moverOffer").hidden).toBe(true);
    });

    it("does not hold up a visitor who has already moved", async () => {
        save("Ilsevel");
        await openMover();
        await pressMove();
        await openMover();
        await vi.waitFor(() => expect(opened).toHaveLength(2));
        expect(shownOnLeaving).toHaveLength(1);
    });

    it("offers the move again after a reset, for testing", async () => {
        save("Ilsevel");
        await openMover();
        await pressMove();
        await openMover("?reset");
        expect($("moverOffer").hidden).toBe(false);
        expect(opened).toHaveLength(1);
    });

    it("says so when the names can't be packed, stays, and can be tried again", async () => {
        await pressAndFail();
        expect(console.error).toHaveBeenCalled();
        expect(opened).toEqual([]);
        expect($("moverButton").disabled).toBe(false);
        expect(document.activeElement).toBe($("moverButton"));
        await openMover();
        expect($("moverOffer").hidden).toBe(false);
        vi.unstubAllGlobals();
        expect(await pressMove()).toMatch(/#moved=/);
    });

    it("clears the error when tried again, and packs once however often it is pressed", async () => {
        await pressAndFail();
        vi.unstubAllGlobals();
        $("moverButton").click();
        $("moverButton").click();
        expect($("moverError").textContent).toBe("");
        await vi.waitFor(() => expect(opened).toHaveLength(1));
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(opened).toHaveLength(1);
    });

    it("shows the new address in words, so a visitor sees where the button leads", async () => {
        await openMover();
        expect(document.querySelector(".mover-title + p").textContent).toContain("heraldsholdfast.com");
    });

    it("always has a plain link to the new site", async () => {
        await openMover();
        expect(document.querySelector(`main a[href="${NEW_SITE}"]`).closest("[hidden]")).toBeNull();
    });

    it("lets search engines follow it to the new site, and names that as the page to list", async () => {
        await openMover();
        expect(document.querySelector('meta[name="robots"]')).toBeNull();
        expect(document.querySelector('link[rel="canonical"]').href).toBe(NEW_SITE);
        expect(document.querySelector('meta[property="og:url"]').content).toBe(NEW_SITE);
    });
});
