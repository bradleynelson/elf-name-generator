import { gzipSync } from "node:zlib";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    addFavorite,
    getSavedNameState,
    loadFavorites,
    loadHistory,
    loadSetting,
    MAX_FAVORITES,
    MAX_HISTORY,
    removeFavorite,
    saveHistory,
    saveSetting
} from "../js/favorites.js";
import { receiveMove } from "../js/siteMove.js";
import { leaveOldSite, openMover, opened, pressMove } from "./helpers/mover.js";
import { savedBy415, savedBy420 } from "./helpers/storedNames.js";

const result = (name) => ({ ...savedBy420, name });
const savedNames = () => loadFavorites().map((record) => record.name);
const historyNames = () => loadHistory().map((past) => past.name);
const store = (names) =>
    localStorage.setItem("faerunNameFavorites", JSON.stringify(names.map((name) => ({ name, result: result(name) }))));
const open = (link) => {
    window.history.replaceState(null, "", `/${new URL(link).hash}`);
    return receiveMove();
};

beforeEach(() => {
    opened.length = 0;
    window.history.replaceState(null, "", "/");
});

describe("moving saved data to the new site", () => {
    it("carries saved names, history and settings over", async () => {
        addFavorite(result("Ilsevel"));
        saveHistory([result("Aerith")]);
        saveSetting("expandedVariety", true);
        saveSetting("savedNamesSort", "name");
        const before = loadFavorites();
        expect(await open(await leaveOldSite())).toEqual({ added: 1 });
        expect(loadFavorites()).toEqual(before);
        expect(historyNames()).toEqual(["Aerith"]);
        expect(loadSetting("expandedVariety", null)).toBe(true);
        expect(loadSetting("savedNamesSort", null)).toBe("name");
    });

    it("carries names from older versions, text-only ones included", async () => {
        const records = [
            { name: "Thorin Ironfist", generatorType: "dwarven", savedAt: 1 },
            { name: savedBy415.name, result: savedBy415 }
        ];
        localStorage.setItem("faerunNameFavorites", JSON.stringify(records));
        const before = loadFavorites();
        await open(await leaveOldSite());
        expect(loadFavorites()).toEqual(before);
    });

    it("carries a damaged name as it is, so it is still listed and can be copied", async () => {
        const damaged = { name: "Ilsevel", savedAt: 1, result: { name: "Ilsevel", subrace: "moon-elf", parts: [] } };
        localStorage.setItem(
            "faerunNameFavorites",
            JSON.stringify([damaged, { name: "Aerith", result: result("Aerith") }])
        );
        expect(await open(await leaveOldSite())).toEqual({ added: 2 });
        expect(loadFavorites()[0]).toEqual(damaged);
        expect(loadFavorites().map(getSavedNameState)).toEqual(["damaged", "shown"]);
    });

    it("leaves the cookie answer behind, so the new site asks again", async () => {
        addFavorite(result("Ilsevel"));
        localStorage.setItem("analytics_consent", "true");
        await open(await leaveOldSite());
        expect(localStorage.getItem("analytics_consent")).toBeNull();
    });

    it("adds to what the new site holds and replaces nothing", async () => {
        store(["Moved", "Both"]);
        saveHistory([result("Old roll"), result("Both rolls")]);
        saveSetting("expandedVariety", true);
        const link = await leaveOldSite();
        localStorage.setItem("faerunNameFavorites", JSON.stringify([{ name: "Both", savedAt: 7 }, { name: "New" }]));
        saveHistory([result("New roll"), result("Both rolls")]);
        saveSetting("expandedVariety", false);
        expect(await open(link)).toEqual({ added: 1 });
        expect(savedNames()).toEqual(["Moved", "Both", "New"]);
        expect(loadFavorites()[1].savedAt).toBe(7);
        expect(historyNames()).toEqual(["New roll", "Both rolls", "Old roll"]);
        expect(loadSetting("expandedVariety", null)).toBe(false);
        expect(loadSetting("savedNamesSort", null)).toBeNull();
    });

    it("moves a full list whole, even when that takes the new list past its limit", async () => {
        store(Array.from({ length: MAX_FAVORITES }, (_, i) => `Name${i}`));
        saveHistory(Array.from({ length: MAX_HISTORY }, (_, i) => result(`Roll${i}`)));
        const link = await leaveOldSite();
        store(["Here first"]);
        saveHistory([result("Rolled here")]);
        expect(await open(link)).toEqual({ added: MAX_FAVORITES });
        expect(savedNames()).toHaveLength(MAX_FAVORITES + 1);
        expect(historyNames()).toHaveLength(MAX_HISTORY);
        expect(historyNames()[0]).toBe("Rolled here");
    });

    it("runs once: a name deleted on the new site stays deleted when the old address sends its names again", async () => {
        addFavorite(result("Ilsevel"));
        await openMover();
        const first = await pressMove();
        await openMover();
        await vi.waitFor(() => expect(opened).toHaveLength(2));
        localStorage.clear();
        await open(first);
        expect(JSON.parse(localStorage.getItem("faerunNameMovesReceived"))).toHaveLength(1);
        removeFavorite("Ilsevel");
        expect(await open(opened[1])).toBeNull();
        expect(savedNames()).toEqual([]);
    });

    it("counts as a new move after a reset, for testing", async () => {
        addFavorite(result("Ilsevel"));
        await openMover();
        const first = await pressMove();
        await openMover("?reset");
        const second = await pressMove();
        localStorage.clear();
        await open(first);
        removeFavorite("Ilsevel");
        expect(await open(second)).toEqual({ added: 1 });
    });

    it("takes the data out of the address at once, keeping the rest of it", async () => {
        addFavorite(result("Ilsevel"));
        const { hash } = new URL(await leaveOldSite());
        window.history.replaceState(null, "", `/?analytics_debug${hash}`);
        const received = receiveMove();
        expect(location.href).toMatch(/\/\?analytics_debug$/);
        await received;
    });

    it("leaves other addresses alone", async () => {
        window.history.replaceState(null, "", "/#lore-humans");
        expect(await receiveMove()).toBeNull();
        expect(location.hash).toBe("#lore-humans");
    });

    it("reports a damaged link and changes nothing", async () => {
        store(["Here first"]);
        const { error } = await open("https://new.example/#moved=not-a-package");
        expect(error).toBeInstanceOf(Error);
        expect(savedNames()).toEqual(["Here first"]);
    });

    it("takes no more than a full list, and no junk, from a link someone made up", async () => {
        const favorites = [null, {}, ...Array.from({ length: MAX_FAVORITES + 1 }, (_, i) => ({ name: `Name${i}` }))];
        const zipped = gzipSync(JSON.stringify({ id: "made-up", data: { favorites, history: [null], settings: {} } }));
        expect(await open(`https://new.example/#moved=${zipped.toString("base64url")}`)).toEqual({
            added: MAX_FAVORITES
        });
        expect(historyNames()).toEqual([]);
    });

    it("can be tried again when the new site's storage refuses", async () => {
        addFavorite(result("Ilsevel"));
        const link = await leaveOldSite();
        const refuse = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
            throw new Error("full");
        });
        expect((await open(link)).error).toBeInstanceOf(Error);
        refuse.mockRestore();
        expect(await open(link)).toEqual({ added: 1 });
    });
});
