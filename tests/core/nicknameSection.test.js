import { describe, expect, it } from "vitest";
import { createGeneratorFor } from "../../js/core/generators.js";
import { getLocks } from "../../js/core/nameEditing.js";
import { METHOD } from "../../js/core/nameParts.js";
import { createNicknameSection } from "../../js/core/nicknameSection.js";
import { needsWildMagic } from "../../js/core/wildMagic.js";
import { readLineageData, readSpeciesData } from "../helpers/nameData.js";
import { sample, seededRandom } from "../helpers/random.js";
import { expectManAndLadyBySex, isBuilt, nicknameOf } from "../helpers/sections.js";

it("takes only what starts with the or of for an epithet", () => {
    const rules = { nicknameShare: 0.5, sexOfWord: {} };
    const section = createNicknameSection({ words: [], tables: [], sources: [] }, rules);
    const roleOf = (text) => section.kindOf([{ text }]).role;
    expect(["the Wary", "of the Discerning Eye"].map(roleOf)).toEqual(["epithet", "epithet"]);
    expect(["Stone", "Master of Locks", "Bathe the Goat"].map(roleOf)).toEqual(["nickname", "nickname", "nickname"]);
    expect(section.kindOf([])).toBeUndefined();
});

describe("a nickname's other choices in the picker", () => {
    const published = { text: "Stone", use: "epithet", sources: [] };
    const table = { type: "nickname", sources: [], sets: [{ first: ["Iron", "Father"], second: ["Fist"] }] };
    const openingsFor = (tables, sex) => {
        const section = createNicknameSection(
            { words: [published], tables, sources: [] },
            { sexOfWord: { Father: "male" } }
        );
        const named = { sex, parts: [{ key: "nickname", text: "Stone", kind: "whole", section: "phrase" }] };
        return section
            .getTabs(named, "nickname", new Set(), { expanded: false, own: () => [] })
            .filter((tab) => !tab.isCurrent)
            .map((tab) => tab.options.map(({ text }) => text));
    };

    it("are the table's first words for the name's sex when no nickname is cut into words", () => {
        expect(openingsFor([table], "male")).toEqual([["Iron", "Father"]]);
        expect(openingsFor([table], "female")).toEqual([["Iron"]]);
    });

    it("pair a cut word, without Wild Magic, only as a published nickname does", () => {
        const word = (text, use, names) => ({ text, use, names, sources: [] });
        const section = createNicknameSection(
            {
                words: [
                    word("Iron Hand", "epithet"),
                    word("Stone Fist", "epithet"),
                    word("Iron Fist", "glossary"),
                    word("Iron", "nickname-first", ["Iron Hand"]),
                    word("hand", "nickname-second", ["Iron Hand"]),
                    word("fist", "nickname-second", ["Stone Fist"])
                ],
                tables: [],
                sources: []
            },
            { sexOfWord: {} }
        );
        const parts = section.builder.generate({
            sex: "male",
            locks: {},
            expanded: true,
            random: () => 0
        });
        const secondWords = (expanded) =>
            section.getCandidates({ sex: "male", parts }, "k1", { expanded }).map(({ text }) => text);
        expect(secondWords(true)).toEqual(["hand", "fist"]);
        expect(secondWords(false)).toEqual(["hand"]);
    });

    it("are none when there is no table either", () => {
        expect(openingsFor([], "male")).toEqual([]);
    });
});

const SEED = 32900;
const data = readSpeciesData();
const isCut = (part) => part.method === METHOD.SPLIT;
const SIZES = { halfling: 6000, "surface-gnome": 3000, svirfneblin: 6000, goliath: 1000 };

describe.each(Object.keys(SIZES))("%s nicknames built with Wild Magic", (lineage) => {
    const gen = createGeneratorFor(data)(lineage);
    const { words, tables } = readLineageData(lineage);
    const table = tables.find(({ type }) => type === "nickname");
    const namesOf = (use) => new Map(words.filter((w) => w.use === use).map((w) => [w.text.toLowerCase(), w.names]));
    const cut = [namesOf("nickname-first"), namesOf("nickname-second")];
    const inTable = ["first", "second"].map(
        (slot) => new Set((table?.sets ?? []).flatMap((set) => set[slot]).map((text) => text.toLowerCase()))
    );
    const rollsWith = (options, size = SIZES[lineage]) =>
        ["feminine", "masculine"].flatMap((style) => sample(gen, size, { style, ...options }));
    const built = rollsWith({ expanded: true }).filter((r) => isBuilt(nicknameOf(r)));
    const withCut = built.filter((r) => nicknameOf(r).some(isCut));
    const textsIn = (r) => nicknameOf(r).map((p) => p.text);

    it("takes words of published nicknames, each citing the ones it came from, and no word the table has", () => {
        expect(withCut.length).toBeGreaterThan(20);
        for (const result of withCut) {
            expect(needsWildMagic(result)).toBe(true);
            nicknameOf(result).forEach((part, index) => {
                const text = part.text.toLowerCase();
                if (!isCut(part)) return expect(inTable[index].has(text), result.name).toBe(true);
                expect(cut[index].get(text)).toEqual(expect.arrayContaining(part.from));
                expect([part.from.length > 0, part.sources.length > 0, inTable[index].has(text)]).toEqual([
                    true,
                    true,
                    false
                ]);
            });
        }
    });

    it("writes two different words as one, with no letter three times in a row", () => {
        for (const result of withCut) {
            const [first, second] = textsIn(result).map((text) => text.toLowerCase());
            expect(first).not.toBe(second);
            expect(result.name.toLowerCase()).toContain(`“${first}${second}”`);
            expect(result.name).not.toMatch(/([a-z])\1\1/i);
        }
    });

    it("spells every first word with a capital and every second without, so a list mixes no cases", () => {
        for (const result of built)
            expect(textsIn(result)).toEqual([/^\p{Lu}/u, /^\p{Ll}/u].map((letter) => expect.stringMatching(letter)));
        const [named] = withCut;
        const [first, second] = ["k0", "k1"].map((key) => gen.optionsFor(named, key, { expanded: true }));
        expect(first.filter((o) => !/^\p{Lu}/u.test(o.text))).toEqual([]);
        expect(second.filter((o) => !/^\p{Ll}/u.test(o.text))).toEqual([]);
    });

    it("opens a first word's list to cut words only with Wild Magic", () => {
        const choicesWith = (expanded) =>
            gen.getOpenChoices(withCut[0], "k0", { expanded, locked: new Set() }).filter(isCut);
        expect(choicesWith(true).length).toBeGreaterThan(0);
        expect(choicesWith(false)).toEqual([]);
    });

    it("uses no cut word without Wild Magic", () => {
        expect(rollsWith({}, 1000).flatMap(nicknameOf).filter(isCut)).toEqual([]);
    });

    it("keeps a locked word of either kind in its place, with Wild Magic on or off", () => {
        const random = seededRandom(SEED);
        for (const named of [withCut[0], withCut.at(-1)]) {
            for (const part of nicknameOf(named)) {
                const locks = getLocks(named, new Set([part.key]));
                for (const expanded of [true, false]) {
                    const style = named.sex === "female" ? "feminine" : "masculine";
                    const result = gen.generate({ style, expanded, locks, random });
                    expect(nicknameOf(result)).toContainEqual(part);
                }
            }
        }
    });

    it("offers each word once, the one shown among them, and changes only that word", () => {
        for (const named of withCut.slice(0, 10)) {
            for (const [index, part] of nicknameOf(named).entries()) {
                for (const expanded of [true, false]) {
                    const options = gen.optionsFor(named, part.key, { expanded });
                    const texts = options.map((o) => o.text.toLowerCase());
                    expect(options).toContainEqual(part);
                    expect(new Set(texts).size).toBe(texts.length);
                    const changed = gen.generatePartChange(named, part.key, options.at(-1));
                    const expected = nicknameOf(named).with(index, options.at(-1));
                    expect(nicknameOf(changed)).toEqual(expected);
                }
            }
        }
    });

    it("offers cut words to open a nickname only with Wild Magic", () => {
        const whole = rollsWith({}, 1000).find(
            (r) => nicknameOf(r)[0] && !isBuilt(nicknameOf(r)) && r.name.includes("“")
        );
        const openings = (expanded) => gen.getPartTabs(whole, "nickname", new Set(), { expanded })[1]?.options ?? [];
        expect(openings(false).filter(isCut)).toEqual([]);
        const opening = openings(true).find(isCut);
        const named = gen.generateKindChange(whole, "nickname", opening, {
            expanded: true,
            random: seededRandom(SEED)
        });
        expect(nicknameOf(named)[0]).toEqual(opening);
    });
});

describe("a cut word beside the table's", () => {
    const gen = createGeneratorFor(data)("halfling");
    const rolls = ["feminine", "masculine"].flatMap((style) => sample(gen, 6000, { style, expanded: true }));
    const built = rolls.filter((r) => isBuilt(nicknameOf(r)));

    it("makes pairs of both kinds as well as pairs of each", () => {
        const kinds = new Set(built.map((r) => nicknameOf(r).map(isCut).join()));
        expect(kinds).toEqual(new Set(["false,false", "false,true", "true,false", "true,true"]));
    });

    it("keeps Man for men and Lady for women", () => {
        expectManAndLadyBySex(built);
    });

    it("pairs a locked cut word, without Wild Magic, only as it is published", () => {
        const named = built.find((r) => nicknameOf(r)[0].text === "High");
        const locks = getLocks(named, new Set(["k0"]));
        const style = named.sex === "female" ? "feminine" : "masculine";
        const pairs = sample(gen, 40, { style, locks }).map((r) => nicknameOf(r)[1].text);
        expect(new Set(pairs)).toEqual(new Set(["roll"]));
    });
});

it("offers a goliath's table words from any set beside a cut word, but from one set beside each other", () => {
    const gen = createGeneratorFor(data)("goliath");
    const rolls = sample(gen, 1000, { style: "unisex", expanded: true });
    const named = rolls.find((r) => nicknameOf(r)[0].text === "Bear" && !isCut(nicknameOf(r)[1]));
    const offered = gen.optionsFor(named, "k1", { expanded: true });
    expect(offered.filter((o) => !isCut(o)).map((o) => o.text)).toContain("hunter");
    expect(offered.filter((o) => !isCut(o)).map((o) => o.text)).not.toContain("weaver");
    expect(offered.filter(isCut).map((o) => o.text)).toContain("shadow");
});
