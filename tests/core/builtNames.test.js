import { describe, expect, it } from "vitest";
import { createCompleter, generateBuiltName, keepsLengthUnderLocks } from "../../js/core/builtNames.js";
import { GIVEN_SLOT, METHOD } from "../../js/core/nameParts.js";
import { seededRandom } from "../helpers/random.js";

const SECTION = { ...GIVEN_SLOT, keyPrefix: "g" };
const split = (text) => ({ text, method: METHOD.SPLIT });
const tableFor =
    (texts) =>
    ({ key, slot }) => ({ key, role: slot, text: texts[slot], section: "given", kind: slot });
const plan = (overrides = {}) => ({
    shape: ["prefix", "suffix"],
    locks: {},
    section: SECTION,
    splitsFor: () => [],
    hasTable: () => true,
    drawTable: tableFor({ prefix: "dor", suffix: "ak" }),
    joinRules: { letters: [], basis: "Test book", clusters: new Set(), keyPrefix: "g", section: "given" },
    spell: (parts) => parts.map((p) => p.text).join(""),
    ...overrides
});
const texts = (built) => built?.parts.map((p) => p.text);
// "dor" and "tak" meet at "rt", which no published name of these tests has, so they need a joining letter
const needsLetter = (letters) => ({
    joinRules: { ...plan().joinRules, letters },
    drawTable: tableFor({ prefix: "dor", suffix: "tak" })
});

describe("generateBuiltName", () => {
    it("draws a table component for each slot and joins them", () => {
        expect(generateBuiltName(plan(), seededRandom(1))).toMatchObject({ text: "dorak" });
    });

    it("keeps a locked part and an apostrophe or space in their places", () => {
        const locked = { key: "g2", role: "prefix", text: "il", section: "given", kind: "prefix" };
        const built = generateBuiltName(
            plan({ shape: ["prefix", "suffix", " ", "prefix", "suffix"], locks: { g3: locked } }),
            seededRandom(1)
        );
        expect(texts(built)).toEqual(["dor", "ak", " ", "il", "ak"]);
        expect(built.parts[3]).toBe(locked);
    });

    it("always takes a split component in a slot with no table, and nothing when it has neither", () => {
        const splitsOnly = plan({
            hasTable: () => false,
            splitsFor: (slot) => [split(slot === "prefix" ? "gru" : "mak")]
        });
        expect(texts(generateBuiltName(splitsOnly, seededRandom(1)))).toEqual(["gru", "mak"]);
        expect(generateBuiltName({ ...splitsOnly, splitsFor: () => [] }, seededRandom(1))).toBeNull();
    });

    it("takes a split component in about half of slots that also have a table (the split share)", () => {
        const both = plan({ splitsFor: () => [split("a")] });
        const random = seededRandom(7);
        const prefixes = Array.from({ length: 400 }, () => generateBuiltName(both, random).parts[0]);
        const share = prefixes.filter((p) => p.method === METHOD.SPLIT).length / prefixes.length;
        expect(share).toBeGreaterThan(0.4);
        expect(share).toBeLessThan(0.6);
    });

    it("draws only split components that join the component before and a locked one after", () => {
        const joinRules = { ...plan().joinRules, clusters: new Set(["rk"]) };
        const locked = { key: "g1", role: "suffix", text: "kar", section: "given", kind: "suffix" };
        // "dor" + "kar" join through "rk"; "dot" + "kar" would need "tk", which no published name has. A draw of 0
        // takes the first option, so a draw that ignored the locked part would take "dot" and fail at the join.
        const built = generateBuiltName(
            plan({
                joinRules,
                hasTable: () => false,
                splitsFor: () => [split("dot"), split("dor")],
                locks: { g1: locked }
            }),
            () => 0
        );
        expect(texts(built)).toEqual(["dor", "kar"]);
    });

    it("judges a split after an apostrophe or space by what follows, not by the mark", () => {
        const built = generateBuiltName(
            plan({ shape: ["suffix", "'", "prefix"], hasTable: () => false, splitsFor: () => [split("tor")] }),
            seededRandom(1)
        );
        expect(texts(built)).toEqual(["tor", "'", "tor"]);
    });

    it("keeps a locked joining letter while it fits, so the other joins stay as they were", () => {
        const kept = { key: "gj1", role: "joining letter", text: "i", section: "given", kind: "joint" };
        const built = generateBuiltName(plan({ ...needsLetter(["a", "i"]), locks: { gj1: kept } }), seededRandom(1));
        expect(texts(built)).toEqual(["dor", "i", "tak"]);
    });

    it("tries every joining letter that fits, in random order, until the spelling accepts one", () => {
        const onlyWithI = (parts) => (parts.some((p) => p.text === "i") ? parts.map((p) => p.text).join("") : null);
        for (const seed of [1, 2, 3, 4, 5]) {
            expect(
                generateBuiltName(plan({ ...needsLetter(["a", "e", "i"]), spell: onlyWithI }), seededRandom(seed)).text
            ).toBe("doritak");
        }
    });

    it("gives null when the spelling rules the joined name out", () => {
        expect(generateBuiltName(plan({ spell: () => null }), seededRandom(1))).toBeNull();
    });
});

describe("createCompleter (a part change builds from any candidate; no draw or preference rules a name out)", () => {
    const JOIN_RULES = plan().joinRules;
    const generateCompletion = ({ shape, locks, ...rest }) => createCompleter(rest)({ shape, locks });
    const part = (key, slot) => (text) => ({ key, text, role: slot, section: "given", kind: slot });
    const completion = (candidates, overrides = {}) => ({
        shape: ["prefix", "suffix"],
        locks: {},
        section: SECTION,
        candidatesFor: ({ key, slot }) => candidates[slot].map(part(key, slot)),
        joinRules: JOIN_RULES,
        spell: (parts) => parts.map((p) => p.text).join(""),
        ...overrides
    });

    it("finds a completion past candidates whose names do not spell, and gives null when none spells", () => {
        // only "dor" + "in" spells
        const spell = (parts) => (parts.map((p) => p.text).join("") === "dorin" ? "dorin" : null);
        const change = completion({ prefix: ["bel", "dor"], suffix: ["ak", "in", "ek"] }, { spell });
        expect(generateCompletion(change)?.text).toBe("dorin");
        expect(generateCompletion({ ...change, spell: () => null })).toBeNull();
    });

    it("keeps a locked part and an apostrophe or space in their places, and keys each slot", () => {
        const locked = { key: "g3", role: "prefix", text: "il", section: "given", kind: "prefix" };
        const change = completion(
            { prefix: ["dor"], suffix: ["ak"] },
            { shape: ["prefix", "suffix", " ", "prefix", "suffix"], locks: { g3: locked } }
        );
        const built = generateCompletion(change);
        expect(texts(built)).toEqual(["dor", "ak", " ", "il", "ak"]);
        expect(built.parts[3]).toBe(locked);
        expect(built.parts.map((p) => p.key)).toEqual(["g0", "g1", "s2", "g3", "g4"]);
    });

    it("tries every joining letter that fits until the spelling accepts one", () => {
        const spell = (parts) => (parts[1].text === "e" ? parts.map((p) => p.text).join("") : null);
        const change = completion(
            { prefix: ["dor"], suffix: ["tak"] },
            { joinRules: { ...JOIN_RULES, letters: ["a", "e"] }, spell }
        );
        expect(texts(generateCompletion(change))).toEqual(["dor", "e", "tak"]);
    });

    it("looks no further past a component that cannot join the one before it", () => {
        // "dor" meets every suffix at a cluster no published name has and the rules have no letter, so nothing joins
        const asked = [];
        const clusters = { has: (cluster) => (asked.push(cluster), false) };
        const change = completion(
            { prefix: ["dor"], suffix: ["tak", "tek", "tik"] },
            { shape: ["prefix", "suffix", "suffix"], joinRules: { ...JOIN_RULES, clusters } }
        );
        expect(generateCompletion(change)).toBeNull();
        // once for each suffix after "dor"; never for a join past a suffix that could not follow it
        expect(asked).toHaveLength(3);
    });

    it("asks whether a start can go on, given what is left: each fixed text, and nothing for a free slot", () => {
        const asked = [];
        const canStart = (parts, textsLeft) => asked.push([parts.map((p) => p.text).join(""), textsLeft]);
        const change = completion(
            { prefix: ["do"], suffix: ["a"] },
            { shape: ["prefix", "suffix", " ", "suffix"], locks: { g3: part("g3", "suffix")("tak") }, canStart }
        );
        generateCompletion(change);
        expect(asked.slice(0, 3)).toEqual([
            ["", [undefined, undefined, " ", "tak"]],
            ["do", [undefined, " ", "tak"]],
            ["doa", [" ", "tak"]]
        ]);
    });

    it("lists each slot's candidates once, however many shapes and locks it is asked about", () => {
        const asked = [];
        const complete = createCompleter({
            section: SECTION,
            candidatesFor: ({ key, slot }) => (asked.push(key), [{ key, text: "ak", role: slot, kind: slot }]),
            joinRules: JOIN_RULES,
            spell: (parts) => parts.map((p) => p.text).join("")
        });
        const opening = (text) => ({ g0: { key: "g0", text, role: "prefix", kind: "prefix" } });
        for (const text of ["dor", "bel", "gim"]) complete({ shape: ["prefix", "suffix"], locks: opening(text) });
        expect(complete({ shape: ["prefix", "suffix", "suffix"], locks: opening("dor") })?.text).toBe("dorakak");
        expect(asked).toEqual(["g1", "g2"]);
    });
});

describe("the roll's length preference under locks", () => {
    const rules = { longLetters: 5, longSyllables: 9, longKeep: 0 };
    const keeps = (locks) =>
        keepsLengthUnderLocks({ shape: ["prefix", " ", "suffix"], locks, keyPrefix: "g" }, rules, () => 0.5)("longer");

    it("does not hold when every component is locked, so the roll chooses nothing", () => {
        expect(keeps({ g0: { text: "lon" }, g2: { text: "ger" } })).toBe(true);
    });

    it("holds while a component is free", () => {
        expect(keeps({ g0: { text: "lon" } })).toBe(false);
        expect(keeps({})).toBe(false);
    });
});
