import { describe, expect, it, vi } from "vitest";
import {
    MAX_FAVORITES,
    SAVED_NAME,
    addFavorite,
    addSavedData,
    getSavedNameState,
    loadFavorites,
    loadHistory,
    loadSetting,
    watchSavedNames,
    removeFavorite,
    restoreFavorite,
    saveHistory,
    saveSetting
} from "../js/favorites.js";
import { createGeneratorFor } from "../js/core/generators.js";
import { SUBRACES } from "../js/core/species.js";
import { readSpeciesData, stylesOf } from "./helpers/nameData.js";
import { seededRandom } from "./helpers/random.js";
import { drowSavedBy415, savedBy415 } from "./helpers/storedNames.js";
import { isLockableWord } from "../js/core/nameParts.js";

// Saved Names and history live only in this browser; saving must never lose existing names or break the page.
const result = (name) => ({
    name,
    sex: "unisex",
    subrace: "moon-elf",
    parts: [{ key: "t0", role: "prefix", text: name, meaning: "Gift", section: "given", kind: "prefix" }]
});

describe("saved names", () => {
    const savedNames = () => loadFavorites().map((f) => f.name);
    const saveInAnotherTab = (...names) =>
        localStorage.setItem(
            "faerunNameFavorites",
            JSON.stringify(names.map((name) => ({ name, result: result(name) })))
        );

    it("keeps a saved name across page loads, with its full result", () => {
        addFavorite(result("Ilsevel"));
        const [saved] = loadFavorites();
        expect(saved.name).toBe("Ilsevel");
        expect(saved.result.subrace).toBe("moon-elf");
    });

    it("refuses duplicates and names past the limit, leaving the list unchanged", () => {
        addFavorite(result("Ilsevel"));
        expect(() => addFavorite(result("Ilsevel"))).toThrow(/already saved/);
        saveInAnotherTab(...Array.from({ length: MAX_FAVORITES }, (_, i) => `Name${i}`));
        expect(() => addFavorite(result("Ilsevel"))).toThrow(/up to/);
        expect(loadFavorites()).toHaveLength(MAX_FAVORITES);
    });

    it("removes only the named entry", () => {
        addFavorite(result("Ilsevel"));
        expect(addFavorite(result("Aerith")).map((f) => f.name)).toEqual(["Ilsevel", "Aerith"]);
        expect(removeFavorite("Ilsevel").map((f) => f.name)).toEqual(["Aerith"]);
        expect(savedNames()).toEqual(["Aerith"]);
    });

    it("puts a removed name back in its old place (Undo), once", () => {
        ["A", "B", "C"].forEach((name) => addFavorite(result(name)));
        const record = loadFavorites()[1];
        removeFavorite("B");
        expect(restoreFavorite(record, 1).map((f) => f.name)).toEqual(["A", "B", "C"]);
        expect(restoreFavorite(record, 1)).toHaveLength(3);
        expect(savedNames()).toEqual(["A", "B", "C"]);
    });

    it("refuses to put a removed name back past the limit, leaving the list unchanged", () => {
        addFavorite(result("Ilsevel"));
        const record = loadFavorites()[0];
        removeFavorite("Ilsevel");
        saveInAnotherTab(...Array.from({ length: MAX_FAVORITES }, (_, i) => `Name${i}`));
        expect(() => restoreFavorite(record, 0)).toThrow(/Saved Names is full/);
        expect(loadFavorites()).toHaveLength(MAX_FAVORITES);
    });

    it("applies each save, removal and Undo to the names stored by another tab since", () => {
        addFavorite(result("Solvia Haellon"));
        saveInAnotherTab("Solvia Haellon", "Drerae Iliathor");
        expect(addFavorite(result("Aerith")).map((f) => f.name)).toEqual([
            "Solvia Haellon",
            "Drerae Iliathor",
            "Aerith"
        ]);
        const record = loadFavorites()[0];
        removeFavorite("Solvia Haellon");
        saveInAnotherTab("Aerith");
        expect(restoreFavorite(record, 0).map((f) => f.name)).toEqual(["Solvia Haellon", "Aerith"]);
        saveInAnotherTab("Solvia Haellon", "Ilsevel", "Aerith");
        expect(removeFavorite("Aerith").map((f) => f.name)).toEqual(["Solvia Haellon", "Ilsevel"]);
        expect(savedNames()).toEqual(["Solvia Haellon", "Ilsevel"]);
    });

    it("tells a listener when another tab changes or clears the saved names, and nothing else", () => {
        const listener = vi.fn();
        watchSavedNames(listener);
        window.dispatchEvent(new StorageEvent("storage", { key: "faerunNameHistory", storageArea: localStorage }));
        expect(listener).not.toHaveBeenCalled();
        window.dispatchEvent(new StorageEvent("storage", { key: "faerunNameFavorites", storageArea: localStorage }));
        window.dispatchEvent(new StorageEvent("storage", { key: null, storageArea: localStorage }));
        expect(listener).toHaveBeenCalledTimes(2);
    });

    it("ignores a change to this tab's session storage, which holds no saved names", () => {
        const listener = vi.fn();
        watchSavedNames(listener);
        window.dispatchEvent(new StorageEvent("storage", { key: null, storageArea: sessionStorage }));
        window.dispatchEvent(new StorageEvent("storage", { key: "faerunNameFavorites", storageArea: sessionStorage }));
        expect(listener).not.toHaveBeenCalled();
    });

    it("preserves legacy records when saving another name", () => {
        const older = { name: "Thorin Ironfist", generatorType: "dwarven", savedAt: 1 };
        const otherRace = { name: "Bimpnottin", result: { ...result("Bimpnottin"), subrace: "rock-gnome" } };
        localStorage.setItem("faerunNameFavorites", JSON.stringify([older, otherRace]));

        addFavorite(result("Ilsevel"));

        const stored = JSON.parse(localStorage.getItem("faerunNameFavorites"));
        expect(stored.slice(0, 2)).toEqual([older, otherRace]);
        expect(stored[2].result).toEqual(result("Ilsevel"));
        expect(loadFavorites()).toEqual(stored);
    });

    it("shows a name saved by 4.1.5 or earlier with each part's section, kind and sources, keeping it as stored", () => {
        const stored = [{ name: savedBy415.name, result: savedBy415 }];
        localStorage.setItem("faerunNameFavorites", JSON.stringify(stored));
        const [record] = loadFavorites();
        expect(getSavedNameState(record)).toBe(SAVED_NAME.SHOWN);
        expect(record.result.parts.map((p) => [p.section, p.kind])).toEqual([
            ["given", "prefix"],
            ["given", "joint"],
            ["given", "suffix"],
            ["given", "joint"],
            ["family", "whole"]
        ]);
        expect(JSON.parse(localStorage.getItem("faerunNameFavorites"))).toEqual(stored);
    });

    it("explains when the browser will not store a name", () => {
        const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
            throw new Error("QuotaExceededError");
        });
        expect(() => addFavorite(result("Ilsevel"))).toThrow(/storage is full or turned off/);
        setItem.mockRestore();
    });

    it("treats unreadable saved data as an empty list", () => {
        localStorage.setItem("faerunNameFavorites", "{not json");
        expect(loadFavorites()).toEqual([]);
    });

    it("skips records without a name and keeps older ones as stored, loadable only if their result is usable", () => {
        const older = { name: "Thorin Ironfist", generatorType: "dwarven", savedAt: 1 }; // saved by v3, text only
        const damaged = { name: "Ilsevel", result: { name: "Ilsevel", subrace: "moon-elf", parts: [null] } };
        const otherRace = { name: "Bimpnottin", result: { ...result("Bimpnottin"), subrace: "rock-gnome" } };
        const good = { name: "Aerith", result: result("Aerith") };
        const stored = [null, { savedAt: 2 }, older, damaged, otherRace, good];
        localStorage.setItem("faerunNameFavorites", JSON.stringify(stored));
        const loaded = loadFavorites();
        expect(loaded).toEqual([older, damaged, otherRace, good]);
        expect(loaded.map(getSavedNameState)).toEqual([
            SAVED_NAME.OLD_SITE,
            SAVED_NAME.DAMAGED,
            SAVED_NAME.NEWER_SITE,
            SAVED_NAME.SHOWN
        ]);
    });
});

describe("getSavedNameState", () => {
    // what the v3 site stored for a dwarf: text and parts, no result
    const v3Dwarf = { name: "Amar Fireok", generatorType: "dwarven", subrace: "general", firstName: { name: "Amar" } };

    it("says the old site saved a record without a result, which no current version stores", () => {
        expect(getSavedNameState(v3Dwarf)).toBe(SAVED_NAME.OLD_SITE);
        expect(getSavedNameState({ name: "Thorin", generatorType: "elven", savedAt: 1 })).toBe(SAVED_NAME.OLD_SITE);
    });

    it("says a record with a result can be shown, or is damaged when the result does not read", () => {
        const damaged = { name: "Ilsevel", result: { name: "Ilsevel", subrace: "moon-elf", parts: [null] } };
        expect(getSavedNameState({ name: "Aerith", result: result("Aerith") })).toBe(SAVED_NAME.SHOWN);
        expect(getSavedNameState(damaged)).toBe(SAVED_NAME.DAMAGED);
    });

    it("says a newer version saved a result whose lineage this one does not know, as no lineage is ever removed", () => {
        const halfling = { name: "Lidda", result: { ...result("Lidda"), subrace: "lightfoot-halfling" } };
        const retired = { name: "Aerith", result: { ...result("Aerith"), subrace: "high-elf" } };
        expect(getSavedNameState(halfling)).toBe(SAVED_NAME.NEWER_SITE);
        expect(getSavedNameState(retired)).toBe(SAVED_NAME.SHOWN);
    });

    it("calls a result with an unknown lineage damaged when it has no name or no parts, as no version stores that", () => {
        const halfling = { ...result("Lidda"), subrace: "lightfoot-halfling" };
        expect(getSavedNameState({ name: "Lidda", result: { ...halfling, parts: [] } })).toBe(SAVED_NAME.DAMAGED);
        expect(getSavedNameState({ name: "Lidda", result: { ...halfling, name: "" } })).toBe(SAVED_NAME.DAMAGED);
        expect(getSavedNameState({ name: "Lidda", result: { ...halfling, parts: "Lidda" } })).toBe(SAVED_NAME.DAMAGED);
    });

    it("calls a result with no lineage at all damaged, not newer", () => {
        const { subrace, ...noLineage } = result("Aerith");
        expect(subrace).toBeTruthy();
        expect(getSavedNameState({ name: "Aerith", result: noLineage })).toBe(SAVED_NAME.DAMAGED);
    });
});

// an orc first name derived from a published male name (Sons of Gruumsh's female endings)
const DERIVED = {
    key: "given",
    role: "first name",
    text: "Brullix",
    method: "derived",
    from: "Brullok",
    rule: "-ok becomes -ix",
    basis: "Sons of Gruumsh (3.5e)",
    sources: [{ title: "Sons of Gruumsh (3.5e)", authority: "official" }],
    section: "given",
    kind: "whole",
    meaning: undefined
};

// a goliath clan name's syllable, from a table that gives no meanings
const TABLE_SYLLABLE = {
    key: "c0",
    role: "clan name syllable",
    text: "ka",
    method: "table",
    sources: [{ title: "Races of Stone (3.5e)", authority: "official", setting: "neutral" }],
    section: "family",
    kind: "prefix",
    meaning: undefined
};

describe("records a page cannot render", () => {
    const withPart = (part) => ({ ...result("Broken"), parts: [{ ...result("x").parts[0], ...part }] });
    const noMeaning = withPart({ meaning: undefined });
    const booksAsText = withPart({
        key: "t0",
        role: "prefix",
        section: undefined,
        kind: undefined,
        books: "Cormanthyr"
    });
    const publishedWithoutSources = withPart({ role: "family name", kind: "whole", method: "published" });
    const meaningsAsText = withPart({
        role: "family name",
        kind: "whole",
        method: "published",
        sources: [{ title: "Player's Handbook (5e)", authority: "official" }],
        meaning: "storm skin",
        meaningSource: "Lonely Planet Vayemniri (blog by Erin M. Evans, Realms novelist, 2015)",
        otherMeanings: "lightning hide"
    });
    const pronunciationAsNumber = withPart({ ...meaningsAsText.parts[0], otherMeanings: undefined, pronunciation: 5 });
    const pronunciationSourceAsNumber = withPart({
        ...meaningsAsText.parts[0],
        otherMeanings: undefined,
        pronunciation: "AT-ee-ah",
        pronunciationSource: 5
    });
    const place = { ...meaningsAsText.parts[0], otherMeanings: undefined, description: "Lost kingdom" };
    const descriptionAsNumber = withPart({ ...place, description: 5, descriptionSource: "Book" });
    const descriptionWithoutSource = withPart(place);
    const matchPronunciationAsNumber = {
        ...withPart({}),
        published: { sources: [{ title: "Book" }], pronunciation: 5, pronunciationSource: "Book" }
    };
    const matchWithoutSources = { ...withPart({}), published: { sources: [] } };
    const noMeaningsListed = withPart({ ...meaningsAsText.parts[0], otherMeanings: [] });
    const listWordMeaningAsNumber = withPart({
        key: "ux",
        role: "Draconic word",
        text: "ux",
        kind: "whole",
        meaning: 123
    });
    const unplaced = withPart({ kind: "middle" });
    const splitTotalWithoutNames = withPart({ method: "split", fromTotal: 18, sourcesTotal: 24 });
    const derivedWithoutItsName = withPart({ ...DERIVED, from: undefined });
    const damaged = [
        pronunciationAsNumber,
        pronunciationSourceAsNumber,
        descriptionAsNumber,
        descriptionWithoutSource,
        matchPronunciationAsNumber,
        matchWithoutSources,
        noMeaning,
        booksAsText,
        publishedWithoutSources,
        meaningsAsText,
        noMeaningsListed,
        listWordMeaningAsNumber,
        unplaced,
        splitTotalWithoutNames,
        derivedWithoutItsName,
        withPart({ ...TABLE_SYLLABLE, sources: undefined })
    ];

    it("shows a saved name built from a table that gives no meanings", () => {
        const record = { name: "Ka", result: { ...withPart(TABLE_SYLLABLE), name: "Ka", subrace: "goliath" } };
        localStorage.setItem("faerunNameFavorites", JSON.stringify([record]));
        expect(loadFavorites().map(getSavedNameState)).toEqual([SAVED_NAME.SHOWN]);
    });

    it("shows a saved name whose first name was derived from a published one", () => {
        const record = { name: "Brullix", result: { ...withPart(DERIVED), name: "Brullix", subrace: "orc" } };
        localStorage.setItem("faerunNameFavorites", JSON.stringify([record]));
        expect(loadFavorites().map(getSavedNameState)).toEqual([SAVED_NAME.SHOWN]);
    });

    it.each(damaged.map((record) => [record.parts[0], record]))(
        "lists a saved name with %j as text only and keeps it as stored",
        (_, record) => {
            const stored = [
                { name: "Broken", result: record },
                { name: "Aerith", result: result("Aerith") }
            ];
            localStorage.setItem("faerunNameFavorites", JSON.stringify(stored));
            expect(loadFavorites()).toEqual(stored);
            expect(loadFavorites().map(getSavedNameState)).toEqual([SAVED_NAME.DAMAGED, SAVED_NAME.SHOWN]);
        }
    );

    it.each(damaged.map((record) => [record.parts[0], record]))(
        "skips a history entry with %j and loads the rest",
        (_, record) => {
            saveHistory([result("Aerith"), record, result("Ilsevel")]);
            expect(loadHistory().map((r) => r.name)).toEqual(["Aerith", "Ilsevel"]);
        }
    );

    it("keeps every name the generators make, so no real saved name is stranded", () => {
        const generatorFor = createGeneratorFor(readSpeciesData());
        const random = seededRandom(20261122);
        const made = SUBRACES.flatMap((subrace) =>
            stylesOf(subrace).flatMap((style) =>
                Array.from({ length: 30 }, () =>
                    generatorFor(subrace).generate({ subrace, style, expanded: style === "unisex", random })
                )
            )
        );
        saveHistory(made);
        expect(loadHistory()).toHaveLength(made.length);
    });
});

describe("remembered settings", () => {
    it("returns the fallback until a choice is saved, then the choice", () => {
        expect(loadSetting("expandedVariety", false)).toBe(false);
        saveSetting("expandedVariety", true);
        expect(loadSetting("expandedVariety", false)).toBe(true);
    });
});

describe("history", () => {
    it("keeps history across page loads and skips entries it cannot show", () => {
        const brokenPart = { ...result("Aerith"), parts: [{ key: "t0" }] };
        const unknownLineage = { ...result("Bimpnottin"), subrace: "rock-gnome" };
        saveHistory([result("Ilsevel"), { name: "Broken" }, null, brokenPart, unknownLineage]);
        expect(loadHistory().map((r) => r.name)).toEqual(["Ilsevel"]);
        localStorage.setItem("faerunNameHistory", "{not json");
        expect(loadHistory()).toEqual([]);
    });

    it("fills in what a result saved by 4.1.5 or earlier lacks: section, kind and sources", () => {
        saveHistory([savedBy415, drowSavedBy415]);
        const [elf, drow] = loadHistory();
        expect(elf.published).toEqual({ sources: [{ title: "Cormanthyr", authority: "official" }] });
        const [split, joint, table, , family] = elf.parts;
        expect(split).toEqual({
            key: "t0",
            role: "prefix",
            text: "al",
            method: "split",
            from: ["Alarra"],
            sources: [{ title: "Cormanthyr" }, { title: "FRCS" }],
            section: "given",
            kind: "prefix"
        });
        expect(table.sources).toEqual([
            { title: "Races of the Wild (3.5e)", authority: "official", setting: "neutral" },
            { title: "Dragon #251", authority: "official", setting: "neutral" }
        ]);
        expect(drow.parts[0].sources).toEqual([{ title: "Dragon #267", authority: "official", setting: "neutral" }]);
        expect(joint.sources).toBeUndefined();
        expect(family).toMatchObject({
            section: "family",
            kind: "whole",
            sources: [{ title: "Forum answer by Ed Greenwood (Realms creator)", authority: "creator" }]
        });
        expect(family.source).toBeUndefined();
        expect(drow.parts.map((p) => [p.section, p.kind])).toEqual([
            ["given", "prefix"],
            ["family", "prefix"],
            ["family", "suffix"]
        ]);
    });

    describe("a Common-form family name saved by an earlier version", () => {
        const lore = { title: "Lost Empires of Faerun", authority: "official" };
        const withFamily = (family) => ({
            ...result("Alra"),
            name: "Alra Stargaze",
            parts: [
                ...result("Alra").parts,
                {
                    key: "family",
                    role: "family name",
                    text: "Stargaze",
                    method: "composed",
                    section: "family",
                    kind: "whole",
                    ...family
                }
            ]
        });
        const familyRead = (stored) => {
            saveHistory([stored]);
            return loadHistory()[0]?.parts.at(-1);
        };

        it("gives each word its own record, from the three lists 4.2.0 kept", () => {
            const family = familyRead(
                withFamily({
                    words: ["Star", "gaze"],
                    wordNames: [["Starfall"], ["Moongaze"]],
                    wordSources: [[lore], [lore]]
                })
            );
            expect(family.words).toEqual([
                { text: "Star", names: ["Starfall"], sources: [lore] },
                { text: "gaze", names: ["Moongaze"], sources: [lore] }
            ]);
            expect(family).not.toHaveProperty("wordNames");
            expect(family).not.toHaveProperty("wordSources");
        });

        it("keeps one saved with only its two words, or with where they come from", () => {
            const words = [{ text: "Star" }, { text: "gaze" }];
            expect(familyRead(withFamily({ words: ["Star", "gaze"] })).words).toEqual(words);
            const from = familyRead(withFamily({ words: ["Star", "gaze"], wordsFrom: "published family names" }));
            expect([from.words, from.wordsFrom]).toEqual([words, "published family names"]);
        });

        it.each([
            ["one word", { words: ["Stargaze"] }],
            ["names for one word only", { words: ["Star", "gaze"], wordNames: [["Starfall"]], wordSources: [[lore]] }],
            ["names without books", { words: ["Star", "gaze"], wordNames: [["Starfall"], ["Moongaze"]] }],
            ["a word record without its books", { words: [{ text: "Star", names: ["Starfall"] }, { text: "gaze" }] }]
        ])("skips one with %s", (_, family) => {
            expect(familyRead(withFamily(family))).toBeUndefined();
        });
    });

    it("leaves a result saved by this version as it is", () => {
        saveHistory([result("Ilsevel")]);
        expect(loadHistory()).toEqual([result("Ilsevel")]);
    });

    it("keeps working for the visit when the browser will not store history", () => {
        const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
            throw new Error("SecurityError");
        });
        expect(() => saveHistory([result("Ilsevel")])).not.toThrow();
        setItem.mockRestore();
    });
});

describe("phrase words saved before they had a lock", () => {
    // 4.6.1 and earlier keyed every phrase word by its position
    const asSavedBefore = (result) => ({
        ...result,
        parts: result.parts.map((part, index) => (isLockableWord(part) ? { ...part, key: `p${index}` } : part))
    });

    it.each(["shield-dwarf", "gold-dwarf", "duergar", "calishite"])(
        "%s: read back from Saved Names and History as a new roll has them",
        (lineage) => {
            const generator = createGeneratorFor(readSpeciesData())(lineage);
            const random = seededRandom(3);
            const rolled = Array.from({ length: 600 }, () => generator.generate({ style: "masculine", random }));
            const phrased = rolled.filter((r) => r.parts.some(isLockableWord)).slice(0, 40);
            expect(phrased.length).toBeGreaterThan(10);
            for (const result of phrased) {
                const stored = asSavedBefore(result);
                expect(stored.parts.some(isLockableWord)).toBe(false);
                const asJson = JSON.parse(JSON.stringify(result));
                localStorage.setItem("faerunNameFavorites", JSON.stringify([{ name: result.name, result: stored }]));
                expect(loadFavorites()[0].result).toEqual(asJson);
                saveHistory([stored]);
                expect(loadHistory()[0]).toEqual(asJson);
            }
        }
    );
});

describe("nicknames saved before they were written in quotes", () => {
    const BOOK = [{ title: "Book", authority: "official", setting: "realms" }];
    const whole = (key, role, section, text) => ({
        key,
        role,
        section,
        text,
        kind: "whole",
        method: "published",
        sources: BOOK
    });
    const space = (index) => ({ key: `s${index}`, role: "space", text: " ", section: "given", kind: "joint" });
    const word = (key, kind, text) => ({
        ...whole(key, kind === "prefix" ? "nickname’s first word" : "nickname’s second word", "phrase", text),
        kind,
        method: "table"
    });
    const given = whole("given", "first name", "given", "Corkitron");
    const family = whole("family", "family name", "family", "Allinamuck");
    const nickname = (text, role = "nickname") => whole("nickname", role, "phrase", text);
    const stored = (subrace, name, ...sections) => ({
        name,
        sex: "male",
        subrace,
        parts: sections.flatMap((own, index) => (index ? [space(index), own].flat() : own))
    });
    const highRoll = stored("halfling", "Corkitron Allinamuck High Roll", given, family, nickname("High Roll"));
    const shown = "Corkitron “High Roll” Allinamuck";
    const keep = (...results) =>
        localStorage.setItem("faerunNameFavorites", JSON.stringify(results.map((r) => ({ name: r.name, result: r }))));
    const names = () => loadFavorites().map((f) => f.name);

    it.each([
        ["a halfling's, moved before the family name", highRoll, shown],
        [
            "a halfling's built one",
            stored("halfling", "Corkitron Allinamuck Quickhand", given, family, [
                word("k0", "prefix", "Quick"),
                word("k1", "suffix", "hand")
            ]),
            "Corkitron “Quickhand” Allinamuck"
        ],
        [
            "a goliath's",
            stored(
                "goliath",
                "Aukan Old Goat Kalukavi",
                whole("given", "birth name", "given", "Aukan"),
                nickname("Old Goat"),
                {
                    ...family,
                    key: "clan",
                    text: "Kalukavi"
                }
            ),
            "Aukan “Old Goat” Kalukavi"
        ],
        [
            "but not a halfling's epithet, saved as a nickname",
            stored("halfling", "Corkitron Allinamuck the Bold", given, family, nickname("the Bold")),
            "Corkitron Allinamuck the Bold"
        ],
        [
            "nor an orc's",
            stored("orc", "Grom Skull Cleaver", { ...given, text: "Grom" }, nickname("Skull Cleaver", "epithet")),
            "Grom Skull Cleaver"
        ]
    ])("writes %s", (_, result, name) => {
        keep(result);
        const [record] = loadFavorites();
        expect([record.name, record.result.name, getSavedNameState(record)]).toEqual([name, name, SAVED_NAME.SHOWN]);
        expect(
            record.result.parts
                .map((p) => p.text)
                .join("")
                .toLowerCase()
        ).toBe(name.replace(/[“”]/g, "").toLowerCase());
        expect(new Set(record.result.parts.map((p) => p.key)).size).toBe(result.parts.length);
        saveHistory([result]);
        expect(loadHistory().map((r) => r.name)).toEqual([name]);
    });

    it("still finds such a name to refuse it twice, remove it and put it back", () => {
        keep(highRoll);
        const [record] = loadFavorites();
        expect(() => addFavorite(record.result)).toThrow(/already saved/);
        expect(removeFavorite(shown)).toEqual([]);
        restoreFavorite(record, 0);
        restoreFavorite(record, 0);
        expect(names()).toEqual([shown]);
    });

    it("does not add it again from another address", () => {
        keep(highRoll);
        saveHistory([highRoll]);
        loadFavorites();
        const moved = { favorites: [{ name: highRoll.name, result: highRoll }], history: [highRoll], settings: {} };
        expect(addSavedData(moved)).toBe(0);
        expect([names(), loadHistory().map((r) => r.name)]).toEqual([[shown], [shown]]);
    });
});
