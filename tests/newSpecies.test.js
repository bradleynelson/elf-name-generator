import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { SPECIES } from "../js/core/species.js";
import { SCHEMA } from "../js/core/speciesData.js";
import { readJson, readPage } from "./helpers/files.js";

// Covers adding a lineage through the registry and display path only. A real species also needs: its data file passing
// check:data, the species selector asserted, and a backward-compatible meaning for the saved record's generatorType.
const page = readPage();
const $ = (id) => document.getElementById(id);

const FIRBOLG = {
    label: "firbolg",
    plural: "firbolgs",
    adjective: "Firbolg",
    analytics: "firbolg",
    sexes: ["unisex", "female", "male"],
    dataFile: "data/firbolgNames.json",
    script: { font: "dalelands", label: "Written in the test script" },
    lineages: [{ value: "hill-firbolg", label: "hill firbolg", analytics: "hill_firbolg" }],
    lineageWords: { firbolg: [], hill: ["hill-firbolg"] }
};
const FIRBOLG_DATA = {
    schema: SCHEMA,
    sources: { "test-book": { title: "Test book", authority: "official" } },
    names: [
        { text: "Bimpnottin", type: "given", lineages: ["hill"], sources: ["test-book"] },
        { text: "Orryn", type: "given", sources: ["test-book"] },
        { text: "Turen", type: "family", sources: ["test-book"] }
    ],
    tables: [],
    words: []
};

/** A generator for the made-up species: a published given name and family name, nothing to change or choose. */
class FirbolgNameGenerator {
    constructor({ names }) {
        this.given = names.filter((n) => n.type === "given");
        this.family = names.find((n) => n.type === "family");
        this.rolls = 0;
    }

    generate({ subrace }) {
        const given = this.given[this.rolls++ % this.given.length];
        const whole = (name, key, section) => ({
            key,
            role: `${section} name`,
            text: name.text,
            method: "published",
            sources: name.sources,
            section,
            kind: "whole"
        });
        return {
            name: `${given.text} ${this.family.text}`,
            sex: "unisex",
            subrace,
            // the space between the given name and the family name is not a part (a space part joins given names)
            parts: [whole(given, "given", "given"), whole(this.family, "family", "family")]
        };
    }

    optionsFor() {
        return [];
    }

    generatePartChange() {
        return null;
    }

    getStructureControls() {
        return [];
    }

    generateStructureChange() {
        return null;
    }
}

const RULE_SET = { species: "firbolg", lineages: ["hill-firbolg"], reads: () => true, Generator: FirbolgNameGenerator };

let registered;
beforeEach(async () => {
    vi.restoreAllMocks();
    document.documentElement.innerHTML = page;
    vi.doMock("../js/analytics.js", () => ({ track: () => {}, reportError: () => {}, setUpConsent: () => {} }));
    vi.stubGlobal("fetch", async (path) => ({
        ok: true,
        json: async () => (path.startsWith(FIRBOLG.dataFile) ? FIRBOLG_DATA : readJson(path.split("?")[0]))
    }));
    // the fresh module instances the app is about to import: register there, as an edit to the two files would
    vi.resetModules();
    registered = {
        species: (await import("../js/core/species.js")).SPECIES,
        ruleSets: (await import("../js/core/generators.js")).RULE_SETS
    };
    registered.species.firbolg = FIRBOLG;
    registered.ruleSets.push(RULE_SET);
});

afterEach(() => {
    delete registered.species.firbolg;
    registered.ruleSets.splice(registered.ruleSets.indexOf(RULE_SET), 1);
});

describe("a new lineage through the registry and display path", () => {
    it("is offered, named, written in its script, saved and shown again with no change to the app, page or storage", async () => {
        await import("../js/app.js");
        await vi.waitFor(() => expect($("nameText").textContent).not.toBe(""));
        const species = [...$("pickerSpecies").options].find((o) => o.value === "firbolg");
        expect(species.textContent).toBe("firbolg");
        $("pickerSpecies").value = "firbolg";
        $("pickerSpecies").dispatchEvent(new Event("change"));
        const option = [...$("pickerLineage").options].find((o) => o.value === "hill-firbolg");
        expect(option.textContent).toBe("hill firbolg");
        expect($("nameText").textContent).toBe("Bimpnottin Turen, a published first name");
        expect($("nameScript").dataset.script).toBe("dalelands");
        expect($("nameScriptLabel").textContent).toBe("Written in the test script");
        expect($("nameSources").querySelector(".name-sources-from").textContent).toBe("Test book");
        expect($("nameSources").querySelector(".name-sources-lore a").textContent).toBe(
            "Firbolg Etymology & Realmslore"
        );
        $("saveButton").click();
        const [saved] = JSON.parse(localStorage.getItem("faerunNameFavorites"));
        expect(saved.result.subrace).toBe("hill-firbolg");
        expect(document.querySelector("#favoritesList .name-list-name").tagName).toBe("BUTTON");
    });
});

describe("the app, page and storage", () => {
    // every string in the code (not comments): a species or lineage named here would need editing for a new one
    const strings = (file) =>
        [
            ...readFileSync(file, "utf8")
                .replace(/^\s*(\/\/|\*|\/\*).*$/gm, "")
                .matchAll(/(["'`])((?:\\.|(?!\1).)*)\1/g)
        ].map((match) => match[2]);
    const named = Object.entries(SPECIES).flatMap(([name, species]) => [
        name,
        ...species.lineages.map((l) => l.value),
        ...Object.keys(species.lineageWords)
    ]);

    it.each([
        "js/app.js",
        "js/ui.js",
        "js/favorites.js",
        "js/lore.js",
        "js/selectionCopy.js",
        "js/nameLists.js",
        "js/nameListsView.js",
        "js/sourcesPanel.js"
    ])("%s names no species or lineage", (file) => {
        // "Wild Magic" is the setting's name, not the wild dwarf lineage
        const found = strings(file)
            .map((text) => text.replaceAll("Wild Magic", ""))
            .filter((text) => named.some((word) => new RegExp(`\\b${word}\\b`, "i").test(text)));
        expect(found).toEqual([]);
    });
});
