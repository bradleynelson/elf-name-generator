import { describe, expect, it } from "vitest";
import { GIVEN_SLOT } from "../../js/core/nameParts.js";
import { readTable } from "../../js/core/nameTables.js";
import { SplitComponents } from "../../js/core/splitComponents.js";
import { TableSection } from "../../js/core/TableSection.js";
import { cutFrom, nameTable } from "../helpers/nameData.js";
import { fixedRandom, seededRandom } from "../helpers/random.js";

// A made-up table, so each rule can be met on its own. Real tables are tested through the elf generators.
const SHORT = ["prefix", "suffix"];
const LONG = ["prefix", "suffix", "suffix"];
const TWO_WORDS = ["prefix", "suffix", " ", "prefix", "suffix"];
const AFTER_APOSTROPHE = ["suffix", "'", "prefix", "suffix"];
const entries = (texts) => texts.map((text) => ({ male: [text], female: [text], meaning: `meaning of ${text}` }));

/** A section whose split components are "mo" and "da", and the consonant runs it has asked about, in order. */
function sectionOf({ prefixes, suffixes, spelling = {} }) {
    const cut = cutFrom({
        openings: [{ text: "mo", from: ["Moda"] }],
        endings: [{ text: "da", sex: "male", from: ["Moda"] }]
    });
    const split = new SplitComponents(cut.split, { names: cut.names, sources: [] });
    const runsMet = [];
    split.clusters = { has: (run) => runsMet.push(run) > 0 };
    const tables = readTable(nameTable("given", { prefixes: entries(prefixes), suffixes: entries(suffixes) }));
    const rules = {
        shapes: [{ shape: SHORT, weight: 1 }],
        slots: { prefix: {}, suffix: {} },
        spelling: { longKeep: {}, ...spelling },
        joins: { letters: [] }
    };
    const place = { ...GIVEN_SLOT, keyPrefix: "t", shapeKey: "shape", splitsBySex: true };
    const section = new TableSection(
        { tables, splits: { given: split }, forbidden: [], glossary: new Set() },
        rules,
        place
    );
    return { section, runsMet };
}

const SEX = "male";
const componentAt = (section, index, slot, text) =>
    section.getCandidates({ key: `t${index}`, slot, sex: SEX }, true).find((part) => part.text === text);
const textsOf = (built) => built && built.parts.map((part) => part.text);
/** The section these components make, each in its slot of the shape. */
const nameOf = (section, shape, ...texts) => {
    const slots = [...shape.keys()].filter((index) => ["prefix", "suffix"].includes(shape[index]));
    const locks = Object.fromEntries(
        slots.map((index, i) => [`t${index}`, componentAt(section, index, shape[index], texts[i])])
    );
    return { ...section.completerFor(SEX, true)({ shape, locks }), shape };
};

// A search that goes on past a start already ruled out finds the same names, only far more slowly, so these count the
// consonants it asks about: it asks only where it tries to join another component.
describe("a search for the rest of a name stops at a start that is already", () => {
    const runsTriedAfter = ({ opening, suffixes = ["drin"], shape = SHORT, kept = {}, spelling }) => {
        const { section, runsMet } = sectionOf({ prefixes: [opening], suffixes, spelling });
        const locks = { t0: componentAt(section, 0, "prefix", opening) };
        for (const [index, text] of Object.entries(kept)) {
            locks[`t${index}`] = componentAt(section, index, shape[index], text);
        }
        section.completerFor(SEX, false)({ shape, locks });
        return runsMet;
    };

    it("awkward to say", () => {
        const search = { suffixes: ["eibr"], shape: LONG };
        expect(runsTriedAfter({ ...search, opening: "bae" })).toEqual([]);
        expect(runsTriedAfter({ ...search, opening: "ba" })).toContain("br");
    });

    it("too long for one more letter", () => {
        const search = { opening: "babab" };
        expect(runsTriedAfter({ ...search, spelling: { maxLetters: 5 } })).toEqual([]);
        expect(runsTriedAfter({ ...search, spelling: { maxLetters: 6 } })).toContain("bdr");
    });

    it("too long once the search has added to it", () => {
        const search = { opening: "bab", suffixes: ["drind"], shape: LONG };
        expect(runsTriedAfter({ ...search, spelling: { maxLetters: 8 } })).not.toContain("nddr");
        expect(runsTriedAfter({ ...search, spelling: { maxLetters: 13 } })).toContain("nddr");
    });

    it("too long for the components kept after it", () => {
        const search = { opening: "bab", shape: LONG, kept: { 2: "drin" } };
        expect(runsTriedAfter({ ...search, spelling: { maxLetters: 7 } })).toEqual([]);
        expect(runsTriedAfter({ ...search, spelling: { maxLetters: 8 } })).toContain("bdr");
    });

    it("of too many syllables", () => {
        const search = { opening: "bababa" };
        expect(runsTriedAfter({ ...search, spelling: { maxSyllables: 2 } })).toEqual([]);
        expect(runsTriedAfter({ ...search, spelling: { maxSyllables: 3 } })).toContain("dr");
    });
});

describe("a search for the rest of a name still finds", () => {
    it("two words that are each as long as a word may be", () => {
        const { section } = sectionOf({ prefixes: ["bab"], suffixes: ["dar"], spelling: { maxLetters: 6 } });
        const locks = { t0: componentAt(section, 0, "prefix", "bab") };
        expect(textsOf(section.completerFor(SEX, false)({ shape: TWO_WORDS, locks }))).toEqual([
            "bab",
            "dar",
            " ",
            "bab",
            "dar"
        ]);
    });

    it("a name whose part before an apostrophe is longer than a word may be", () => {
        const { section } = sectionOf({ prefixes: ["ba"], suffixes: ["da", "drindrin"], spelling: { maxLetters: 5 } });
        const locks = { t0: componentAt(section, 0, "suffix", "drindrin") };
        const found = section.completerFor(SEX, false)({ shape: AFTER_APOSTROPHE, locks });
        expect(textsOf(found)).toEqual(["drindrin", "'", "ba", "da"]);
    });
});

describe("the options for a component", () => {
    const { section } = sectionOf({ prefixes: ["ba"], suffixes: ["la"] });
    const optionsFor = (index, slot, text, options) =>
        section.getOptions(componentAt(section, index, slot, text), SEX, options).map((part) => part.text);

    it("add split components to the first one with Wild Magic", () => {
        expect(optionsFor(0, "prefix", "ba", {})).toEqual(["ba"]);
        expect(optionsFor(0, "prefix", "ba", { expanded: true })).toEqual(["ba", "mo"]);
    });

    it("add them to a later one only when it is a split component itself", () => {
        expect(optionsFor(1, "suffix", "la", { expanded: true })).toEqual(["la"]);
        expect(optionsFor(1, "suffix", "da", {})).toEqual(["la", "da"]);
    });
});

describe("a name with another component", () => {
    // the table's own suffix is too long, so only the split ending "da" completes a name
    const needsSplit = () => {
        const { section } = sectionOf({ prefixes: ["ba", "bo"], suffixes: ["drindrin"], spelling: { maxLetters: 6 } });
        const own = nameOf(section, SHORT, "ba", "da");
        return (text, options) =>
            section.generateFrom(componentAt(section, 0, "prefix", text), own, SEX, {
                expanded: false,
                locked: new Set(),
                random: seededRandom(1),
                ...options
            });
    };

    it("takes a split component after a table one only with Wild Magic, and makes none otherwise", () => {
        expect(needsSplit()("bo")).toBeNull();
        expect(textsOf(needsSplit()("bo", { expanded: true }))).toEqual(["bo", "da"]);
    });

    it("takes one after a split component even without Wild Magic", () => {
        expect(textsOf(needsSplit()("mo"))).toEqual(["mo", "da"]);
    });

    it("is found by a search, with its shape, when every draw fails", () => {
        // a draw at 0.9999 always takes the table's suffix
        const found = needsSplit()("mo", { random: fixedRandom(0.9999) });
        expect(textsOf(found)).toEqual(["mo", "da"]);
        expect(found.shape).toEqual(SHORT);
    });

    describe("draws what follows", () => {
        const { section } = sectionOf({ prefixes: ["ba", "bo", "bi"], suffixes: ["la", "ra", "na"] });
        const changesOf = (own, index, slot, text) => {
            const random = seededRandom(1);
            const choice = componentAt(section, index, slot, text);
            return Array.from({ length: 30 }, () =>
                section.generateFrom(choice, own, SEX, { expanded: false, locked: new Set(), random })
            );
        };

        it("anew each time", () => {
            const endings = changesOf(nameOf(section, SHORT, "ba", "la"), 0, "prefix", "bo").map((r) => textsOf(r)[1]);
            expect(new Set(endings)).toEqual(new Set(["la", "ra", "na"]));
        });

        it("only in the same word", () => {
            const own = nameOf(section, TWO_WORDS, "ba", "la", "bi", "na");
            for (const changed of changesOf(own, 0, "prefix", "bo")) {
                expect(textsOf(changed)).toEqual(["bo", expect.any(String), " ", "bi", "na"]);
                expect(changed.shape).toEqual(TWO_WORDS);
            }
            for (const changed of changesOf(own, 1, "suffix", "ra")) {
                expect(textsOf(changed)).toEqual(["ba", "ra", " ", "bi", "na"]);
            }
        });
    });
});
