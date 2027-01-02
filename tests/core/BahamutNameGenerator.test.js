import { beforeAll, describe, expect, it } from "vitest";
import { BahamutNameGenerator } from "../../js/core/BahamutNameGenerator.js";
import { DRAGONBORN_LINEAGE_RULES } from "../../js/core/dragonbornLineages.js";
import { createGeneratorFor } from "../../js/core/generators.js";
import { getLocks } from "../../js/core/nameEditing.js";
import { KIND } from "../../js/core/nameParts.js";
import { hasTripleLetter } from "../../js/core/spelling.js";
import { readLineageData, readSpeciesData, source } from "../helpers/nameData.js";
import { fixedRandom, seededRandom } from "../helpers/random.js";

const BAHAMUT = "bahamut";
const data = readLineageData(BAHAMUT);
const WORDS = new Map(data.words.map((w) => [w.text, w]));
const ROTD = "Races of the Dragon (3.5e)";

const generator = () => createGeneratorFor(readSpeciesData())(BAHAMUT);
const sampleOf = (options, count = 400, gen = generator()) => {
    const random = seededRandom(23);
    return Array.from({ length: count }, () => gen.generate({ random, ...options }));
};
const wordParts = (result) => result.parts.filter((p) => p.kind !== KIND.JOINT);
const hasUx = (result) => result.parts.some((p) => p.key === "ux");
const nameWords = (result) => result.name.split(" ");

describe("a dragonborn of Bahamut's name: words of the Draconic word list", () => {
    it("every part is a list word, with the meaning the list gives and the book it comes from", () => {
        for (const result of sampleOf({ style: "unisex" })) {
            for (const part of wordParts(result)) {
                const listed = WORDS.get(part.text.toLowerCase());
                expect(listed, `${result.name}: ${part.text}`).toBeDefined();
                expect(part.meaning).toBe(listed.meaning);
                expect(part.sources.map((s) => s.title)).toEqual([ROTD]);
                expect(part.method).toBeUndefined();
            }
            expect(result.subrace).toBe(BAHAMUT);
        }
    });

    it("leaves out the grammar words and the dragonborn forms the lineage explains instead", () => {
        for (const text of ["tibur", "fintir", "tiathar", "arcath", "bejik", "vur", "wux"])
            expect(WORDS.has(text)).toBe(false);
    });

    // Sampling: 3,000 unisex rolls from one seed; the rates are the chosen ones, so a wide band catches a wrong weight
    it("puts ux in about 4 names of 5, as Word ux Word or Ux Word about 3 to 2, and joins about 1 name word in 7", () => {
        const results = sampleOf({ style: "unisex" }, 3000);
        const withUx = results.filter(hasUx);
        const leading = withUx.filter((r) => r.parts[0].key === "ux");
        expect(withUx.length / results.length).toBeGreaterThan(0.76);
        expect(withUx.length / results.length).toBeLessThan(0.84);
        expect(leading.length / withUx.length).toBeGreaterThan(0.36);
        expect(leading.length / withUx.length).toBeLessThan(0.44);
        const words = results.flatMap(nameWords).filter((w) => w.toLowerCase() !== "ux");
        const joined = words.filter((w) => !WORDS.has(w.toLowerCase()));
        expect(joined.length / words.length).toBeGreaterThan(0.12);
        expect(joined.length / words.length).toBeLessThan(0.17);
    });

    it("capitalizes each name word, but not ux after the first word", () => {
        for (const result of sampleOf({ style: "unisex" })) {
            nameWords(result).forEach((w, index) => {
                if (index > 0 && w.toLowerCase() === "ux") expect(w, result.name).toBe("ux");
                else expect(w[0], result.name).toBe(w[0].toUpperCase());
            });
        }
    });

    it("never joins two words into a triple letter", () => {
        for (const result of sampleOf({ style: "unisex" }, 2000)) expect(hasTripleLetter(result.name)).toBe(false);
    });
});

describe("words that name a sex", () => {
    const uses = (results, text) => results.some((r) => wordParts(r).some((p) => p.text.toLowerCase() === text));

    it("uses aesthyr (female) only in female names and sthyr (male) only in male ones", () => {
        const female = sampleOf({ style: "feminine" }, 3000);
        const male = sampleOf({ style: "masculine" }, 3000);
        const unisex = sampleOf({ style: "unisex" }, 3000);
        expect(uses(female, "aesthyr")).toBe(true);
        expect(uses(male, "sthyr")).toBe(true);
        expect(uses(female, "sthyr") || uses(male, "aesthyr")).toBe(false);
        expect(uses(unisex, "aesthyr") || uses(unisex, "sthyr")).toBe(false);
    });
});

describe("changing and keeping parts", () => {
    const gen = generator();
    const results = sampleOf({ style: "masculine" }, 200, gen);
    const twoWords = results.find((r) => hasUx(r) && r.parts[0].key !== "ux");

    it("offers every word the sex may use for a word, and changes only that word", () => {
        const [first] = wordParts(twoWords);
        const options = gen.optionsFor(twoWords, first.key);
        expect(options.length).toBe([...WORDS.values()].filter((w) => w.sex !== "female").length - 1);
        const choice = options.find((o) => o.text.toLowerCase() === "bensvelk");
        const changed = gen.generatePartChange(twoWords, first.key, choice);
        expect(nameWords(changed)[0]).toBe("Bensvelk");
        expect(nameWords(changed).slice(1)).toEqual(nameWords(twoWords).slice(1));
    });

    it("offers only ux for ux", () => {
        expect(gen.optionsFor(twoWords, "ux").map((o) => o.text)).toEqual(["ux"]);
    });

    const uxFirst = results.find((r) => r.parts[0].key === "ux");
    const oneWord = results.find((r) => !hasUx(r) && r.shape.length === 1);

    // a word keeps its slot; ux keeps its place in the name, first or after the first word, and so its case
    it("keeps a locked word in its place, and a locked ux in its place and case, through rolls", () => {
        const random = seededRandom(3);
        const leadsWithUx = (result) => result.parts[0].key === "ux";
        for (const start of [twoWords, uxFirst]) {
            const word = wordParts(start).find((p) => p.key !== "ux");
            const place = start.parts.indexOf(word);
            for (const key of [word.key, "ux"]) {
                const locks = getLocks(start, new Set([key]));
                for (let i = 0; i < 30; i++) {
                    const rolled = gen.generate({ style: "masculine", locks, reshape: true, random });
                    const kept = rolled.parts.find((p) => p.key === key);
                    expect(kept.text, rolled.name).toBe(locks[key].text);
                    if (key === "ux") expect(leadsWithUx(rolled), rolled.name).toBe(leadsWithUx(start));
                    else expect(rolled.parts[place], rolled.name).toBe(kept);
                }
            }
        }
    });

    it("keeps the locked name's shape unless asked to reshape", () => {
        const locks = getLocks(oneWord, new Set(["d0"]));
        const random = seededRandom(5);
        const kept = Array.from({ length: 30 }, () => gen.generate({ style: "masculine", locks, random }));
        expect(kept.every((r) => r.shape.join() === oneWord.shape.join())).toBe(true);
        const reshaped = Array.from({ length: 30 }, () =>
            gen.generate({ style: "masculine", locks, reshape: true, random })
        );
        expect(reshaped.some((r) => r.shape.join() !== oneWord.shape.join())).toBe(true);
    });

    // a saved name keeps the words it was made with, even once the list respells or drops one
    it("keeps a locked or unchanged word the list no longer has", () => {
        const dropped = { ...twoWords.parts.find((p) => p.key === "d0"), text: "olderspelling", meaning: "old" };
        const saved = { ...twoWords, parts: twoWords.parts.map((p) => (p.key === "d0" ? dropped : p)) };
        const rolled = gen.generate({
            style: "masculine",
            locks: getLocks(saved, new Set(["d0"])),
            random: seededRandom(4)
        });
        expect(rolled.parts[0].text).toBe("olderspelling");
        const [, , , , last] = saved.parts;
        const changed = gen.generatePartChange(saved, last.key, gen.optionsFor(saved, last.key)[0]);
        expect(nameWords(changed)[0]).toBe("Olderspelling");
    });

    it("refuses a lock on a part these names do not have", () => {
        const locks = { clan: { key: "clan", text: "Kerrhylon" } };
        expect(() => gen.generate({ style: "masculine", locks, random: seededRandom(1) })).toThrow(
            "Dragonborn of Bahamut names have no such part"
        );
    });

    it("offers no choices for a part it does not hold or one with no picker", () => {
        for (const key of ["nothing", "s1"]) expect(gen.optionsFor(twoWords, key), key).toEqual([]);
    });

    it("has no + or - controls", () => {
        expect(gen.getStructureControls(twoWords)).toEqual([]);
        expect(gen.generateStructureChange(twoWords, "optional")).toBeNull();
    });
});

describe("a small made-up word list", () => {
    const listWord = (text, meaning, more = {}) => ({
        text,
        use: "draconic",
        meaning,
        lineages: [BAHAMUT],
        generic: false,
        sources: [source(ROTD)],
        ...more
    });
    const gen = new BahamutNameGenerator(
        {
            names: [],
            tables: [],
            words: [listWord("vyth", "steel"), listWord("jhank", "hammer"), listWord("ux", "platinum")],
            split: {},
            sources: []
        },
        DRAGONBORN_LINEAGE_RULES[BAHAMUT]
    );

    // draws: the shape (Word ux Word first, a joined single word last), then each word slot's word in turn
    it("builds Word ux Word, each word with its meaning and ux lower case inside the name", () => {
        const result = gen.generate({ style: "unisex", random: fixedRandom(0, 0, 0.9) });
        expect(result.name).toBe("Vyth ux Jhank");
        expect(wordParts(result).map((p) => [p.text, p.meaning])).toEqual([
            ["vyth", "steel"],
            ["ux", "platinum"],
            ["jhank", "hammer"]
        ]);
    });

    it("fails plainly when the list has no word for the sex asked for", () => {
        const female = new BahamutNameGenerator(
            { names: [], tables: [], words: [listWord("sthyr", "male", { sex: "male" }), listWord("ux", "platinum")] },
            DRAGONBORN_LINEAGE_RULES[BAHAMUT]
        );
        expect(() => female.generate({ style: "feminine", random: seededRandom(2) })).toThrow(
            "Could not make a dragonborn of Bahamut name"
        );
    });

    it("uses a word marked for both sexes in names of every sex", () => {
        const both = new BahamutNameGenerator(
            {
                names: [],
                tables: [],
                words: [listWord("vyth", "steel", { sex: "unisex" }), listWord("ux", "platinum")]
            },
            DRAGONBORN_LINEAGE_RULES[BAHAMUT]
        );
        for (const style of ["feminine", "masculine", "unisex"])
            expect(both.generate({ style, random: seededRandom(7) }).name).toMatch(/Vyth/);
    });

    it("makes only names without ux when the list has no ux", () => {
        const noUx = new BahamutNameGenerator(
            { names: [], tables: [], words: [listWord("vyth", "steel"), listWord("jhank", "hammer")] },
            DRAGONBORN_LINEAGE_RULES[BAHAMUT]
        );
        const random = seededRandom(6);
        for (let i = 0; i < 20; i++) expect(hasUx(noUx.generate({ style: "unisex", random }))).toBe(false);
    });

    describe("changing the first of two joined words", () => {
        // "ass" cannot take "sar": a letter would come three times in a row
        const words = ["ass", "sar", "vyth"].map((text) => listWord(text, `meaning of ${text}`));
        const joining = new BahamutNameGenerator(
            { names: [], tables: [], words: [...words, listWord("ux", "platinum")] },
            DRAGONBORN_LINEAGE_RULES[BAHAMUT]
        );
        const random = seededRandom(3);
        const at = 0;
        let named, first, second, ass;
        // here, not as the file loads, so that a fault fails these tests and not the whole file
        beforeAll(() => {
            named = Array.from({ length: 2000 }, () => joining.generate({ style: "unisex", random })).find(
                ({ name }) => name === "Vythsar ux Sarvyth"
            );
            [first, second] = named.parts;
            ass = { ...first, text: "ass" };
        });
        const textsWith = (locked) =>
            joining.getOpenChoices(named, first.key, { locked: new Set(locked) }).map((p) => p.text.toLowerCase());

        it("offers what some word can follow, or only what the locked word can", () => {
            expect(textsWith([])).toEqual(["ass", "sar", "vyth"]);
            expect(textsWith([second.key])).toEqual(["sar", "vyth"]);
        });

        it("draws another second word that fits, and keeps every other part", () => {
            const changed = Array.from({ length: 30 }, () =>
                joining.generateKindChange(named, first.key, ass, { random })
            );
            const textsIn = ({ parts }) => parts.map((p) => p.text);
            for (const result of changed) {
                expect(textsIn(result).toSpliced(at, 2)).toEqual(textsIn(named).toSpliced(at, 2));
                expect(result.parts[at].text).toBe("ass");
            }
            expect(new Set(changed.map(({ parts }) => parts[at + 1].text))).toEqual(new Set(["ass", "vyth"]));
        });

        it("keeps a locked second word", () => {
            const locked = new Set([second.key]);
            const changeTo = (text) =>
                joining.generateKindChange(named, first.key, { ...first, text }, { random, locked });
            for (let i = 0; i < 10; i++) expect(changeTo("sar").parts[at + 1].text).toBe("sar");
            expect(changeTo("ass")).toBeNull();
        });
    });

    it("joins two words into one name word, each part keeping its own meaning", () => {
        const result = gen.generate({ style: "unisex", random: fixedRandom(0.9999, 0, 0.9) });
        expect(result.name).toBe("Vythjhank");
        expect(wordParts(result).map((p) => [p.kind, p.meaning])).toEqual([
            [KIND.PREFIX, "steel"],
            [KIND.SUFFIX, "hammer"]
        ]);
    });
});
