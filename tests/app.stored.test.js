import { beforeEach, describe, expect, it } from "vitest";
import { $, roll, startPage, textButton, setUpPage } from "./helpers/page.js";
import { createGeneratorFor } from "../js/core/generators.js";
import { readSpeciesData } from "./helpers/nameData.js";
import { sample } from "./helpers/random.js";
import { drowSavedBy415, savedBy415 } from "./helpers/storedNames.js";

// The page as it starts with names an earlier visit, or another tab, left in the browser.

beforeEach(setUpPage);

/** A female roll whose published first name has no gender in any source. */
function rollUnstatedName() {
    const generator = createGeneratorFor(readSpeciesData())("shield-dwarf");
    return sample(generator, 400, { style: "feminine", expanded: true }).find(({ parts }) => parts[0].needsWildMagic);
}

describe("starting with names stored in the browser", () => {
    const stored = (key, value) => localStorage.setItem(key, JSON.stringify(value));
    const withMeaning = (name) => ({
        name,
        sex: "unisex",
        subrace: "moon-elf",
        parts: [{ key: "t0", role: "prefix", text: name, meaning: "Gift", section: "given", kind: "prefix" }]
    });
    const noMeaning = { ...withMeaning("Broken"), parts: [{ ...withMeaning("x").parts[0], meaning: undefined }] };
    const booksAsText = {
        ...withMeaning("Legacy"),
        parts: [{ key: "t0", role: "prefix", text: "al", method: "split", from: ["Alarra"], books: "Cormanthyr" }]
    };
    const historyNames = () => [...document.querySelectorAll("#historyList .name-list-name")].map((n) => n.textContent);
    const savedRows = () => [...document.querySelectorAll("#favoritesList li")];

    describe("a name that needs Wild Magic", () => {
        const isWildMagicOn = () => $("expandedToggle").getAttribute("aria-pressed") === "true";
        const show = (listId, name) =>
            [...document.querySelectorAll(`#${listId} .name-list-name`)].find((n) => n.textContent === name).click();
        const standard = withMeaning("Ilsevel");

        it.each([
            ["Saved Names", "favoritesList"],
            ["History", "historyList"]
        ])("turns it on when shown from %s, without changing the stored choice", async (_, listId) => {
            stored("faerunNameFavorites", [{ name: savedBy415.name, savedAt: 1, result: savedBy415 }]);
            stored("faerunNameHistory", [savedBy415]);
            await startPage();
            expect(isWildMagicOn()).toBe(false);
            show(listId, savedBy415.name);
            expect(isWildMagicOn()).toBe(true);
            expect(localStorage.getItem("faerunNameSetting.expandedVariety")).toBeNull();
        });

        it("comes back with the gender, species and lineage it was rolled for, and Wild Magic on", async () => {
            const unstated = rollUnstatedName();
            stored("faerunNameFavorites", [{ name: unstated.name, savedAt: 1, result: unstated }]);
            await startPage();
            show("favoritesList", unstated.name);
            expect(["pickerSex", "pickerSpecies", "pickerLineage"].map((id) => $(id).value)).toEqual([
                "feminine",
                "dwarf",
                "shield-dwarf"
            ]);
            expect(isWildMagicOn()).toBe(true);
        });

        it("leaves it on when a name that does not need it is shown", async () => {
            stored("faerunNameFavorites", [{ name: standard.name, savedAt: 1, result: standard }]);
            await startPage();
            $("expandedToggle").click();
            show("favoritesList", standard.name);
            expect(isWildMagicOn()).toBe(true);
        });
    });

    describe("a name made with the retired any lineage", () => {
        const lineages = () => [...$("pickerLineage").options].map((o) => o.value);
        const showRetiredName = async () => {
            stored("faerunNameHistory", [{ ...withMeaning("Ilsevel"), subrace: "high-elf" }]);
            await startPage();
            expect(lineages()).not.toContain("high-elf");
            document.querySelectorAll("#historyList .name-list-name")[1].click();
        };

        it("shows again, with any in the picker as a choice that cannot be picked", async () => {
            await showRetiredName();
            expect($("nameText").textContent).toBe("Ilsevel");
            expect($("pickerLineage").value).toBe("high-elf");
            expect($("pickerLineage").selectedOptions[0].textContent).toBe("any");
            expect($("pickerLineage").selectedOptions[0].disabled).toBe(true);
            expect([...$("pickerLineage").options].filter((o) => o.disabled)).toHaveLength(1);
        });

        it("leaves the picker for the first offered lineage, and the list, when Roll Name is used", async () => {
            await showRetiredName();
            roll();
            expect($("pickerLineage").value).toBe("sun-elf");
            expect(lineages()).toEqual(["sun-elf", "moon-elf", "wood-elf", "drow"]);
        });

        it("leaves the picker for the first offered lineage when Roll 10 More is used", async () => {
            await showRetiredName();
            $("listButton").click();
            expect($("pickerLineage").value).toBe("sun-elf");
            expect(lineages()).not.toContain("high-elf");
        });

        it("leaves the list once another lineage is chosen", async () => {
            await showRetiredName();
            $("pickerLineage").value = "moon-elf";
            $("pickerLineage").dispatchEvent(new Event("change"));
            expect(lineages()).toEqual(["sun-elf", "moon-elf", "wood-elf", "drow"]);
        });
    });

    describe("a unisex orc name from when orcs offered unisex", () => {
        const genders = () => [...$("pickerSex").options].filter((o) => !o.hidden).map((o) => o.value);
        const agar = {
            name: "Agar",
            sex: "neutral",
            subrace: "orc",
            parts: [
                {
                    key: "given",
                    role: "first name",
                    text: "Agar",
                    method: "published",
                    sources: [{ title: "Book" }],
                    section: "given",
                    kind: "whole"
                }
            ]
        };
        const showIt = async () => {
            stored("faerunNameHistory", [agar]);
            await startPage();
            document.querySelectorAll("#historyList .name-list-name")[1].click();
        };

        it("shows again, as unisex", async () => {
            await showIt();
            expect($("nameText").textContent).toMatch(/^Agar/);
            expect($("pickerSex").value).toBe("unisex");
            expect(genders()).toEqual(["unisex", "feminine", "masculine"]);
        });

        it.each(["generateButton", "listButton"])(
            "gives way to female when a new name is rolled (%s)",
            async (button) => {
                await showIt();
                if (button === "listButton") $(button).click();
                else roll();
                expect($("pickerSex").value).toBe("feminine");
                expect(genders()).toEqual(["feminine", "masculine"]);
                expect($("cardMessage").textContent).toBe("");
            }
        );
    });

    it("reaches the first name, and lists the other history entries, when one entry is damaged", async () => {
        stored("faerunNameHistory", [withMeaning("Ilsevel"), booksAsText, noMeaning]);
        await startPage();
        expect(historyNames().slice(1)).toEqual(["Ilsevel"]);
        document.querySelectorAll("#historyList .name-list-name")[1].click();
        expect($("nameText").textContent).toBe("Ilsevel");
    });

    it("lists a saved name the page cannot draw as damaged, says so when it is clicked, and loads the others", async () => {
        const record = (result) => ({ name: result.name, savedAt: 1, result });
        stored("faerunNameFavorites", [record(noMeaning), record(booksAsText), record(withMeaning("Aerith"))]);
        await startPage();
        const shown = $("nameText").textContent;
        // saved at the same moment, so listed newest-saved first
        const [third, second, first] = savedRows();
        for (const row of [first, second]) {
            expect(row.querySelector("button.name-list-name").classList).toContain("is-damaged");
            expect(row.querySelector('[aria-label^="Copy"]')).not.toBeNull();
        }
        first.querySelector("button.name-list-name").click();
        expect(first.querySelector(".message-box").textContent).toMatch(/damaged/);
        expect(second.querySelector(".message-box")).toBeNull();
        expect($("nameText").textContent).toBe(shown);
        expect(third.querySelector("button.name-list-name").classList).not.toContain("is-damaged");
        third.querySelector("button.name-list-name").click();
        expect($("nameText").textContent).toBe("Aerith");
    });

    it("lists a name saved by an outdated generator as not compatible, not damaged, and explains it when clicked", async () => {
        const v3Dwarf = { name: "Amar Fireok", generatorType: "dwarven", subrace: "general", savedAt: 1 };
        stored("faerunNameFavorites", [v3Dwarf]);
        await startPage();
        const shown = $("nameText").textContent;
        const [row] = savedRows();
        const button = row.querySelector("button.name-list-name");
        expect(button.classList).not.toContain("is-damaged");
        expect(button.classList).toContain("is-incompatible");
        expect(row.textContent).toMatch(/Not compatible: saved from an outdated generator/);
        expect(row.querySelector('[aria-label^="Copy"]')).not.toBeNull();
        button.click();
        expect(row.querySelector(".message-box").textContent).toBe(
            "Name not compatible.This name was built with an older version of the generator and cannot be loaded into the current one. You can still copy and unsave it."
        );
        expect(row.querySelector(".message-box").textContent).not.toMatch(/damaged/);
        expect($("nameText").textContent).toBe(shown);
    });

    it("lists a name another tab of a newer version saved as newer, not damaged, and says a reload shows it", async () => {
        await startPage();
        const shown = $("nameText").textContent;
        const newer = { ...withMeaning("Lidda"), subrace: "lightfoot-halfling" };
        stored("faerunNameFavorites", [{ name: "Lidda", savedAt: 1, result: newer }]);
        window.dispatchEvent(new StorageEvent("storage", { key: "faerunNameFavorites", storageArea: localStorage }));
        const [row] = savedRows();
        const button = row.querySelector("button.name-list-name");
        expect(button.classList).not.toContain("is-damaged");
        expect(row.textContent).toMatch(/Saved in a newer version of the site: reload to show it/);
        expect(row.querySelector('[aria-label^="Copy"]')).not.toBeNull();
        button.click();
        expect(row.querySelector(".message-box").textContent).toBe(
            "Saved in a newer version.This name was saved by a newer version of the site, open in another tab. Reload this page to show it. You can still copy and unsave it."
        );
        expect($("nameText").textContent).toBe(shown);
    });

    it("lists a name whose parts would draw an empty word as damaged, and keeps the page working", async () => {
        const part = (key, role, text, section, kind) => ({ key, role, text, section, kind, meaning: "Gift" });
        const space = part("sp", "space", " ", "given", "joint");
        const trailingSpace = {
            ...withMeaning("Ael "),
            parts: [part("t0", "prefix", "ael", "given", "prefix"), space]
        };
        const record = (result) => ({ name: result.name, savedAt: 1, result });
        stored("faerunNameFavorites", [record(trailingSpace), record(withMeaning("Aerith"))]);
        stored("faerunNameHistory", [trailingSpace, withMeaning("Ilsevel")]);
        await startPage();
        expect(historyNames().slice(1)).toEqual(["Ilsevel"]);
        const [fine, damaged] = savedRows();
        expect(damaged.querySelector("button.name-list-name").classList).toContain("is-damaged");
        damaged.querySelector("button.name-list-name").click();
        expect(damaged.querySelector(".message-box").textContent).toMatch(/damaged/);
        fine.querySelector("button.name-list-name").click();
        expect($("nameText").textContent).toBe("Aerith");
    });

    it.each([
        ["an elf", savedBy415, 2],
        ["a drow", drowSavedBy415, 2]
    ])("still draws %s name saved by 4.1.5, given name and family name as two words", async (_, result, words) => {
        stored("faerunNameFavorites", [{ name: result.name, savedAt: 1, result }]);
        await startPage();
        document.querySelector("#favoritesList button.name-list-name").click();
        expect($("nameText").textContent).toContain(result.name);
        expect(document.querySelectorAll("#nameDials .name-word").length).toBe(words);
        expect($("nameDials").textContent.toLowerCase()).toContain(result.parts.at(-1).text.toLowerCase());
    });

    it("opens the first-name picker of an elf name saved by 4.1.5, which has a space before its surname", async () => {
        stored("faerunNameFavorites", [{ name: savedBy415.name, savedAt: 1, result: savedBy415 }]);
        await startPage();
        document.querySelector("#favoritesList button.name-list-name").click();
        for (const key of ["t0", "t2"]) {
            textButton(key).click();
            expect(document.querySelectorAll(".part-picker-option").length).toBeGreaterThan(1);
            $("partPicker").close();
        }
    });
});
