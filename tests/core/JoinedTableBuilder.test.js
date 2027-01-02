import { describe, expect, it } from "vitest";
import { JoinedTableBuilder } from "../../js/core/JoinedTableBuilder.js";
import { GIVEN_SLOT, KIND } from "../../js/core/nameParts.js";
import { seededRandom } from "../helpers/random.js";

// A made-up table, so each rule can be met on its own. Real tables are tested through their species' generators.
const PLACE = { ...GIVEN_SLOT, keyPrefix: "g" };
const entries = (...texts) => texts.map((text) => ({ text, meaning: `meaning of ${text}` }));
const FEMALE_ENDING = { texts: ["a"], share: 0.5 };
const builderOf = ({
    prefixes,
    suffixes = prefixes,
    joining = { letters: ["e", "a"] },
    clusters = [],
    lengthShares = [1]
}) =>
    new JoinedTableBuilder({ prefixes: entries(...prefixes), suffixes: entries(...suffixes), sources: [] }, PLACE, {
        joining,
        clusters: new Set(clusters),
        lengthShares
    });
const componentAt = (builder, index, text) =>
    builder.getCandidates([], builder.keyAt(index), { sex: "male" }).find((part) => part.text === text);
/** The name of these components, with a random that never takes a letter or an ending it can leave out. */
const join = (builder, ...texts) => {
    const locks = Object.fromEntries(texts.map((t, index) => [builder.keyAt(index), componentAt(builder, index, t)]));
    return builder.generate({ sex: "male", locks, count: texts.length, random: () => 0.99 });
};
const textsOf = (parts) => parts?.map((part) => part.text);

describe("where two components meet", () => {
    const withLetters = builderOf({
        prefixes: ["dal", "mora"],
        suffixes: ["mor", "or"],
        joining: { letters: ["e", "a"], letterShare: 0.5, beforeVowels: true }
    });

    it("puts a letter between consonants that no published name runs together", () => {
        expect(textsOf(join(withLetters, "dal", "mor"))).toEqual(["dal", "a", "mor"]);
    });

    it("can leave the letter out before a vowel, and puts none after one", () => {
        expect(textsOf(join(withLetters, "dal", "or"))).toEqual(["dal", "or"]);
        expect(textsOf(join(withLetters, "mora", "mor"))).toEqual(["mora", "mor"]);
    });

    it("never lets two vowels meet", () => {
        expect(join(withLetters, "mora", "or")).toBeNull();
    });

    it("without letters, joins only consonants that a published name runs together", () => {
        const plain = builderOf({ prefixes: ["mor", "dal"], joining: { letters: [] }, clusters: ["rd"] });
        expect(textsOf(join(plain, "mor", "dal"))).toEqual(["mor", "dal"]);
        expect(join(plain, "dal", "mor")).toBeNull();
    });
});

describe("drawing components", () => {
    it("draws no component twice, so a name never has to be refused for it", () => {
        const three = builderOf({ prefixes: ["dal", "mor", "ket"] });
        const random = seededRandom(1);
        for (let i = 0; i < 200; i++) {
            const parts = three.generate({ sex: "male", locks: {}, count: 3, random });
            const components = parts.filter((part) => part.kind !== KIND.JOINT);
            expect(new Set(textsOf(components)).size).toBe(3);
        }
    });

    it("gives no name when nothing can follow a component", () => {
        const deadEnd = builderOf({ prefixes: ["dal"], suffixes: ["mor"], joining: { letters: [] } });
        expect(deadEnd.generate({ sex: "male", locks: {}, count: 3, random: seededRandom(1) })).toBeNull();
    });
});

// A share counts the draws below it, so a draw of exactly the share is the first that misses.
describe("a draw of exactly a share", () => {
    const rollAt = (builder, draw, options = {}) =>
        textsOf(builder.generate({ sex: "female", locks: {}, random: () => draw, ...options }));

    it("takes the next length", () => {
        const builder = builderOf({ prefixes: ["dal"], suffixes: ["mor"], lengthShares: [0.5, 0.5] });
        expect(rollAt(builder, 0.49)).toEqual(["dal"]);
        expect(rollAt(builder, 0.5)).toEqual(["dal", "a", "mor"]);
    });

    it("leaves out a letter the join does not need", () => {
        const joining = { letters: ["e"], letterShare: 0.5, beforeVowels: true };
        const builder = builderOf({ prefixes: ["dal"], suffixes: ["or"], joining });
        expect(rollAt(builder, 0.49, { count: 2 })).toEqual(["dal", "e", "or"]);
        expect(rollAt(builder, 0.5, { count: 2 })).toEqual(["dal", "or"]);
    });

    it("leaves out an ending", () => {
        const joining = { letters: [], endings: { single: { female: FEMALE_ENDING }, compound: {} } };
        const builder = builderOf({ prefixes: ["dal"], joining });
        expect(rollAt(builder, 0.49)).toEqual(["dala"]);
        expect(rollAt(builder, 0.5)).toEqual(["dal"]);
    });
});

describe("changing a component", () => {
    const builder = builderOf({
        prefixes: ["dal", "mor", "ket"],
        suffixes: ["or", "mor", "ket"],
        joining: { letters: ["e", "a"], letterShare: 0.5, beforeVowels: true }
    });
    const change = (parts, index, text) =>
        builder.generateChange(parts, builder.keyAt(index), componentAt(builder, index, text), "male");

    it("adds a letter when the new component needs one", () => {
        expect(textsOf(change(join(builder, "dal", "or"), 1, "mor"))).toEqual(["dal", "e", "mor"]);
    });

    it("refuses a component the name already has, next to it or not", () => {
        const named = join(builder, "dal", "ket", "mor");
        expect(change(named, 0, "ket")).toBeNull();
        expect(change(named, 0, "mor")).toBeNull();
    });

    it("may give the last component the ending of the name's sex when it has to be replaced", () => {
        const endings = { single: {}, compound: { female: FEMALE_ENDING } };
        const table = { prefixes: ["dal", "mor"], suffixes: ["mor", "ket"], joining: { letters: ["e"], endings } };
        const own = builderOf(table);
        const random = seededRandom(1);
        const replaced = Array.from({ length: 30 }, () =>
            own.generateFrom(join(own, "dal", "mor"), "g0", componentAt(own, 0, "mor"), {
                sex: "female",
                locked: new Set(),
                random
            })
        );
        expect(new Set(replaced.map((parts) => textsOf(parts).at(-1)))).toEqual(new Set(["ket", "keta"]));
    });

    it("offers endings only for the last component", () => {
        const female = builderOf({
            prefixes: ["dal"],
            suffixes: ["mor"],
            joining: { letters: ["e"], endings: { single: {}, compound: { female: FEMALE_ENDING } } }
        });
        const named = join(female, "dal", "mor");
        expect(textsOf(female.getCandidates(named, "g0", { sex: "female" }))).toEqual(["dal"]);
        expect(textsOf(female.getCandidates(named, "g1", { sex: "female" }))).toEqual(["mor", "mora"]);
    });
});
