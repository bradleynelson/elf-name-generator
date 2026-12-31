import { describe, expect, it } from "vitest";
import {
    GIVEN_SLOT,
    KIND,
    METHOD,
    SECTION,
    SECTION_ANALYTICS,
    capitalize,
    formatFirstName,
    formatPartLabel,
    formatSectionText,
    getComponentKeys,
    getSlotNumber,
    givenPartsOf,
    groupWords,
    hasKnownMeaning,
    includesSlotKey,
    isSamePart,
    isSlotComponent,
    isStructurePart,
    joiningLetter,
    jointKey,
    publishedPart,
    sectionsOf,
    slotKey,
    slotPart,
    structurePart,
    surnameStart,
    tablePart,
    wholeSection,
    wordsOf
} from "../../js/core/nameParts.js";

const COMPOUND = ["prefix", "suffix", " ", "prefix", "suffix"];

describe("part keys", () => {
    it("reads the position of a slot's key as a number, and only for that key prefix", () => {
        expect(getSlotNumber("t2", "t")).toBe(2);
        expect(getSlotNumber("n10", "n")).toBe(10);
        expect(getSlotNumber("tj1", "t")).toBeUndefined(); // a joining letter is not a slot
        expect(getSlotNumber("n0", "t")).toBeUndefined();
        expect(getSlotNumber("family", "n")).toBeUndefined();
        expect(getSlotNumber("t2_word", "t")).toBeUndefined();
    });

    it("names a slot by its section's key prefix and position, and a joining letter by its place among the parts", () => {
        expect(slotKey("t", 2)).toBe("t2");
        expect(getSlotNumber(slotKey("n", 10), "n")).toBe(10);
        expect(jointKey("t", 1)).toBe("tj1");
        expect(getSlotNumber(jointKey("t", 1), "t")).toBeUndefined();
    });

    it("lists the keys of a shape's component slots, leaving out spaces, apostrophes and fixed words", () => {
        expect(getComponentKeys(COMPOUND, "g")).toEqual(["g0", "g1", "g3", "g4"]);
        expect(getComponentKeys(["ux", " ", "prefix"], "d")).toEqual(["d2"]);
    });

    it("tells whether any key is a slot of the section, from a list or a set of keys", () => {
        expect(includesSlotKey(["t0", "shape"], "t")).toBe(true);
        expect(includesSlotKey(new Set(["n0", "tj1", "family", "shape"]), "t")).toBe(false);
        expect(includesSlotKey(new Set(), "n")).toBe(false);
    });

    it("makes the part for an apostrophe or a space in a shape, keyed by position, and nothing for a component slot", () => {
        const joint = { section: "given", kind: "joint" };
        expect(structurePart("'", 1)).toEqual({ key: "s1", role: "apostrophe", text: "'", ...joint });
        expect(structurePart(" ", 2)).toEqual({ key: "s2", role: "space", text: " ", ...joint });
        expect(structurePart("prefix", 0)).toBeNull();
        expect(isStructurePart(structurePart(" ", 2))).toBe(true);
        expect(isStructurePart({ role: "joining letter" })).toBe(false);
    });

    it("makes a joining letter, a joint of the section it joins", () => {
        expect(joiningLetter("n", 1, "e", "family")).toEqual({
            key: "nj1",
            role: "joining letter",
            text: "e",
            section: "family",
            kind: "joint"
        });
    });
});

describe("sections and words", () => {
    it("gives every section a distinct analytics value", () => {
        const values = Object.values(SECTION).map((section) => SECTION_ANALYTICS[section]);
        values.forEach((value) => expect(value).toMatch(/^[a-z_]+$/));
        expect(new Set(values).size).toBe(values.length);
    });

    const parts = [
        { key: "t0", role: "prefix", text: "ael", section: "given" },
        { key: "s1", role: "space", text: " ", section: "given" },
        { key: "t2", role: "suffix", text: "thas", section: "given" },
        { key: "n0", role: "family prefix", text: "gal", section: "family" }
    ];

    it("finds where the surname starts: the first part of the family section", () => {
        expect(surnameStart(parts)).toBe(3);
        expect(surnameStart([{ section: "given" }, { section: "family" }])).toBe(1);
        expect(surnameStart([{ section: "given" }])).toBe(-1);
    });

    it("groups part indexes into words: a space ends one, the surname starts one", () => {
        expect(groupWords(parts)).toEqual([[0], [2], [3]]);
    });

    it("lets a space just before the surname be the break, as 4.1.5 saved it", () => {
        const spaced = [parts[0], parts[1], parts[3]];
        expect(groupWords(spaced)).toEqual([[0], [2]]);
        expect(groupWords([parts[0], parts[3]])).toEqual([[0], [1]]);
    });

    it("leaves an empty word where a space has nothing to end", () => {
        const space = parts[1];
        expect(groupWords([parts[0], space, space, parts[3]]).some((word) => word.length === 0)).toBe(true);
        expect(groupWords([parts[0], space]).some((word) => word.length === 0)).toBe(true);
    });

    it("joins the parts' text into words at each space", () => {
        expect(wordsOf(parts)).toEqual(["ael", "thasgal"]);
    });

    it("capitalizes only the first letter, keeping lower case after an apostrophe", () => {
        expect(capitalize("berg'inyon")).toBe("Berg'inyon");
    });

    it("makes a section of one whole part, and nothing of no part", () => {
        const house = { key: "house", text: "Baenre" };
        expect(wholeSection(house)).toEqual({ text: "Baenre", parts: [house] });
        expect(wholeSection(null)).toBeNull();
    });

    it("writes a built section's words capitalized, and a whole part as it was published", () => {
        expect(formatSectionText(parts.slice(0, 3))).toBe("Ael Thas");
        expect(formatSectionText([{ key: "family", text: "de Lune", kind: "whole" }])).toBe("de Lune");
    });

    it("splits a name at its surname, each section's text read from its parts and with its shape", () => {
        const family = { key: "family", role: "family name", text: "Galanodel", section: "family", kind: "whole" };
        const result = {
            name: "Ael Thas Galanodel",
            shape: ["prefix", " ", "suffix"],
            parts: [...parts.slice(0, 3), family]
        };
        expect(sectionsOf(result)).toEqual({
            given: { text: "Ael Thas", parts: parts.slice(0, 3), shape: result.shape },
            family: { text: "Galanodel", parts: [family], shape: undefined }
        });
        const built = { ...result, name: "Ael Thas Gal", familyShape: ["prefix"], parts };
        expect(sectionsOf(built).family).toEqual({ text: "Gal", parts: [parts[3]], shape: ["prefix"] });
    });

    it("keeps the space 4.1.5 saved before the surname out of the first name's section", () => {
        const stored = [...parts.slice(0, 3), { key: "s3", role: "space", text: " ", section: "given" }, parts[3]];
        expect(sectionsOf({ parts: stored })).toMatchObject({
            given: { text: "Ael Thas", parts: parts.slice(0, 3) },
            family: { text: "Gal", parts: [parts[3]] }
        });
    });
});

describe("part builders", () => {
    const entry = { female: ["ra"], male: ["ran"], meaning: "Lord/Lady", sources: [{ title: "Book" }] };
    const FAMILY_SLOT = { section: "family", rolePrefix: "family " };

    it("puts a component in a slot with its key, role, section and kind, keeping its own fields", () => {
        const component = { text: "dor", method: METHOD.SPLIT, from: ["Dorn"] };
        expect(slotPart(component, "t0", "prefix", GIVEN_SLOT)).toEqual({
            ...component,
            key: "t0",
            role: "prefix",
            section: "given",
            kind: "prefix"
        });
        expect(slotPart(component, "n1", "suffix", FAMILY_SLOT)).toMatchObject({
            role: "family suffix",
            section: "family"
        });
    });

    it("makes a table part of one spelling, with the entry's meaning and sources", () => {
        expect(tablePart(entry, "ra", "t1", "suffix", GIVEN_SLOT)).toEqual({
            key: "t1",
            role: "suffix",
            text: "ra",
            meaning: "Lord/Lady",
            sources: entry.sources,
            section: "given",
            kind: "suffix"
        });
    });

    it("makes a published name one whole part", () => {
        const house = { text: "Baenre", sources: [{ title: "Book" }], meaning: "not carried" };
        expect(publishedPart(house, "house", "house", "family")).toEqual({
            key: "house",
            role: "house",
            text: "Baenre",
            method: "published",
            sources: house.sources,
            section: "family",
            kind: "whole"
        });
    });

    it("names the ways a part is made with the values saved names store", () => {
        expect(METHOD).toEqual({
            PUBLISHED: "published",
            SPLIT: "split",
            COMPOSED: "composed",
            DERIVED: "derived",
            TABLE: "table"
        });
    });

    it("names sections and kinds with the values saved names store", () => {
        expect(SECTION).toEqual({ GIVEN: "given", FAMILY: "family", PHRASE: "phrase" });
        expect(KIND).toEqual({ PREFIX: "prefix", SUFFIX: "suffix", WHOLE: "whole", JOINT: "joint" });
    });
});

describe("formatPartLabel", () => {
    it("names a surname by what it is: a family name or a house name", () => {
        const labels = ["family name", "family prefix", "family suffix", "house", "house prefix", "house suffix"].map(
            (role) => formatPartLabel({ role })
        );
        expect(labels).toEqual([
            "family name",
            "family name prefix",
            "family name suffix",
            "house name",
            "house name prefix",
            "house name suffix"
        ]);
    });

    it("uses any other role as it reads", () => {
        expect(["prefix", "suffix", "first name"].map((role) => formatPartLabel({ role }))).toEqual([
            "prefix",
            "suffix",
            "first name"
        ]);
    });

    it("shows the stored plain-apostrophe dwarf roles with typographic apostrophes", () => {
        expect(["parent's name", "ancestor's name"].map((role) => formatPartLabel({ role }))).toEqual([
            "parent’s name",
            "ancestor’s name"
        ]);
    });
});

describe("isSlotComponent and hasKnownMeaning", () => {
    const table = { kind: KIND.PREFIX, meaning: "Song" };

    it("counts only prefixes and suffixes as slot components", () => {
        expect([KIND.PREFIX, KIND.SUFFIX, KIND.WHOLE, KIND.JOINT].map((kind) => isSlotComponent({ kind }))).toEqual([
            true,
            true,
            false,
            false
        ]);
    });

    it("knows a table component's meaning, a list word's, a translation, a phrase's meaning and a Common-form compound", () => {
        const known = [
            table,
            { kind: KIND.WHOLE, meaning: "platinum" },
            { kind: KIND.WHOLE, meaning: "Moonwhisper", meaningSource: "Player's Handbook (5e)" },
            { kind: KIND.SUFFIX, wordMeaning: "Blessed by fell powers" },
            { kind: KIND.WHOLE, method: METHOD.COMPOSED }
        ];
        expect(known.map(hasKnownMeaning)).toEqual([true, true, true, true, true]);
    });

    it("knows no meaning for a split component, a published name without a translation, or a particle", () => {
        const unknown = [
            { ...table, method: METHOD.SPLIT },
            { kind: KIND.PREFIX },
            { kind: KIND.WHOLE, method: METHOD.PUBLISHED, meaning: "untranslated" },
            { kind: KIND.JOINT, meaning: "son of" }
        ];
        expect(unknown.map(hasKnownMeaning)).toEqual([false, false, false, false]);
    });
});

describe("isSamePart", () => {
    const ro = { key: "t0", role: "suffix", text: "ro", meaning: "Summer", section: "given", kind: "suffix" };
    it("tells apart two table entries with one spelling by their meaning", () => {
        expect(isSamePart(ro, { ...ro })).toBe(true);
        expect(isSamePart(ro, { ...ro, meaning: "Walker, Walks" })).toBe(false);
    });
    it("tells apart a table entry and a split component with the same letters", () => {
        const bare = { ...ro, meaning: undefined };
        expect(isSamePart(bare, { ...bare, method: "split", from: ["Rolen"] })).toBe(false);
        expect(isSamePart(ro, { ...ro, text: "ra" })).toBe(false);
    });
});

describe("formatFirstName", () => {
    it("is the first name alone, its parts joined, in lower case", () => {
        const part = (text, section) => ({ text, section, role: "name" });
        const parts = [part("Lei", SECTION.GIVEN), part("Minh", SECTION.GIVEN), part("Ko", SECTION.FAMILY)];
        expect(formatFirstName({ parts })).toBe("leiminh");
    });
});

describe("givenPartsOf", () => {
    const part = (text, section, role = "name") => ({ text, section, role });
    const space = part(" ", SECTION.GIVEN, "space");
    const textOf = (...parts) => givenPartsOf({ parts }).map((p) => p.text);

    it("keeps the space inside a two-word first name but none around it", () => {
        const family = part("Ko", SECTION.FAMILY);
        expect(textOf(family, space, part("Lei", SECTION.GIVEN), space, part("Minh", SECTION.GIVEN))).toEqual([
            "Lei",
            " ",
            "Minh"
        ]);
        expect(textOf(part("Lei", SECTION.GIVEN), space, family)).toEqual(["Lei"]);
    });

    it("gives nothing for a name with no first name", () => {
        expect(textOf(part("Ko", SECTION.FAMILY))).toEqual([]);
    });
});
