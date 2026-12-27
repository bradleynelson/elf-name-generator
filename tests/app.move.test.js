import { beforeEach, describe, expect, it } from "vitest";
import { addFavorite, loadFavorites, saveSetting } from "../js/favorites.js";
import { leaveOldSite } from "./helpers/mover.js";
import { $, reported, setUpPage, startPage } from "./helpers/page.js";
import { savedBy420 } from "./helpers/storedNames.js";

const arriveWith = async (hash) => {
    window.history.replaceState(null, "", `/${hash}`);
    await startPage();
};
async function packUp(...names) {
    localStorage.clear();
    names.forEach((name) => addFavorite({ ...savedBy420, name }));
    saveSetting("expandedVariety", true);
    return new URL(await leaveOldSite()).hash;
}

beforeEach(setUpPage);

describe("arriving from the old address", () => {
    it("shows the moved names in Saved Names, applies the settings and says so", async () => {
        await arriveWith(await packUp("Ilsevel", "Aerith"));
        expect($("favoritesList").textContent).toContain("Ilsevel");
        expect($("expandedToggle").getAttribute("aria-pressed")).toBe("true");
        expect($("moveMessage").textContent).toContain("Your 2 saved names have been successfully migrated.");
        expect($("moveMessage").querySelector("use").getAttribute("href")).toBe("#icon-check");
        $("moveMessage").querySelector("button").click();
        expect(document.activeElement).toBe($("favoritesTitle"));
    });

    it("says so above the name card, where a phone shows it without scrolling", async () => {
        await arriveWith(await packUp("Ilsevel"));
        expect($("nameCard").previousElementSibling).toBe($("moveMessage"));
    });

    it("counts one name as one", async () => {
        await arriveWith(await packUp("Ilsevel"));
        expect($("moveMessage").textContent).toContain("Your 1 saved name has been successfully migrated.");
    });

    it("welcomes a visitor who brought no new saved names", async () => {
        await arriveWith(await packUp());
        expect($("moveMessage").textContent).toContain("Everything this browser kept at Espruar.com is here.");
        expect($("moveMessage").querySelector("button")).toBeNull();
    });

    it("says where the names still are when they can't be read, and works as usual", async () => {
        await arriveWith("#moved=damaged");
        expect($("moveMessage").textContent).toContain("still safe at Espruar.com");
        expect(reported[0][1]).toBe("page");
        expect($("nameText").textContent).not.toBe("");
        expect(loadFavorites()).toEqual([]);
    });

    it("says nothing on an ordinary visit", async () => {
        await arriveWith("");
        expect($("moveMessage").childElementCount).toBe(0);
    });
});
