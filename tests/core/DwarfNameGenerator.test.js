import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DwarfNameGenerator } from "../../js/core/DwarfNameGenerator.js";
import { DWARF_LINEAGE_RULES } from "../../js/core/dwarfLineages.js";
import { getLocks } from "../../js/core/nameEditing.js";
import { isLockableWord, KIND, phraseWordKey, SECTION } from "../../js/core/nameParts.js";
import { DWARF_LINEAGES, getLineage, SPECIES } from "../../js/core/species.js";
import {
    createCheckedGeneratorFor,
    cutFrom,
    cutWithAnUnjoinableEnding,
    cutWithTooLongOpenings,
    rollBuilt,
    nameTable,
    publishedName,
    readLineageData,
    readSpeciesData,
    source,
    word
} from "../helpers/nameData.js";
import { fixedRandom, seededRandom } from "../helpers/random.js";

const { SHIELD, GOLD, WILD, DUERGAR } = DWARF_LINEAGES;
const generatorFor = createCheckedGeneratorFor(readSpeciesData());
const SAMPLE = 400;
// a small fixture names only the data its test needs; the rest is empty
const dwarfGenerator = (data, rules) =>
    new DwarfNameGenerator({ names: [], tables: [], words: [], split: {}, sources: [], ...data }, rules);
const sampleOf = (lineage, options = {}, size = SAMPLE) => {
    const gen = createCheckedGeneratorFor(readSpeciesData())(lineage);
    const random = seededRandom(7);
    return Array.from({ length: size }, (_, i) =>
        gen.generate({ style: i % 2 ? "feminine" : "masculine", random, ...options })
    );
};
const partOf = (result, key) => result.parts.find((p) => p.key === key);
// the + / - after the clan, and the one before it
const AFTER = "optional";
const BEFORE = "optional_before_family";
const BEFORE_FORMS = ["than", "qualifier"];
const PARENT_SURNAME = "parent_surname";
// the shield rules with a clan on every name
const CLAN_RULES = { ...DWARF_LINEAGE_RULES[SHIELD], parentSurname: undefined };
const phraseForms = (result) => result.parts.filter((p) => p.phrase).map((p) => p.phrase);
const textsOf = (lineage, type) =>
    new Set(
        readLineageData(lineage)
            .names.filter((n) => n.type === type)
            .map((n) => n.text)
    );
// names every source ties to this lineage (a name some source prints untagged is "any dwarf" too)
const tiedTo = (lineage, type) =>
    new Set(
        readLineageData(lineage)
            .names.filter((n) => n.type === type && !n.generic && n.lineages.includes(lineage))
            .map((n) => n.text)
    );

it("rolls around a wild dwarf's locked component with Wild Magic off, as it has no name table to turn to", () => {
    const gen = generatorFor(WILD);
    const [built] = rollBuilt(gen, (r) => r.shape).built;
    for (const key of ["g0", "g1"]) {
        const locks = getLocks(built, new Set([key]));
        const rolled = gen.generate({ style: "masculine", locks, random: seededRandom(3) });
        expect(partOf(rolled, key).text).toBe(partOf(built, key).text);
    }
});

// What the sources say of each lineage: flattening a real difference and
// inventing one are both failures.
describe("each lineage against what its sources say", () => {
    it.each([SHIELD, GOLD, DUERGAR])(
        "%s: first names and clans only from its own and its readable records",
        (lineage) => {
            const given = textsOf(lineage, "given");
            const clans = textsOf(lineage, "family");
            for (const result of sampleOf(lineage)) {
                const first = partOf(result, "given");
                if (first) expect(given.has(first.text), result.name).toBe(true);
                const clan = partOf(result, "clan");
                if (clan) expect(clans.has(clan.text), result.name).toBe(true);
                else expect(given.has(partOf(result, PARENT_SURNAME).text), result.name).toBe(true);
            }
        }
    );

    // A leak drawn evenly would be 10 of 804 shield clans (37 of 804 gold): 400 rolls miss it under 1% of the time.
    it("never gives gold dwarves a clan tied only to shield dwarves, nor shield dwarves one tied only to gold", () => {
        const shield = tiedTo(SHIELD, "family");
        const gold = tiedTo(GOLD, "family");
        const shieldOnly = new Set([...shield].filter((c) => !gold.has(c)));
        const goldOnly = new Set([...gold].filter((c) => !shield.has(c)));
        expect(shieldOnly.size && goldOnly.size).toBeTruthy();
        expect(sampleOf(GOLD).filter((r) => shieldOnly.has(partOf(r, "clan").text))).toEqual([]);
        expect(sampleOf(SHIELD).filter((r) => goldOnly.has(partOf(r, "clan")?.text))).toEqual([]);
    });

    it("never gives a wild dwarf a clan, and takes only its own published names", () => {
        const own = textsOf(WILD, "given");
        expect(own.size).toBeGreaterThan(40);
        for (const result of sampleOf(WILD)) {
            expect(
                result.parts.some((p) => p.section === SECTION.FAMILY),
                result.name
            ).toBe(false);
            const first = partOf(result, "given");
            expect(own.has(first.text), result.name).toBe(true);
        }
    });

    it("builds new wild names only from pieces of wild names, never from a table", () => {
        const own = textsOf(WILD, "given");
        const built = sampleOf(WILD, { expanded: true }).filter((r) => r.shape);
        expect(built.length).toBeGreaterThan(50);
        for (const result of built) {
            for (const part of result.parts.filter((p) => p.kind === KIND.PREFIX || p.kind === KIND.SUFFIX)) {
                expect(part.method, result.name).toBe("split");
                expect(
                    part.from.every((name) => own.has(name)),
                    result.name
                ).toBe(true);
            }
        }
    });

    it("gives duergar only the Than phrase, and the others never Than", () => {
        const duergar = sampleOf(DUERGAR).flatMap(phraseForms);
        expect(duergar.length).toBeGreaterThan(10);
        expect(new Set(duergar)).toEqual(new Set(["than"]));
        for (const lineage of [SHIELD, GOLD, WILD])
            expect(sampleOf(lineage).flatMap(phraseForms)).not.toContain("than");
    });

    it("gives the dwarvish words of a phrase the meaning and book that print them, and the English ones none", () => {
        const wordsOf = (lineage) => sampleOf(lineage).flatMap((r) => r.parts.filter((p) => p.role === "phrase word"));
        const glossOf = (words, text) => {
            const { meaning, sources } = words.find((w) => w.text === text);
            return [meaning, sources?.map((s) => s.title)];
        };
        expect(glossOf(wordsOf(DUERGAR), "Than")).toEqual(["child of", ["Dragon #281"]]);
        const shield = wordsOf(SHIELD);
        expect(glossOf(shield, "daul of")).toEqual(["daughter of", ["Dwarves Deep (2e)"]]);
        expect(glossOf(shield, "son of")).toEqual([undefined, undefined]);
    });

    it("gives wild dwarves no name phrase, and no phrase control", () => {
        expect(sampleOf(WILD).flatMap(phraseForms)).toEqual([]);
        const wild = generatorFor(WILD).generate({ style: "feminine", random: seededRandom(1) });
        expect(generatorFor(WILD).getStructureControls(wild, new Set(), { random: seededRandom(1) })).toEqual([]);
    });

    it("lists each lineage's phrases as forms the books word, each with a weight", () => {
        const sourced = ["than", "qualifier", "parentage", "blood", "place"];
        for (const { lineage, phrases } of Object.values(DWARF_LINEAGE_RULES)) {
            for (const phrase of phrases) {
                expect(sourced, lineage).toContain(phrase.form);
                expect(phrase.weight, lineage).toBeGreaterThan(0);
            }
        }
    });

    it("lets only gold dwarves carry two phrases", () => {
        const most = (lineage) =>
            Math.max(...sampleOf(lineage, { random: seededRandom(3) }).map((r) => phraseForms(r).length));
        expect(most(GOLD)).toBe(2);
        for (const lineage of [SHIELD, WILD, DUERGAR]) expect(most(lineage)).toBeLessThanOrEqual(1);
    });

    it("builds duergar names from Dragon #281's table and the others from Races of Stone", () => {
        const tableOf = (lineage) =>
            sampleOf(lineage, { expanded: true })
                .flatMap((r) => r.parts)
                .filter((p) => (p.kind === KIND.PREFIX || p.kind === KIND.SUFFIX) && !p.method)
                .map((p) => p.sources[0].title);
        expect(new Set(tableOf(DUERGAR))).toEqual(new Set(["Dragon #281"]));
        expect(new Set(tableOf(SHIELD))).toEqual(new Set(["Races of Stone (3.5e)"]));
    });
});

describe("what a published name says about itself", () => {
    const meaning = { meaning: "Dragon Slayer", meaningSource: "Test book" };
    const otherMeanings = [{ meaning: "Riot of Slayers", meaningSource: "Test book" }];
    const names = [
        publishedName("Valand", "given", { form: "dwarvish", sex: "male", ...meaning, otherMeanings }),
        publishedName("Silvervein", "family", { form: "dwarvish", note: "Named for silver." })
    ];
    const result = dwarfGenerator({ names }, CLAN_RULES).generate({
        style: "masculine",
        random: seededRandom(1)
    });

    it("carries a first name's meanings and their sources", () => {
        expect(partOf(result, "given")).toMatchObject({ ...meaning, otherMeanings });
    });

    it("carries a clan's note", () => {
        expect(partOf(result, "clan").note).toBe("Named for silver.");
    });

    it("says in the meanings note that only a few published names have a meaning, as the data has it", () => {
        const data = readSpeciesData().dwarf.names;
        const share = data.filter((n) => n.meaning).length / data.length;
        expect(share).toBeGreaterThan(0);
        expect(share).toBeLessThan(0.01);
        expect(getLineage(SHIELD).species.meaningsNote).toMatch(/only a few dwarf first names and clan names/);
    });
});

describe("sex", () => {
    it("draws published names recorded with the sex asked for", () => {
        const firstNames = readLineageData(SHIELD).names.filter((n) => n.type === "given"); // some are surnames too
        const byText = new Map(firstNames.map((n) => [n.text, n]));
        const gen = generatorFor(SHIELD);
        for (const [style, sex] of [
            ["feminine", "female"],
            ["masculine", "male"]
        ]) {
            for (let i = 0; i < 100; i++) {
                const first = partOf(gen.generate({ style, random: seededRandom(i) }), "given");
                if (first) expect([sex, "unisex"]).toContain(byText.get(first.text).sex);
            }
        }
    });

    it("ends built names with a suffix of the sex asked for (Races of Stone Tables 1-2, 1-3)", () => {
        const table = readLineageData(SHIELD).tables[0];
        const forms = (sex) => new Set(table.suffixes.filter((s) => s[sex]).flatMap((s) => [s[sex]].flat()));
        for (const result of sampleOf(SHIELD, { expanded: true }).filter((r) => r.shape)) {
            const suffix = partOf(result, "g1");
            if (suffix.method !== "split") expect(forms(result.sex).has(suffix.text), result.name).toBe(true);
        }
    });

    it("keeps a long first name whose every part is locked, though a roll seldom keeps a long word", () => {
        const long = sampleOf(WILD, { expanded: true }).find((r) => r.shape && r.name.length >= 10);
        const locks = getLocks(long, new Set(long.parts.map((p) => p.key)));
        const neverKeepsLong = fixedRandom(0.999);
        expect(generatorFor(WILD).generate({ style: long.sex, locks, random: neverKeepsLong }).name).toBe(long.name);
    });

    // the range of published dwarf first names (lineages.test.js holds it to the data)
    it("keeps built names within the published lengths, with no apostrophe", () => {
        for (const lineage of [SHIELD, GOLD, WILD, DUERGAR]) {
            const { minLetters, maxLetters } = DWARF_LINEAGE_RULES[lineage].spelling;
            for (const result of sampleOf(lineage, { expanded: true }).filter((r) => r.shape)) {
                const first = result.name.split(/[ ,]/)[0];
                expect(first.length, result.name).toBeGreaterThanOrEqual(minLetters);
                expect(first.length, result.name).toBeLessThanOrEqual(maxLetters);
                expect(first, result.name).not.toContain("'");
            }
        }
    });

    it.each([SHIELD, GOLD, WILD])("refuses a unisex name for %s: every such name is female or male", (lineage) => {
        expect(() => generatorFor(lineage).generate({ style: "unisex", random: seededRandom(1) })).toThrow(
            /Choose female or male/
        );
    });

    it("says daul of for a female and son of for a male", () => {
        const gen = generatorFor(SHIELD);
        for (const [style, wording] of [
            ["feminine", ", daul of "],
            ["masculine", ", son of "]
        ]) {
            const plain = gen.generate({ style, random: () => 0.99 });
            const added = Array.from({ length: 40 }, (_, i) =>
                gen.generateStructureChange(plain, AFTER, { random: seededRandom(i) })
            );
            const parentage = added.filter((r) => phraseForms(r).includes("parentage"));
            expect(parentage.length).toBeGreaterThan(0);
            for (const result of parentage) expect(result.name).toContain(wording);
        }
    });
});

describe('"of" a place', () => {
    const placeRules = (phrases, phraseCount = 1) => ({ ...CLAN_RULES, phrases, phraseCount });
    const withPlace = (rules) =>
        dwarfGenerator(
            {
                names: [
                    publishedName("Dorn", "given", { sex: "male", form: "dwarvish" }),
                    publishedName("Ahrdagh", "given", { sex: "male", form: "dwarvish" }),
                    publishedName("Bladebite", "family", { form: "common" })
                ],
                words: [word("the Deep Realm", "place")],
                sources: []
            },
            rules
        );
    const withPhrase = (gen, random) =>
        gen.generateStructureChange(gen.generate({ style: "masculine", random: () => 0.99 }), AFTER, { random });

    it('names a reviewed place after the clan, in the sourced wording ", of"', () => {
        const result = withPhrase(withPlace(placeRules([{ form: "place", weight: 1 }])), seededRandom(1));
        expect(result.name).toMatch(/^(Dorn|Ahrdagh) Bladebite, of the Deep Realm$/);
        expect(partOf(result, "place")).toMatchObject({ text: "the Deep Realm", phrase: "place", form: "common" });
    });

    it("carries what a place is, and the book that says so, and nothing for a place without a description", () => {
        const described = {
            ...word("Iltkazar", "place"),
            description: "Last standing kingdom of Shanatar",
            descriptionSource: "Underdark (3.5e)"
        };
        const gen = dwarfGenerator(
            {
                names: [publishedName("Dorn", "given", { sex: "male", form: "dwarvish" })],
                words: [described, word("the Deep Realm", "place")],
                sources: []
            },
            placeRules([{ form: "place", weight: 1 }])
        );
        const result = withPhrase(gen, seededRandom(1));
        const [iltkazar, deepRealm] = ["Iltkazar", "the Deep Realm"].map((text) =>
            [partOf(result, "place"), ...gen.optionsFor(result, "place")].find((option) => option.text === text)
        );
        expect(iltkazar).toMatchObject({
            description: described.description,
            descriptionSource: described.descriptionSource
        });
        expect(deepRealm).not.toHaveProperty("description");
    });

    it("puts the place last, after a parent's name (FR11 p2's order)", () => {
        const gen = withPlace(
            placeRules(
                [
                    { form: "place", weight: 1 },
                    { form: "parentage", weight: 1 }
                ],
                2
            )
        );
        // a roll may draw two phrases; the + adds one
        const both = Array.from({ length: 600 }, (_, i) =>
            gen.generate({ style: "masculine", random: seededRandom(i) })
        ).filter((r) => phraseForms(r).length === 2);
        expect(both.length).toBeGreaterThan(0);
        for (const result of both) {
            expect(result.name).toMatch(/^(Dorn|Ahrdagh) Bladebite, son of (Dorn|Ahrdagh), of the Deep Realm$/);
        }
    });

    it("offers no place phrase when the data has no places", () => {
        const gen = dwarfGenerator(
            { names: [publishedName("Dorn", "given", { sex: "male", form: "dwarvish" })], words: [], sources: [] },
            placeRules([{ form: "place", weight: 1 }])
        );
        expect(
            gen.generateStructureChange(gen.generate({ style: "masculine", random: seededRandom(1) }), AFTER, {
                random: seededRandom(1)
            })
        ).toBeNull();
    });

    it("gives shield and gold dwarves places only from the reviewed list, and duergar and wild dwarves none", () => {
        const places = new Set(
            readLineageData(SHIELD)
                .words.filter((w) => w.use === "place")
                .map((w) => w.text)
        );
        expect(places.size).toBeGreaterThan(0);
        for (const lineage of [SHIELD, GOLD]) {
            const named = sampleOf(lineage, { random: seededRandom(11) })
                .map((r) => partOf(r, "place"))
                .filter(Boolean);
            expect(named.length, lineage).toBeGreaterThan(0);
            for (const part of named) expect(places.has(part.text), part.text).toBe(true);
        }
        for (const lineage of [DUERGAR, WILD]) expect(sampleOf(lineage).flatMap(phraseForms)).not.toContain("place");
    });
});

describe("the built-name share", () => {
    // a male published name "Testa", and a table that builds only "Dorak"
    const generatorWith = (otherTables = []) =>
        dwarfGenerator(
            {
                names: [publishedName("Testa", "given", { sex: "male", form: "dwarvish" })],
                tables: [
                    ...otherTables,
                    nameTable("given", { prefixes: [{ text: "dor" }], suffixes: [{ male: "ak" }] })
                ],
                sources: []
            },
            { ...DWARF_LINEAGE_RULES[SHIELD], lineage: "test", hasFamily: false, phrases: [], phraseCount: 0 }
        );
    const gen = generatorWith();

    it("builds a first name on a draw under one half, and keeps a published one at one half", () => {
        expect(gen.generate({ style: "masculine", expanded: true, random: () => 0.4999 }).name).toBe("Dorak");
        expect(gen.generate({ style: "masculine", expanded: true, random: () => 0.5 }).name).toBe("Testa");
    });

    it("builds from the printed table as often without Wild Magic", () => {
        expect(gen.generate({ style: "masculine", random: () => 0.4999 }).name).toBe("Dorak");
        expect(gen.generate({ style: "masculine", random: () => 0.5 }).name).toBe("Testa");
    });

    it("rolls a refused build again, as elf names are, instead of giving a published name in its place", () => {
        const { split, names } = cutWithTooLongOpenings();
        const wild = dwarfGenerator(
            { names, split: { given: split } },
            { ...DWARF_LINEAGE_RULES[WILD], lineage: "test" }
        );
        const { built, share } = rollBuilt(wild, (r) => r.parts[0].method === "split", 2000);
        expect(built.every((r) => r.name.length === 5)).toBe(true);
        // half of rolls choose to build and half of builds are refused: a third of names built when a refused roll is
        // rolled again, a quarter if a published name took its place
        expect(share).toBeGreaterThan(0.3);
        expect(share).toBeLessThan(0.37);
    });

    it("builds from the given-name table even when another table is listed first", () => {
        const house = nameTable("house", { prefixes: [{ text: "zor" }], suffixes: [{ male: "ith" }] });
        const random = () => 0.4999;
        expect(generatorWith([house]).generate({ style: "masculine", expanded: true, random }).name).toBe("Dorak");
    });
});

describe("duergar names that serve both sexes (Dragon #281: no difference between male and female names)", () => {
    const realmsBook = source("Underdark (3e)");
    const dragon = source("Dragon #281");
    const names = [
        publishedName("Brilmara", "given", { sex: "female", form: "dwarvish", sources: [realmsBook] }),
        publishedName("Hargun", "given", { sex: "male", form: "dwarvish", sources: [realmsBook] }),
        publishedName("Droon", "given", { form: "dwarvish", sources: [realmsBook] }),
        publishedName("Udubyr", "given", { sex: "male", form: "dwarvish", sources: [dragon] }),
        publishedName("Horgar", "given", { sex: "male", form: "dwarvish", sources: [realmsBook, dragon] })
    ];
    const offered = (gen, style) => {
        const result = gen.generate({ style, random: seededRandom(1) });
        return gen
            .optionsFor(result, "given")
            .map((o) => o.text)
            .sort();
    };
    const gen = dwarfGenerator({ names }, DWARF_LINEAGE_RULES[DUERGAR]);

    it("offers a name with no recorded sex, and one only Dragon #281 gives, to female and male alike", () => {
        for (const style of ["feminine", "masculine"]) {
            expect(offered(gen, style)).toEqual(expect.arrayContaining(["Droon", "Udubyr"]));
        }
    });

    it("keeps a name another book records with a sex to that sex", () => {
        expect(offered(gen, "feminine")).toEqual(["Brilmara", "Droon", "Udubyr"]);
        expect(offered(gen, "masculine")).toEqual(["Droon", "Hargun", "Horgar", "Udubyr"]);
    });

    it("offers a unisex name only those that serve both sexes, never one a book records with a sex", () => {
        expect(offered(gen, "unisex")).toEqual(["Droon", "Udubyr"]);
    });

    it("rolls unisex names that a female and a male name could also have, built ones included", () => {
        const duergar = generatorFor(DUERGAR);
        const textsFor = (style) => {
            const result = duergar.generate({ style, random: seededRandom(1) });
            return new Set(duergar.optionsFor(result, "given").map((o) => o.text));
        };
        const [female, male] = [textsFor("feminine"), textsFor("masculine")];
        const results = sampleOf(DUERGAR, { style: "unisex", expanded: true });
        expect(results.some((r) => r.shape)).toBe(true);
        for (const result of results) {
            expect(result.sex).toBe("unisex");
            const given = partOf(result, "given");
            if (given) expect(female.has(given.text) && male.has(given.text), given.text).toBe(true);
        }
    });

    it("shows Kernbuk with its published meaning, for either sex", () => {
        const duergar = generatorFor(DUERGAR);
        for (const style of ["feminine", "masculine"]) {
            const result = duergar.generate({ style, random: () => 0.9 }); // a published first name
            const kernbuk = duergar.optionsFor(result, "given").find((o) => o.text === "Kernbuk");
            expect(kernbuk).toMatchObject({ meaning: "Goblin Slayer", meaningSource: "Dragon #281" });
        }
    });

    it("lends the endings of those names to built names of either sex", () => {
        const cut = cutFrom({
            openings: [{ text: "do", from: ["Dorn"] }],
            endings: [{ text: "rak", from: ["Morak"] }]
        });
        const built = dwarfGenerator({ names: cut.names, split: { given: cut.split } }, DWARF_LINEAGE_RULES[DUERGAR]);
        for (const style of ["feminine", "masculine"]) {
            const results = Array.from({ length: 40 }, (_, i) =>
                built.generate({ style, expanded: true, random: seededRandom(i) })
            );
            expect(
                results.some((r) => partOf(r, "g1")?.text === "rak"),
                style
            ).toBe(true);
        }
    });

    it.each([SHIELD, GOLD, WILD])(
        "leaves a %s name with no recorded sex out, as no source says it fits both",
        (lineage) => {
            const other = dwarfGenerator({ names }, DWARF_LINEAGE_RULES[lineage]);
            expect(offered(other, "feminine")).toEqual(["Brilmara"]);
            expect(offered(other, "masculine")).toEqual(["Hargun", "Horgar", "Udubyr"]);
        }
    );
});

describe("names recorded as both sexes", () => {
    it("serves a name published as unisex to female and male names alike", () => {
        const gen = dwarfGenerator(
            { names: [publishedName("Kai", "given", { sex: "unisex", form: "dwarvish" })], sources: [] },
            { ...DWARF_LINEAGE_RULES[WILD], lineage: "test" }
        );
        expect(gen.generate({ style: "feminine", random: seededRandom(1) }).name).toBe("Kai");
        expect(gen.generate({ style: "masculine", random: seededRandom(2) }).name).toBe("Kai");
    });
});

describe("the phrase share and control", () => {
    it("puts a phrase on about one roll in ten", () => {
        const share = sampleOf(SHIELD).filter((r) => phraseForms(r).length).length / SAMPLE;
        expect(share).toBeGreaterThan(0.05);
        expect(share).toBeLessThan(0.16);
    });

    it("adds a phrase after the clan on request and takes it away again", () => {
        const gen = generatorFor(SHIELD);
        const plain = gen.generate({ style: "masculine", random: () => 0.99 });
        const added = gen.generateStructureChange(plain, AFTER, { random: seededRandom(5) });
        expect(phraseForms(added)).toHaveLength(1);
        expect(["parentage", "blood", "place"]).toContain(phraseForms(added)[0]);
        expect(gen.getStructureControls(added, new Set(), { random: seededRandom(1) })).toEqual([
            expect.objectContaining({ control: AFTER, on: true })
        ]);
        const removed = gen.generateStructureChange(added, AFTER, { random: seededRandom(1) });
        expect(phraseForms(removed)).toEqual([]);
        expect(removed.name).toBe(plain.name);
    });

    it("adds an epithet before the clan with the + in front of it", () => {
        const gen = generatorFor(SHIELD);
        const plain = gen.generate({ style: "masculine", random: () => 0.99 });
        const added = gen.generateStructureChange(plain, BEFORE, { random: seededRandom(5) });
        expect(phraseForms(added)).toEqual(["qualifier"]);
        const [given, clan] = [partOf(plain, "given").text, partOf(plain, "clan").text];
        expect(added.name).toBe(`${given} ${partOf(added, "qualifier").text} ${clan}`);
        expect(gen.generateStructureChange(added, BEFORE, { random: seededRandom(1) }).name).toBe(plain.name);
    });

    it("offers both + buttons on a plain shield dwarf name, and only one side once a phrase is on", () => {
        const gen = generatorFor(SHIELD);
        const plain = gen.generate({ style: "masculine", random: () => 0.99 });
        expect(
            gen.getStructureControls(plain, new Set(), { random: seededRandom(1) }).map((c) => [c.control, c.on])
        ).toEqual([
            [BEFORE, false],
            [AFTER, false]
        ]);
        const epithet = gen.generateStructureChange(plain, BEFORE, { random: seededRandom(1) });
        expect(
            gen.getStructureControls(epithet, new Set(), { random: seededRandom(1) }).map((c) => [c.control, c.on])
        ).toEqual([[BEFORE, true]]);
    });

    it("lets a gold dwarf carry a phrase on each side", () => {
        const gen = generatorFor(GOLD);
        const plain = gen.generate({ style: "feminine", random: () => 0.99 });
        const before = gen.generateStructureChange(plain, BEFORE, { random: seededRandom(1) });
        const both = gen.generateStructureChange(before, AFTER, { random: seededRandom(2) });
        expect(phraseForms(both)).toHaveLength(2);
        expect(
            gen.getStructureControls(both, new Set(), { random: seededRandom(1) }).map((c) => [c.control, c.on])
        ).toEqual([
            [BEFORE, true],
            [AFTER, true]
        ]);
    });

    it("gives duergar only the + before the clan, adding Than and a father's name", () => {
        const gen = generatorFor(DUERGAR);
        const plain = gen.generate({ style: "masculine", random: () => 0.99 });
        expect(gen.getStructureControls(plain, new Set(), { random: seededRandom(1) }).map((c) => c.control)).toEqual([
            BEFORE
        ]);
        expect(gen.generateStructureChange(plain, BEFORE, { random: seededRandom(1) }).name).toMatch(/ Than \S+ /);
    });

    it("keeps a locked phrase: the control will not take it away", () => {
        const gen = generatorFor(DUERGAR);
        const plain = gen.generate({ style: "masculine", random: () => 0.99 });
        const added = gen.generateStructureChange(plain, BEFORE, { random: seededRandom(5) });
        expect(
            gen.generateStructureChange(added, BEFORE, { locked: new Set(["parent"]), random: seededRandom(1) })
        ).toBeNull();
    });
});

// Sourced forms and their places (FR11 p2). A phrase's picker offers, as tabs, the other forms its lineage allows on the
// same side of the clan, so a switch never moves the phrase across it.
describe("phrase tabs: a phrase switches to another form on its side of the clan", () => {
    const withPhrase = (lineage, form, style = "masculine") => {
        const gen = generatorFor(lineage);
        for (let seed = 1; seed < 400; seed++) {
            const plain = gen.generate({ style, random: seededRandom(seed) });
            if (!partOf(plain, "clan") || !partOf(plain, "given")) continue;
            const control = BEFORE_FORMS.includes(form) ? BEFORE : AFTER;
            const added = gen.generateStructureChange(plain, control, { random: seededRandom(seed + 1000) });
            if (added && phraseForms(added).join() === form) return added;
        }
        throw new Error(`no ${form} phrase found`);
    };
    const AFTER_CLAN = ["parentage", "blood", "place"];

    it("offers a shield dwarf's place the parentage and ancestry forms, labeled, in their order", () => {
        const gen = generatorFor(SHIELD);
        const result = withPhrase(SHIELD, "place");
        const tabs = gen.getPartTabs(result, "place");
        expect(tabs.map(({ kind, label, isCurrent }) => [kind, label, Boolean(isCurrent)])).toEqual([
            ["parentage", "Parent", false],
            ["blood", "Ancestor", false],
            ["place", "Place", true]
        ]);
        expect(tabs[2].options).toEqual(gen.optionsFor(result, "place"));
        for (const tab of tabs.slice(0, 2)) {
            expect(tab.options.length).toBeGreaterThan(0);
            expect(new Set(tab.options.map((o) => o.phrase))).toEqual(new Set([tab.kind]));
        }
    });

    it("gives a qualifier, which comes before the clan, no tabs", () => {
        expect(generatorFor(SHIELD).getPartTabs(withPhrase(SHIELD, "qualifier"), "qualifier")).toEqual([]);
    });

    it("switches the phrase to the chosen form after the clan, keeping the first name and clan", () => {
        const gen = generatorFor(SHIELD);
        const result = withPhrase(SHIELD, "parentage");
        const place = gen.getPartTabs(result, "parent").find((t) => t.kind === "place").options[0];
        const changed = gen.generateKindChange(result, "parent", place, { random: seededRandom(1) });
        expect(phraseForms(changed)).toEqual(["place"]);
        const clan = partOf(result, "clan").text;
        expect(changed.name).toBe(`${partOf(result, "given").text} ${clan}, of ${place.text}`);
    });

    it("words a parent's name as the bearer's child after a switch", () => {
        const gen = generatorFor(SHIELD);
        const result = withPhrase(SHIELD, "place", "feminine");
        const parent = gen.getPartTabs(result, "place").find((t) => t.kind === "parentage").options[0];
        expect(gen.generateKindChange(result, "place", parent, { random: seededRandom(1) }).name).toContain(
            `, daul of ${parent.text}`
        );
    });

    it("accepts every option a tab lists", () => {
        const gen = generatorFor(GOLD);
        const result = withPhrase(GOLD, "parentage");
        for (const tab of gen.getPartTabs(result, "parent").filter((t) => !t.isCurrent)) {
            for (const option of tab.options.slice(0, 20))
                expect(
                    gen.generateKindChange(result, "parent", option, { random: seededRandom(1) }),
                    option.text
                ).not.toBeNull();
        }
    });

    it("offers no form another phrase of the name already has", () => {
        const gen = generatorFor(GOLD);
        const twoAfter = Array.from({ length: 2000 }, (_, seed) =>
            gen.generate({ style: "masculine", random: seededRandom(seed) })
        ).find((r) => phraseForms(r).length === 2 && phraseForms(r).every((f) => AFTER_CLAN.includes(f)));
        const [first, second] = twoAfter.parts.filter((p) => p.phrase);
        const kinds = gen.getPartTabs(twoAfter, first.key).map((t) => t.kind);
        expect(kinds).toContain(first.phrase);
        expect(kinds).not.toContain(second.phrase);
        expect(kinds.length).toBeGreaterThan(1);
    });

    it("offers nothing in the other tabs while the phrase is locked", () => {
        const gen = generatorFor(SHIELD);
        const result = withPhrase(SHIELD, "place");
        const tabs = gen.getPartTabs(result, "place", new Set(["place"]));
        expect(tabs.filter((t) => !t.isCurrent).every((t) => t.options.length === 0)).toBe(true);
    });

    it("gives no tabs for a form with no alternative, nor for a clan", () => {
        const gen = generatorFor(DUERGAR);
        const result = withPhrase(DUERGAR, "than");
        expect(gen.getPartTabs(result, "parent")).toEqual([]);
        expect(gen.getPartTabs(result, "clan")).toEqual([]);
    });

    it("gives no tabs for a clan that has no other kind, nor for a part the name does not hold", () => {
        const gen = generatorFor(GOLD);
        const result = withPhrase(GOLD, "place");
        expect(gen.getPartTabs(result, "clan")).toEqual([]);
        expect(gen.getPartTabs(result, "nothing", new Set(), { expanded: true })).toEqual([]);
    });
});

// Boltsmelter's Book p15: an Earthfast dwarf bears a parent's name after "mac", where others bear a clan's
describe("a shield dwarf's Earthfast surname", () => {
    const gen = generatorFor(SHIELD);
    const roll = (options = {}, seed = 1) =>
        gen.generate({ style: "feminine", random: seededRandom(seed), ...options });
    const withClan = () => rollUntil((r) => partOf(r, "clan") && partOf(r, "given") && !phraseForms(r).length);
    const rollUntil = (fits, options) => {
        for (let seed = 1; seed < 3000; seed++) {
            const result = roll(options, seed);
            if (fits(result)) return result;
        }
        throw new Error("no such name rolled");
    };
    const earthfast = (options) => rollUntil((r) => partOf(r, PARENT_SURNAME), options);
    const tabOf = (result, key, kind, locked) => gen.getPartTabs(result, key, locked).find((t) => t.kind === kind);

    it("is mac and a parent's first name in the clan's place, with the book's meaning of mac", () => {
        const result = earthfast();
        const parent = partOf(result, PARENT_SURNAME);
        expect(result.name).toContain(`${partOf(result, "given").text} `);
        expect(result.name).toContain(` mac ${parent.text}`);
        expect(partOf(result, "clan")).toBeUndefined();
        expect(parent.section).toBe(SECTION.FAMILY);
        expect(parent.role).toBe("parent's name");
        const mac = result.parts.find((p) => p.text === "mac");
        expect(mac.sources.map((s) => s.title)).toEqual(["Boltsmelter's Book (5e)"]);
    });

    it.each([
        ["feminine", "daughter of"],
        ["masculine", "son of"]
    ])("says what mac means for a %s name", (style, meaning) => {
        const mac = earthfast({ style }).parts.find((p) => p.text === "mac");
        expect(mac.meaning).toBe(meaning);
    });

    it("comes up on a few rolls in a hundred, for shield dwarves only", () => {
        const shareOf = (lineage, rolls) => {
            const lineageGen = generatorFor(lineage);
            const names = Array.from({ length: rolls }, (_, seed) =>
                lineageGen.generate({ style: "masculine", random: seededRandom(seed) })
            );
            return names.filter((r) => partOf(r, PARENT_SURNAME)).length / rolls;
        };
        const shieldShare = shareOf(SHIELD, 1500);
        expect(shieldShare).toBeGreaterThan(0.015);
        expect(shieldShare).toBeLessThan(0.05);
        for (const lineage of [GOLD, WILD, DUERGAR]) expect(shareOf(lineage, 300), lineage).toBe(0);
    });

    it("names a mother or a father, the printed ones included, and never a clan", () => {
        const parents = tabOf(withClan(), "clan", PARENT_SURNAME).options.map((o) => o.text);
        for (const printed of ["Hilda", "Rogni", "Grunna", "Hastor", "Cei", "Immath", "Faern"])
            expect(parents).toContain(printed);
        const clans = tabOf(withClan(), "clan", "clan").options.map((o) => o.text);
        for (const parent of ["Rogni", "Grunna", "Hastor"]) expect(clans).not.toContain(parent);
        expect(clans.filter((c) => c.startsWith("mac "))).toEqual([]);
    });

    it("is a tab beside Clan, and a choice there takes the clan's place and gives it back", () => {
        const plain = withClan();
        const tabs = gen.getPartTabs(plain, "clan");
        expect(tabs.map((t) => [t.label, Boolean(t.isCurrent)])).toEqual([
            ["Clan", true],
            ["Earthfast", false]
        ]);
        const hilda = tabs[1].options.find((o) => o.text === "Hilda");
        const changed = gen.generateKindChange(plain, "clan", hilda, { random: seededRandom(1) });
        const first = partOf(plain, "given").text;
        expect(changed.name).toContain(`${first} mac Hilda`);
        const back = gen.generateKindChange(changed, PARENT_SURNAME, partOf(plain, "clan"), {});
        expect(back.name).toBe(plain.name);
    });

    it("never joins a parent phrase: a name has one parent", () => {
        const surname = partOf(earthfast(), PARENT_SURNAME);
        const withParent = rollUntil((r) => partOf(r, "clan") && partOf(r, "parent"));
        const locks = { [PARENT_SURNAME]: surname, parent: partOf(withParent, "parent") };
        expect(() => gen.generate({ style: "feminine", locks, random: seededRandom(1) })).toThrow(/one parent/);
        expect(gen.generateKindChange(withParent, "clan", surname, {})).toBeNull();
    });

    it("takes the clan's place beside a phrase that names no parent, and the phrase stays", () => {
        const surname = partOf(earthfast(), PARENT_SURNAME);
        const placed = rollUntil((r) => partOf(r, "clan") && partOf(r, "place"));
        const changed = gen.generateKindChange(placed, "clan", surname, {});
        expect(changed.name).toContain(` mac ${surname.text}`);
        expect(partOf(changed, "place")).toEqual(partOf(placed, "place"));
    });

    it("is no bar to a new first name on a name with a parent phrase", () => {
        const withParent = rollUntil((r) => partOf(r, "given") && partOf(r, "parent"));
        const other = { ...partOf(withParent, "given"), text: "Hilda" };
        const changed = gen.generateKindChange(withParent, "given", other, {});
        expect(partOf(changed, "given").text).toBe("Hilda");
        expect(partOf(changed, "parent")).toEqual(partOf(withParent, "parent"));
    });

    it("is taken on a draw under 3 in 100, and not at it", () => {
        const names = [
            publishedName("Droon", "given", { sex: "male", form: "dwarvish" }),
            publishedName("Anvilbreaker", "family", { form: "common" })
        ];
        // the draws: the first name, whether to take a parent's surname, then a high one that takes no phrase
        const nameAt = (share) =>
            dwarfGenerator({ names }, DWARF_LINEAGE_RULES[SHIELD]).generate({
                style: "masculine",
                random: fixedRandom(0, share, 0.99)
            }).name;
        expect(nameAt(0.0299)).toBe("Droon mac Droon");
        expect(nameAt(0.03)).toBe("Droon Anvilbreaker");
    });

    it("lists parents in its own picker, and a choice there keeps mac", () => {
        const result = earthfast();
        const rogni = gen.optionsFor(result, PARENT_SURNAME).find((o) => o.text === "Rogni");
        expect(gen.generatePartChange(result, PARENT_SURNAME, rogni).name).toContain(" mac Rogni");
    });

    it("never stands in one name with son of or daul of, which would name a second parent", () => {
        const both = Array.from({ length: 6000 }, (_, seed) => roll({}, seed)).filter(
            (r) => partOf(r, PARENT_SURNAME) && phraseForms(r).includes("parentage")
        );
        expect(both).toEqual([]);
        const plain = rollUntil((r) => partOf(r, PARENT_SURNAME) && !phraseForms(r).length);
        for (let seed = 1; seed < 200; seed++) {
            const added = gen.generateStructureChange(plain, AFTER, { random: seededRandom(seed) });
            expect(phraseForms(added)).not.toContain("parentage");
        }
        const placed = rollUntil((r) => partOf(r, PARENT_SURNAME) && phraseForms(r).includes("place"));
        expect(gen.getPartTabs(placed, "place").map((t) => t.kind)).toEqual(["blood", "place"]);
        const daughter = rollUntil((r) => partOf(r, "clan") && phraseForms(r).includes("parentage"));
        expect(tabOf(daughter, "clan", PARENT_SURNAME)).toBeUndefined();
    });

    it("keeps to a locked clan, a locked parent and a locked daul of", () => {
        const clan = partOf(withClan(), "clan");
        const parent = partOf(earthfast(), PARENT_SURNAME);
        const daul = partOf(
            rollUntil((r) => phraseForms(r).includes("parentage")),
            "parent"
        );
        for (let seed = 1; seed < 300; seed++) {
            expect(partOf(roll({ locks: { clan } }, seed), "clan").text).toBe(clan.text);
            expect(partOf(roll({ locks: { [PARENT_SURNAME]: parent } }, seed), PARENT_SURNAME).text).toBe(parent.text);
            expect(partOf(roll({ locks: { parent: daul } }, seed), PARENT_SURNAME)).toBeUndefined();
        }
    });

    it("offers nothing on the other tab while the surname is locked", () => {
        expect(tabOf(withClan(), "clan", PARENT_SURNAME, new Set(["clan"])).options).toEqual([]);
        expect(tabOf(earthfast(), PARENT_SURNAME, "clan", new Set([PARENT_SURNAME])).options).toEqual([]);
    });

    it("refuses a locked parent's surname for a lineage without them", () => {
        const locks = { [PARENT_SURNAME]: partOf(earthfast(), PARENT_SURNAME) };
        expect(() => generatorFor(GOLD).generate({ style: "feminine", locks })).toThrow(/Unlock it/);
    });
});

describe("the first name's picker tabs with Wild Magic, Published and Constructed", () => {
    const WILD_MAGIC = { expanded: true, random: seededRandom(1) };
    const male = (text) => publishedName(text, "given", { sex: "male", form: "dwarvish" });
    const cut = cutFrom({
        openings: [{ text: "mo", from: ["Morak"] }],
        endings: [{ text: "rak", from: ["Morak"], sex: "male" }]
    });
    const gen = dwarfGenerator(
        {
            names: [male("Testa"), ...cut.names, publishedName("Ironfist", "family", { form: "dwarvish" })],
            // the long prefix builds past the longest published name, so it can build nothing
            tables: [
                nameTable("given", {
                    prefixes: [{ text: "dor" }, { text: "dorbobgrubbobgru" }],
                    suffixes: [{ male: "ak" }]
                })
            ],
            split: { given: cut.split }
        },
        { ...DWARF_LINEAGE_RULES[SHIELD], lineage: "test", phrases: [], phraseCount: 0 }
    );
    // rolled in each test: a roll that throws while the file is collected fails every test in it
    const rollNamed = () => gen.generate({ style: "masculine", random: () => 0.9 });
    const texts = (tab) => tab.options.map((p) => p.text);

    it("offers the published names and every opening, table or split, that can build a name", () => {
        const named = rollNamed();
        expect(partOf(named, "given").method).toBe("published");
        const [published, constructed] = gen.getPartTabs(named, "given", new Set(), WILD_MAGIC);
        expect([published, constructed].map(({ kind, isCurrent }) => ({ kind, isCurrent }))).toEqual([
            { kind: "published", isCurrent: true },
            { kind: "constructed", isCurrent: undefined }
        ]);
        expect(published.options).toEqual(gen.optionsFor(named, "given"));
        expect(texts(constructed)).toEqual(["dor", "mo"]);
    });

    it("builds from the opening chosen, keeps the clan, and a built name switches back to a published one", () => {
        const named = rollNamed();
        const [, constructed] = gen.getPartTabs(named, "given", new Set(), WILD_MAGIC);
        const built = gen.generateKindChange(named, "given", constructed.options[0], WILD_MAGIC);
        expect(partOf(built, "g0")).toEqual(constructed.options[0]);
        expect(partOf(built, "clan")).toEqual(partOf(named, "clan"));
        const [published, own] = gen.getPartTabs(built, "g0", new Set(), WILD_MAGIC);
        expect(own.isCurrent).toBe(true);
        expect(texts(published)).toEqual(texts(gen.getPartTabs(named, "given", new Set(), WILD_MAGIC)[0]));
        const back = gen.generateKindChange(built, "g0", published.options[0], WILD_MAGIC);
        expect(back.parts[0]).toEqual(published.options[0]);
        expect(partOf(back, "g0")).toBeUndefined();
    });

    it("offers nothing on the other tab while switching would drop a locked part", () => {
        const named = rollNamed();
        expect(gen.getPartTabs(named, "given", new Set(["given"]), WILD_MAGIC)[1].options).toEqual([]);
        const [, constructed] = gen.getPartTabs(named, "given", new Set(), WILD_MAGIC);
        const built = gen.generateKindChange(named, "given", constructed.options[0], WILD_MAGIC);
        expect(gen.getPartTabs(built, "g1", new Set(["g1"]), WILD_MAGIC)[0].options).toEqual([]);
    });

    it("offers an opening whose only names are long, and switches to one whatever the random source", () => {
        const longOnly = dwarfGenerator(
            {
                names: [male("Testa"), publishedName("Ironfist", "family", { form: "dwarvish" })],
                // "dorbobgrub" + "ak" is long (10 or more letters), which a roll keeps only at the long-keep chance
                tables: [nameTable("given", { prefixes: [{ text: "dorbobgrub" }], suffixes: [{ male: "ak" }] })]
            },
            { ...DWARF_LINEAGE_RULES[SHIELD], lineage: "test", phrases: [], phraseCount: 0 }
        );
        const named = longOnly.generate({ style: "masculine", random: fixedRandom(0.9, 0) });
        const neverKeepsLong = { expanded: true, random: fixedRandom(0.9999) };
        const [, constructed] = longOnly.getPartTabs(named, "given", new Set(), neverKeepsLong);
        expect(texts(constructed)).toEqual(["dorbobgrub"]);
        expect(longOnly.generateKindChange(named, "given", constructed.options[0], neverKeepsLong).name).toMatch(
            /^Dorbobgrubak /
        );
    });

    it("switches to an opening every draw of which fails, through the one ending that fits", () => {
        const oneFits = dwarfGenerator(
            {
                names: [male("Testa"), publishedName("Ironfist", "family", { form: "dwarvish" })],
                // a draw at 0.9999 always takes the last ending, which builds past the longest published name
                tables: [
                    nameTable("given", {
                        prefixes: [{ text: "dor" }],
                        suffixes: [{ male: "ak" }, { male: "akbobgrubbobgru" }]
                    })
                ]
            },
            { ...DWARF_LINEAGE_RULES[SHIELD], lineage: "test", phrases: [], phraseCount: 0 }
        );
        const named = oneFits.generate({ style: "masculine", random: fixedRandom(0.9, 0) });
        const lastEveryTime = { expanded: true, random: fixedRandom(0.9999) };
        const [, constructed] = oneFits.getPartTabs(named, "given", new Set(), lastEveryTime);
        expect(texts(constructed)).toEqual(["dor"]);
        expect(oneFits.generateKindChange(named, "given", constructed.options[0], lastEveryTime).name).toMatch(
            /^Dorak /
        );
    });

    it("offers only the table's openings without Wild Magic", () => {
        const [, constructed] = gen.getPartTabs(rollNamed(), "given");
        expect(texts(constructed)).toEqual(["dor"]);
    });

    it("offers only the table's openings when the lineage's names give no split components", () => {
        const noSplit = dwarfGenerator(
            {
                names: [male("Testa"), publishedName("Ironfist", "family", { form: "dwarvish" })],
                tables: [
                    nameTable("given", { prefixes: [{ text: "dor" }, { text: "bel" }], suffixes: [{ male: "ak" }] })
                ]
            },
            { ...DWARF_LINEAGE_RULES[SHIELD], lineage: "test", phrases: [], phraseCount: 0 }
        );
        const plain = noSplit.generate({ style: "masculine", random: fixedRandom(0.9, 0) });
        const [, constructed] = noSplit.getPartTabs(plain, "given", new Set(), WILD_MAGIC);
        expect(texts(constructed)).toEqual(["dor", "bel"]);
    });
});

describe("a first-name kind switch on the real data is a part change, not a roll", () => {
    it("lists the same Constructed openings for Rorann Deepaxe on every open, and each one switches", () => {
        const gen = generatorFor(SHIELD);
        const rolled = gen.generate({ style: "masculine", random: () => 0.99 }); // a clan and no phrase
        const pick = (result, key, text) => gen.optionsFor(result, key).find((p) => p.text === text);
        const withClan = gen.generatePartChange(rolled, "clan", pick(rolled, "clan", "Deepaxe"));
        const named = gen.generatePartChange(withClan, "given", pick(withClan, "given", "Rorann"));
        expect(named.name).toBe("Rorann Deepaxe");
        const constructed = (random) =>
            gen.getPartTabs(named, "given", new Set(), { expanded: true, random }).find((t) => !t.isCurrent).options;
        const first = constructed(fixedRandom(0));
        for (const random of [fixedRandom(0.9999), seededRandom(1), seededRandom(2)]) {
            expect(constructed(random).map((p) => p.text)).toEqual(first.map((p) => p.text));
        }
        const random = seededRandom(4);
        const refused = first.filter((o) => !gen.generateKindChange(named, "given", o, { expanded: true, random }));
        expect(refused.map((o) => o.text)).toEqual([]);
    });

    it("takes a split ending about as often as a roll does (the split share), not by how many there are", () => {
        const gen = generatorFor(SHIELD);
        const rolled = gen.generate({ style: "masculine", random: seededRandom(3) });
        const named = gen.generatePartChange(rolled, "given", gen.optionsFor(rolled, "given")[0]);
        const opening = gen.getPartTabs(named, "given", new Set(), { expanded: true, random: seededRandom(1) })[1]
            .options[0];
        const random = seededRandom(5);
        const endings = Array.from(
            { length: 400 },
            () => partOf(gen.generateKindChange(named, "given", opening, { expanded: true, random }), "g1").method
        );
        // most of a shield dwarf's endings are split components, so an even pick would take one nearly every time
        const share = endings.filter((method) => method === "split").length / endings.length;
        expect(share).toBeGreaterThan(0.4);
        expect(share).toBeLessThan(0.6);
    });
});

describe("locks and contradictory inputs", () => {
    it("keeps locked parts through a roll", () => {
        const gen = generatorFor(GOLD);
        const start = gen.generateStructureChange(gen.generate({ style: "feminine", random: seededRandom(4) }), AFTER, {
            random: seededRandom(4)
        });
        const keys = new Set(start.parts.filter((p) => p.kind !== KIND.JOINT).map((p) => p.key));
        const again = gen.generate({ style: "feminine", locks: getLocks(start, keys), random: seededRandom(9) });
        expect(again.name).toBe(start.name);
    });

    it("refuses a locked clan for a lineage with no clans", () => {
        const gold = generatorFor(GOLD).generate({ style: "masculine", random: seededRandom(1) });
        const locks = { clan: partOf(gold, "clan") };
        expect(() => generatorFor(WILD).generate({ style: "masculine", locks, random: seededRandom(1) })).toThrow(
            /no clan/
        );
    });

    it("refuses a locked phrase the lineage does not use", () => {
        const than = {
            key: "parent",
            role: "parent's name",
            text: "Udubyr",
            section: "phrase",
            kind: "whole",
            phrase: "than"
        };
        expect(() =>
            generatorFor(SHIELD).generate({ style: "masculine", locks: { parent: than }, random: seededRandom(1) })
        ).toThrow(/name phrase/);
    });

    it("refuses a locked table part for a lineage with no table", () => {
        const prefix = { key: "g0", role: "prefix", text: "ar", meaning: "Blood", section: "given", kind: "prefix" };
        expect(() =>
            generatorFor(WILD).generate({ style: "masculine", locks: { g0: prefix }, random: seededRandom(1) })
        ).toThrow(/no name table/);
    });

    it("is built only from a lineage description", () => {
        expect(() => new DwarfNameGenerator({ names: [], tables: [], words: [], split: {}, sources: [] })).toThrow(
            "A dwarf generator needs its lineage description"
        );
    });

    it("offers no choices for a part it does not hold or one with no picker", () => {
        const gen = generatorFor(SHIELD);
        const result = gen.generate({ style: "masculine", expanded: true, random: seededRandom(3) });
        const joint = result.parts.find((p) => p.kind === KIND.JOINT);
        expect(gen.optionsFor(result, "nothing")).toEqual([]);
        expect(gen.optionsFor(result, joint.key)).toEqual([]);
    });

    it("says so instead of returning a name when its pools are empty", () => {
        const gen = dwarfGenerator({ names: [], tables: [], words: [], sources: [] }, DWARF_LINEAGE_RULES[SHIELD]);
        expect(() => gen.generate({ style: "masculine", random: seededRandom(1) })).toThrow(
            /Could not make a dwarf name/
        );
    });
});

describe("one generator for every lineage, steered only by its description", () => {
    it("names no lineage in its code", () => {
        const code = readFileSync("js/core/DwarfNameGenerator.js", "utf8").toLowerCase();
        const words = SPECIES.dwarf.lineages
            .flatMap((l) => [l.value, ...l.label.split(" ")])
            .filter((w) => w !== "dwarf");
        for (const word of new Set(words)) expect(code, word).not.toContain(word);
    });

    it("follows a made-up lineage's description: no clan, no phrase, female only", () => {
        const rules = {
            lineage: "test",
            ownWeight: 1,
            sexes: ["female"],
            hasFamily: false,
            phrases: [],
            phraseCount: 0
        };
        const gen = dwarfGenerator(
            {
                names: [
                    publishedName("Testa", "given", { sex: "female", form: "dwarvish" }),
                    publishedName("Clanly", "family", { form: "dwarvish" })
                ],
                tables: [
                    nameTable("given", {
                        prefixes: [{ text: "ar", meaning: "Blood" }],
                        suffixes: [{ male: "ak", meaning: "Axe" }]
                    })
                ],
                words: [word("the Grim", "qualifier")],
                sources: []
            },
            rules
        );
        const results = Array.from({ length: 50 }, (_, i) =>
            gen.generate({ style: "feminine", random: seededRandom(i) })
        );
        expect(new Set(results.map((r) => r.name))).toEqual(new Set(["Testa"]));
        expect(results.every((r) => r.subrace === "test")).toBe(true);
        expect(() => gen.generate({ style: "masculine", random: seededRandom(1) })).toThrow(/Choose female or male/);
    });

    it("draws a split ending only among those that can join the opening, even through a joining letter", () => {
        // no joining letter mends "bo" + "zgo" either
        const cut = cutWithAnUnjoinableEnding();
        const gen = dwarfGenerator(
            { names: cut.names, split: { given: cut.split }, sources: [] },
            { ...DWARF_LINEAGE_RULES[WILD], lineage: "test" }
        );
        const { built, share } = rollBuilt(gen, (r) => r.shape);
        expect(new Set(built.map((r) => r.name))).toEqual(new Set(["Borak"]));
        expect(share).toBeGreaterThan(0.4);
    });

    it("rolls published names when the lineage's names give no split suffix of the sex asked for", () => {
        const cut = cutFrom({
            openings: [{ text: "Do", from: ["Dorak"] }],
            endings: [{ text: "rak", from: ["Dorak"], sex: "male" }]
        });
        const gen = dwarfGenerator(
            {
                names: [publishedName("Testa", "given", { sex: "female", form: "dwarvish" }), ...cut.names],
                split: { given: cut.split },
                sources: []
            },
            { ...DWARF_LINEAGE_RULES[WILD], lineage: "test" }
        );
        const results = Array.from({ length: 20 }, (_, i) =>
            gen.generate({ style: "feminine", expanded: true, random: seededRandom(i) })
        );
        expect(new Set(results.map((r) => r.name))).toEqual(new Set(["Testa"]));
    });
});

describe("hasSmallPool: whether the published names alone will repeat often", () => {
    it("is true for wild dwarves, whose published names are few, for either sex", () => {
        for (const style of ["feminine", "masculine"]) expect(generatorFor(WILD).hasSmallPool(style)).toBe(true);
    });

    it.each([SHIELD, GOLD])("is false for %s dwarves, whose published names are many", (lineage) => {
        for (const style of ["feminine", "masculine"]) expect(generatorFor(lineage).hasSmallPool(style)).toBe(false);
    });

    it("follows the pool of the sex asked for, not the whole lineage", () => {
        const names = (sex, count) =>
            Array.from({ length: count }, (_, i) =>
                publishedName(`Name${"x".repeat(i)}`, "given", { sex, form: "dwarvish" })
            );
        const gen = dwarfGenerator(
            { names: [...names("male", 150), ...names("female", 5)] },
            DWARF_LINEAGE_RULES[WILD]
        );
        expect(gen.hasSmallPool("masculine")).toBe(false);
        expect(gen.hasSmallPool("feminine")).toBe(true);
    });

    it("counts a pool as small under 100 published names", () => {
        const poolOf = (count) =>
            dwarfGenerator(
                {
                    names: Array.from({ length: count }, (_, i) =>
                        publishedName(`Name${"x".repeat(i)}`, "given", { sex: "female", form: "dwarvish" })
                    )
                },
                DWARF_LINEAGE_RULES[WILD]
            );
        expect(poolOf(99).hasSmallPool("feminine")).toBe(true);
        expect(poolOf(100).hasSmallPool("feminine")).toBe(false);
    });
});

describe("joining letters (Races of Stone p26)", () => {
    const RACES_OF_STONE = ["a", "b", "d", "f", "g", "i", "k", "m", "t", "v", "z"];
    const male = (text) => publishedName(text, "given", { sex: "male", form: "dwarvish" });
    const builder = ({ suffixes, clusters, names = [] }) => {
        const cut = cutFrom({ joins: clusters });
        return dwarfGenerator(
            {
                names: [male("Dorn"), ...names, ...cut.names],
                tables: [
                    nameTable("given", {
                        prefixes: [{ text: "dor", meaning: "Steel" }],
                        suffixes: suffixes.map((text) => ({ male: text, meaning: "Hammer" }))
                    })
                ],
                split: { given: cut.split },
                sources: []
            },
            DWARF_LINEAGE_RULES[SHIELD]
        );
    };
    const builtRolls = (gen, count = 200) =>
        Array.from({ length: count }, (_, i) =>
            gen.generate({ style: "masculine", expanded: true, random: seededRandom(i) })
        ).filter((r) => r.shape);
    const jointOf = (result) => result.parts.find((p) => p.kind === KIND.JOINT);

    it("draws every one of the book's letters where each fits, citing the book", () => {
        // every consonant letter meets "dor" and "nak" inside a published name; the vowels always fit
        const consonants = RACES_OF_STONE.filter((l) => !"ai".includes(l));
        const gen = builder({ suffixes: ["nak"], clusters: consonants.flatMap((l) => [`r${l}`, `r${l}n`]) });
        const joints = builtRolls(gen).map(jointOf);
        expect(new Set(joints.map((j) => j.text))).toEqual(new Set(RACES_OF_STONE));
        expect(new Set(joints.map((j) => j.basis))).toEqual(new Set(["Races of Stone (3.5e)"]));
    });

    describe("the picker", () => {
        // "dor" meets ral (rr) and tak (rt) only through a letter; d fits ral (rd, rdr) but not tak; ffa never fits
        const gen = builder({
            suffixes: ["ral", "tak", "rul", "ffa", "kral"],
            clusters: ["rd", "rdr", "rkr"],
            names: [publishedName("Dorkral", "given", { sex: "male", form: "dwarvish", sources: [source("Book")] })]
        });
        // rolled inside the tests, so a generator that fails fails a test and not the whole file's collection
        let rolled;
        const start = () =>
            (rolled ??= builtRolls(gen, 600).find((r) => partOf(r, "g1").text === "ral" && jointOf(r)?.text === "d"));
        const edit = (text) => {
            const choice = gen.optionsFor(start(), "g1").find((o) => o.text === text);
            return choice && gen.generatePartChange(start(), "g1", choice);
        };

        it("lists only suffixes that join with a letter a roll would use", () => {
            expect(start().name).toBe("Dordral");
            expect(gen.optionsFor(start(), "g1").map((o) => o.text)).toEqual(["ral", "tak", "rul", "kral"]);
        });

        it("keeps the joining letter while it fits, else takes the first that does, else none", () => {
            expect(edit("rul").name).toBe("Dordrul");
            expect(edit("tak").name).toBe("Doratak");
            expect(edit("kral").name).toBe("Dorkral");
        });

        it("adds split components to the table's choices only where the slot holds one", () => {
            const built = sampleOf(SHIELD, { expanded: true }).filter((r) => r.shape);
            const methodsFor = (method) => {
                const result = built.find((r) => partOf(r, "g1").method === method);
                return new Set(
                    generatorFor(SHIELD)
                        .optionsFor(result, "g1")
                        .map((o) => o.method)
                );
            };
            expect(methodsFor("split")).toEqual(new Set([undefined, "split"]));
            expect(methodsFor(undefined)).toEqual(new Set([undefined]));
        });

        it("gives the sources of a built name that is also published", () => {
            expect(edit("kral").published).toEqual({ sources: [source("Book")] });
            expect(edit("tak").published).toBeUndefined();
        });
    });
});

describe("name phrases (FR11 p2; Dragon #281 p46)", () => {
    const FORMS = ["than", "qualifier", "parentage", "blood", "place"];
    const names = [
        publishedName("Droon", "given", { sex: "male", form: "dwarvish" }),
        publishedName("Hilda", "given", { sex: "female", form: "dwarvish" }),
        publishedName("Grim", "given", { form: "dwarvish" }),
        publishedName("Kai", "given", { sex: "unisex", form: "dwarvish" }),
        publishedName("Anvilbreaker", "family", { form: "common" })
    ];
    const phraseRules = (forms, phraseCount = 1) => ({
        ...CLAN_RULES,
        phrases: forms.map((form) => ({ form, weight: 1 })),
        phraseCount
    });
    const generator = (rules, given = names) =>
        dwarfGenerator(
            { names: given, words: [word("the Grim", "qualifier"), word("Gauntlgrym", "place")], sources: [] },
            rules
        );
    // a roll of 0.99 draws no phrase and the last name of the pool; rolled once, as the generator avoids repeats
    const plainRolls = new Map();
    const plain = (gen, style) => {
        const rolls = plainRolls.get(gen) ?? plainRolls.set(gen, {}).get(gen);
        return (rolls[style] ??= gen.generate({ style, random: () => 0.99 }));
    };
    // a roll that takes a phrase: its third draw (after the first name and clan) is the phrase share; a new generator,
    // so no repeat makes it draw again
    const rolledWithPhrase = (rules, random) => {
        let draws = 0;
        return generator(rules).generate({ style: "masculine", random: () => (++draws === 3 ? 0 : random()) });
    };
    // a lineage with forms on one side only: the other side's + adds nothing
    const added = (gen, random, style = "masculine") =>
        gen.generateStructureChange(plain(gen, style), BEFORE, { random }) ??
        gen.generateStructureChange(plain(gen, style), AFTER, { random });

    it.each([
        ["than", /^Kai Than (Droon|Grim|Kai) Anvilbreaker$/],
        ["qualifier", /^Kai the Grim Anvilbreaker$/],
        ["parentage", /^Kai Anvilbreaker, son of (Droon|Hilda|Grim|Kai)$/],
        ["blood", /^Kai Anvilbreaker, blood of (Droon|Hilda|Grim|Kai)$/],
        ["place", /^Kai Anvilbreaker, of Gauntlgrym$/]
    ])("words the %s phrase as the books do, before or after the clan", (form, pattern) => {
        const gen = generator(phraseRules([form]));
        for (let i = 0; i < 20; i++) expect(added(gen, seededRandom(i)).name).toMatch(pattern);
    });

    it("orders phrases Than, qualifier, clan, parentage, blood, place, at most one per form and per part", () => {
        const order = ["than", "qualifier", "clan", "parentage", "blood", "place"];
        let several = 0;
        for (let i = 0; i < 200; i++) {
            const result = rolledWithPhrase(phraseRules(FORMS, FORMS.length), seededRandom(i));
            const sequence = result.parts.filter((p) => p.phrase || p.key === "clan").map((p) => p.phrase || "clan");
            const sorted = [...sequence].sort((a, b) => order.indexOf(a) - order.indexOf(b));
            expect(sequence, result.name).toEqual(sorted);
            const keys = result.parts.filter((p) => p.phrase).map((p) => p.key);
            expect(new Set(keys).size, result.name).toBe(keys.length);
            if (keys.length > 2) several++;
        }
        expect(several).toBeGreaterThan(10);
    });

    it("adds a further phrase on a draw under one half, and stops at one half", () => {
        const rules = phraseRules(["qualifier", "place"], 2);
        // the draws: first name, clan, then (after the phrase share) which form, which word, whether to add another
        expect(phraseForms(rolledWithPhrase(rules, fixedRandom(0, 0, 0, 0, 0.5)))).toHaveLength(1);
        expect(phraseForms(rolledWithPhrase(rules, fixedRandom(0, 0, 0, 0, 0.49)))).toHaveLength(2);
    });

    it("changes one phrase of a name and leaves its other phrase as it was", () => {
        const gen = dwarfGenerator(
            {
                names,
                words: [word("the Grim", "qualifier"), word("the Bold", "qualifier"), word("Gauntlgrym", "place")],
                sources: []
            },
            phraseRules(["qualifier", "place"], 2)
        );
        const qualifier = gen.generateStructureChange(plain(gen, "masculine"), BEFORE, { random: fixedRandom(0) });
        const both = gen.generateStructureChange(qualifier, AFTER, { random: fixedRandom(0) });
        expect(phraseForms(both)).toEqual(["qualifier", "place"]);
        const bold = gen.optionsFor(both, "qualifier").find((o) => o.text === "the Bold");
        expect(gen.generatePartChange(both, "qualifier", bold).name).toBe("Kai the Bold Anvilbreaker, of Gauntlgrym");
    });

    it("labels the forms before the clan Than and Epithet", () => {
        const gen = generator(phraseRules(["than", "qualifier"]));
        const result = added(gen, seededRandom(1));
        const [phrase] = result.parts.filter((p) => p.phrase);
        expect(gen.getPartTabs(result, phrase.key).map(({ kind, label }) => [kind, label])).toEqual([
            ["than", "Than"],
            ["qualifier", "Epithet"]
        ]);
    });

    it("switches one phrase's form and leaves the name's other phrase as it was", () => {
        const gen = generator(phraseRules(["qualifier", "parentage", "place"], 2));
        const qualifier = gen.generateStructureChange(plain(gen, "masculine"), BEFORE, { random: fixedRandom(0) });
        const both = gen.generateStructureChange(qualifier, AFTER, { random: fixedRandom(0.9) });
        expect(phraseForms(both)).toEqual(["qualifier", "place"]);
        const parent = gen.getPartTabs(both, "place").find((t) => t.kind === "parentage").options[0];
        const switched = gen.generateKindChange(both, "place", parent, { random: seededRandom(1) });
        expect(phraseForms(switched)).toEqual(["qualifier", "parentage"]);
        expect(partOf(switched, "qualifier")).toEqual(partOf(both, "qualifier"));
    });

    it("will not take away a side's phrases while one of them is locked", () => {
        // the draws: first name, clan, then which form, which word, another (under one half), which form, which word
        const result = rolledWithPhrase(phraseRules(["parentage", "place"], 2), fixedRandom(0, 0, 0, 0, 0.49, 0, 0));
        expect(phraseForms(result)).toEqual(["parentage", "place"]);
        const gen = generator(phraseRules(["parentage", "place"], 2));
        expect(
            gen.generateStructureChange(result, AFTER, { locked: new Set(["place"]), random: seededRandom(1) })
        ).toBeNull();
        expect(phraseForms(gen.generateStructureChange(result, AFTER, { random: seededRandom(1) }))).toEqual([]);
    });

    it("keeps a locked phrase as the only phrase", () => {
        const gen = generator(phraseRules(["qualifier", "place"], 2));
        const qualifier = partOf(added(generator(phraseRules(["qualifier"])), seededRandom(1)), "qualifier");
        for (let i = 0; i < 30; i++) {
            const result = gen.generate({ style: "masculine", locks: { qualifier }, random: seededRandom(i) });
            expect(result.parts.filter((p) => p.phrase)).toEqual([qualifier]);
        }
    });

    it("names a father in a Than phrase: a name recorded as male, unisex or with no sex", () => {
        const gen = generator(phraseRules(["than"]));
        const fathers = new Set(
            Array.from({ length: 60 }, (_, i) => partOf(added(gen, seededRandom(i), "feminine"), "parent").text)
        );
        expect(fathers).toEqual(new Set(["Droon", "Grim", "Kai"]));
        const withThan = added(gen, seededRandom(1));
        expect(gen.optionsFor(withThan, "parent").map((o) => o.text)).toEqual(["Droon", "Grim", "Kai"]);
    });

    it("never names a parent recorded as female in a duergar Than phrase", () => {
        const female = new Set(
            readLineageData(DUERGAR)
                .names.filter((n) => n.type === "given" && n.sex === "female")
                .map((n) => n.text)
        );
        const gen = generatorFor(DUERGAR);
        const parents = Array.from({ length: 200 }, (_, i) =>
            partOf(added(gen, seededRandom(i), i % 2 ? "feminine" : "masculine"), "parent")
        );
        expect(parents.filter((p) => female.has(p.text)).map((p) => p.text)).toEqual([]);
    });

    it("lets a parent share the bearer's name, on a roll, a lock and in the picker (chosen: dwarves reuse names)", () => {
        const gen = generator(phraseRules(["than"]), [names[0], names[4]]);
        const withThan = added(gen, seededRandom(1));
        expect(withThan.name).toBe("Droon Than Droon Anvilbreaker");
        expect(gen.optionsFor(withThan, "given").map((o) => o.text)).toEqual(["Droon"]);
        const parent = partOf(withThan, "parent");
        expect(gen.generate({ style: "masculine", locks: { parent }, random: seededRandom(1) }).name).toBe(
            withThan.name
        );
    });
});

// A built first name is one table prefix plus one table suffix, with split components only as Wild Magic allows.
describe("building a first name from the table", () => {
    const male = (text) => publishedName(text, "given", { sex: "male", form: "dwarvish" });
    const rules = { ...DWARF_LINEAGE_RULES[SHIELD], lineage: "test", hasFamily: false, phrases: [], phraseCount: 0 };
    const tableOf = (prefixes, suffixes) =>
        nameTable("given", {
            prefixes: prefixes.map((text) => ({ text })),
            suffixes: suffixes.map((male) => ({ male }))
        });
    const builder = ({ prefixes = ["dor"], suffixes = ["ak"], cut = cutFrom({}) } = {}) =>
        dwarfGenerator(
            {
                names: [male("Testa"), ...cut.names],
                tables: [tableOf(prefixes, suffixes)],
                split: { given: cut.split },
                sources: []
            },
            rules
        );
    const built = (gen, extra = {}) =>
        gen.generate({ style: "masculine", expanded: true, random: () => 0.4999, ...extra });
    const withSplits = cutFrom({
        openings: [{ text: "Mo", from: ["Morak"] }],
        endings: [{ text: "rak", from: ["Morak"], sex: "male" }]
    });

    describe("a locked prefix or suffix keeps the built name's slots, with or without Wild Magic", () => {
        const gen = builder();
        const kept = (key) => {
            const start = built(gen);
            expect(start.name).toBe("Dorak");
            return gen.generate({ style: "masculine", locks: getLocks(start, new Set([key])), random: () => 0.99 });
        };

        it.each(["g0", "g1"])("builds around the locked %s even when the roll would take a published name", (key) => {
            const result = kept(key);
            expect(result.name).toBe("Dorak");
            expect(result.shape).toBeDefined();
        });
    });

    // every roll below chooses to build, so a refused build leaves no name to give
    it("refuses a built name shorter than any published one", () => {
        expect(() => built(builder({ prefixes: ["a"], suffixes: ["k"] }))).toThrow(/Could not make a dwarf name/);
    });

    it("says so instead of rolling a published name when a locked part cannot be built around", () => {
        const start = built(builder());
        // the locked "dor" and the only suffix make a triple letter
        const gen = builder({ suffixes: ["rra"] });
        const locks = getLocks(start, new Set(["g0"]));
        expect(() => gen.generate({ style: "masculine", expanded: true, locks, random: () => 0.4999 })).toThrow(
            /Could not make a dwarf name/
        );
    });

    it("refuses a built name with a triple letter", () => {
        expect(() => built(builder({ prefixes: ["daa"], suffixes: ["aka"] }))).toThrow(/Could not make a dwarf name/);
    });

    it("takes split components only with Wild Magic", () => {
        const start = built(builder());
        const locks = getLocks(start, new Set(["g0"]));
        const gen = builder({ cut: withSplits });
        // a draw under one half would take a split component were they allowed
        const result = gen.generate({ style: "masculine", locks, random: () => 0.1 });
        expect(result.name).toBe("Dorak");
        expect(partOf(result, "g1").method).toBeUndefined();
    });

    it("takes split components only when the lineage's names give some", () => {
        const gen = builder();
        expect(gen.firstNames.split.isAvailable).toBe(false);
        expect(built(gen).name).toBe("Dorak");
    });

    it("takes a split component on a draw under one half, with Wild Magic and some to take", () => {
        const gen = builder({ cut: withSplits });
        const result = gen.generate({ style: "masculine", expanded: true, random: () => 0.1 });
        expect(result.parts.filter((p) => p.method === "split").length).toBeGreaterThan(0);
    });
});

describe("name phrases of one roll", () => {
    const rules = (forms, phraseCount) => ({
        ...CLAN_RULES,
        phrases: forms.map((form) => ({ form, weight: 1 })),
        phraseCount
    });
    const names = [
        publishedName("Droon", "given", { sex: "male", form: "dwarvish" }),
        publishedName("Anvilbreaker", "family", { form: "common" })
    ];
    const gen = (forms, count) =>
        dwarfGenerator({ names, words: [word("the Grim", "qualifier")], sources: [] }, rules(forms, count));

    it("explains a phrase's word only by a particle, never by another word spelled the same", () => {
        const of = { ...word("of", "qualifier"), meaning: "an epithet", sources: [] };
        const generator = dwarfGenerator({ names, words: [word("Gauntlgrym", "place"), of] }, rules(["place"], 1));
        const result = generator.generate({ style: "masculine", random: fixedRandom(0) });
        expect(result.name).toBe("Droon Anvilbreaker, of Gauntlgrym");
        expect(result.parts.find((p) => p.text === "of")).not.toHaveProperty("meaning");
    });

    it("gives a roll that takes no phrase no phrase parts", () => {
        const result = gen(["qualifier", "parentage"], 2).generate({ style: "masculine", random: () => 0.99 });
        expect(result.parts.filter((p) => p.phrase)).toEqual([]);
        expect(result.name).toBe("Droon Anvilbreaker");
    });

    it("takes a phrase on a draw under one tenth, and none at one tenth", () => {
        const generator = gen(["qualifier"], 1);
        // the draws: the first name, the clan, then whether to take a phrase
        expect(phraseForms(generator.generate({ style: "masculine", random: fixedRandom(0, 0, 0.0999) }))).toEqual([
            "qualifier"
        ]);
        expect(phraseForms(generator.generate({ style: "masculine", random: fixedRandom(0, 0, 0.1) }))).toEqual([]);
    });

    it("never gives two phrases that share a part, even when the lineage allows two", () => {
        // Than and parentage both name a parent: one of them, never both
        const generator = gen(["than", "parentage"], 2);
        for (let i = 0; i < 60; i++) {
            const plain = generator.generate({ style: "masculine", random: () => 0.99 });
            const than = generator.generateStructureChange(plain, BEFORE, { random: fixedRandom(0, 0, 0, 0) });
            expect(phraseForms(than)).toEqual(["than"]);
            expect(generator.generateStructureChange(than, AFTER, { random: fixedRandom(0, 0, 0, 0) })).toBeNull();
            const rolled = generator.generate({ style: "masculine", random: seededRandom(i) });
            expect(phraseForms(rolled).length).toBeLessThan(2);
        }
    });
});

// the word that brings a phrase in can be locked without the name after it
describe("a locked phrase word", () => {
    const ROLLS = 60;
    const rollWith = (lineage, key) => {
        const gen = generatorFor(lineage);
        for (let seed = 1; seed < 6000; seed++) {
            const result = gen.generate({ style: "feminine", random: seededRandom(seed) });
            if (partOf(result, key)) return { gen, result };
        }
        throw new Error(`no ${lineage} name with ${key} rolled`);
    };
    const rerolls = (gen, result, keys) => {
        const locks = getLocks(result, new Set(keys));
        return Array.from({ length: ROLLS }, (_, seed) =>
            gen.generate({ style: "feminine", locks, random: seededRandom(seed) })
        );
    };

    it.each([
        ["mac", SHIELD, PARENT_SURNAME],
        ["Than", DUERGAR, "parent"],
        ["daul of", SHIELD, "parent"],
        ["blood of", SHIELD, "ancestor"],
        ["of", SHIELD, "place"],
        ["daul of", GOLD, "parent"],
        ["blood of", GOLD, "ancestor"],
        ["of", GOLD, "place"]
    ])("%s (%s) stays on every roll, and the name after it changes", (word, lineage, key) => {
        const { gen, result } = rollWith(lineage, key);
        expect(partOf(result, phraseWordKey(key)).text).toBe(word);
        const rolled = rerolls(gen, result, [phraseWordKey(key)]);
        for (const { name, parts } of rolled) {
            const at = parts.findIndex((p) => p.key === phraseWordKey(key));
            expect(parts[at]?.text, name).toBe(word);
            expect(parts[at + 2].key, name).toBe(key);
        }
        expect(new Set(rolled.map((r) => partOf(r, key).text)).size).toBeGreaterThan(1);
    });

    it("locks nothing for a comma or an epithet, which bring in no word", () => {
        const { result } = rollWith(SHIELD, "parent");
        expect(isLockableWord(result.parts.find((p) => p.text === ","))).toBe(false);
        const epithet = rollWith(SHIELD, "qualifier").result;
        expect(epithet.parts.filter(isLockableWord)).toEqual([]);
    });

    it("keeps the name after it too when both are locked, once", () => {
        for (const [lineage, key] of [
            [SHIELD, PARENT_SURNAME],
            [SHIELD, "place"]
        ]) {
            const { gen, result } = rollWith(lineage, key);
            for (const rolled of rerolls(gen, result, [key, phraseWordKey(key)]))
                expect(rolled.parts.filter((p) => p.key === key)).toEqual([partOf(result, key)]);
        }
    });

    it("keeps a second phrase's locked name beside it", () => {
        const gen = generatorFor(GOLD);
        const both = Array.from({ length: 6000 }, (_, seed) =>
            gen.generate({ style: "feminine", random: seededRandom(seed) })
        ).find((r) => partOf(r, "qualifier") && partOf(r, "place"));
        for (const rolled of rerolls(gen, both, ["qualifier", phraseWordKey("place")])) {
            expect(partOf(rolled, "qualifier")).toEqual(partOf(both, "qualifier"));
            expect(partOf(rolled, "place")).toBeDefined();
        }
    });

    it("never lets mac join a locked daul of", () => {
        const { gen, result } = rollWith(SHIELD, "parent");
        const locks = getLocks(result, new Set([phraseWordKey("parent")]));
        for (let seed = 0; seed < 300; seed++) {
            const rolled = gen.generate({ style: "feminine", locks, random: seededRandom(seed) });
            expect(partOf(rolled, PARENT_SURNAME)).toBeUndefined();
        }
    });

    it("keeps its phrase from the - and from the picker's other tabs, but not from its own list", () => {
        const { gen, result } = rollWith(SHIELD, "place");
        const locked = new Set([phraseWordKey("place")]);
        expect(gen.generateStructureChange(result, AFTER, { locked, random: seededRandom(1) })).toBeNull();
        for (const key of ["place", PARENT_SURNAME]) {
            const tabs = gen.getPartTabs(rollWith(SHIELD, key).result, key, new Set([phraseWordKey(key)]));
            expect(tabs.length).toBeGreaterThan(1);
            for (const tab of tabs) expect(tab.options.length > 0, tab.label).toBe(Boolean(tab.isCurrent));
        }
    });

    it("refuses a word the lineage does not use, and two words that would name two parents", () => {
        const mac = getLocks(rollWith(SHIELD, PARENT_SURNAME).result, new Set([phraseWordKey(PARENT_SURNAME)]));
        const daul = getLocks(rollWith(SHIELD, "parent").result, new Set([phraseWordKey("parent")]));
        const place = getLocks(rollWith(SHIELD, "place").result, new Set([phraseWordKey("place")]));
        const generate = (lineage, locks) => () => generatorFor(lineage).generate({ style: "feminine", locks });
        expect(generate(GOLD, mac)).toThrow(/does not take a parent's name/);
        expect(generate(DUERGAR, place)).toThrow(/does not use that name phrase/);
        expect(generate(SHIELD, { ...mac, ...daul })).toThrow(/one parent/);
    });
});

describe("a clan name paired from English words", () => {
    const wordsOf = (result) => result.parts.filter((p) => /^c\d/.test(p.key));
    const isPaired = (result) => wordsOf(result).length > 0;
    const wildMagic = { expanded: true, random: seededRandom(1) };
    const clansOf = (lineage) => readLineageData(lineage).names.filter((n) => n.type === "family");
    const englishOf = (lineage) => clansOf(lineage).filter((n) => n.form === "common");
    const clanText = (result) =>
        wordsOf(result)
            .map((p) => p.text)
            .join("");
    const paired = (lineage, fits = () => true) =>
        sampleOf(lineage, { expanded: true }, 4 * SAMPLE).find((r) => isPaired(r) && fits(r));

    it.each([SHIELD, GOLD, DUERGAR])(
        "%s: comes only with Wild Magic, as often as published clans are English",
        (lineage) => {
            const gen = generatorFor(lineage);
            const share = (expanded) => {
                const random = seededRandom(5);
                const results = Array.from({ length: 3000 }, () =>
                    gen.generate({ style: "masculine", expanded, random })
                );
                return results.filter(isPaired).length / results.length;
            };
            expect(share(false)).toBe(0);
            expect(Math.abs(share(true) - englishOf(lineage).length / clansOf(lineage).length)).toBeLessThan(0.03);
        }
    );

    it("takes words tied to the lineage more often than their share of the list, as its clans are", () => {
        const firsts = readLineageData(SHIELD).words.filter((w) => w.use === "common-first");
        const isOwn = new Map(firsts.map((w) => [w.text.toLowerCase(), w.lineages.includes(SHIELD)]));
        const drawn = sampleOf(SHIELD, { expanded: true }, 4 * SAMPLE)
            .filter(isPaired)
            .map((result) => isOwn.get(wordsOf(result)[0].text));
        const shareOf = (list) => list.filter(Boolean).length / list.length;
        expect(drawn.length).toBeGreaterThan(100);
        expect(shareOf(drawn)).toBeGreaterThan(1.3 * shareOf([...isOwn.values()]));
    });

    it("comes on draws below the English share of clans, not on one of exactly that", () => {
        const share = englishOf(GOLD).length / clansOf(GOLD).length;
        const pairsAt = (draw) =>
            isPaired(generatorFor(GOLD).generate({ style: "masculine", expanded: true, random: () => draw }));
        expect([pairsAt(share - 0.001), pairsAt(share)]).toEqual([true, false]);
    });

    it("never comes to a wild dwarf, who has no clan, nor with a locked word", () => {
        expect(sampleOf(WILD, { expanded: true }).some(isPaired)).toBe(false);
        const locks = { c0: wordsOf(paired(SHIELD))[0] };
        expect(() => generatorFor(WILD).generate({ style: "feminine", locks })).toThrow(/no clan names/);
    });

    it.each([SHIELD, GOLD, DUERGAR])(
        "%s: takes both words from English clans its lineage may bear, and credits them",
        (lineage) => {
            const clans = new Map(englishOf(lineage).map((c) => [c.text, c]));
            const pairs = sampleOf(lineage, { expanded: true }).filter(isPaired);
            expect(pairs.length).toBeGreaterThan(20);
            for (const [first, second] of pairs.map(wordsOf)) {
                first.from.forEach((name) => expect(name.toLowerCase().startsWith(first.text), name).toBe(true));
                second.from.forEach((name) => expect(name.toLowerCase().endsWith(second.text), name).toBe(true));
                for (const { from, sources } of [first, second]) {
                    from.forEach((name) => expect(clans.has(name), name).toBe(true));
                    expect(new Set(sources)).toEqual(new Set(from.flatMap((name) => clans.get(name).sources)));
                }
            }
        }
    );

    it("is written as one capitalized word in the clan's place, before a phrase", () => {
        const result = paired(GOLD, (r) => partOf(r, "place") && !partOf(r, "parent"));
        const clan = clanText(result);
        expect(result.name).toContain(` ${clan[0].toUpperCase()}${clan.slice(1)}, of ${partOf(result, "place").text}`);
        expect(wordsOf(result).map((p) => [p.role, p.section])).toEqual([
            ["clan name prefix", SECTION.FAMILY],
            ["clan name suffix", SECTION.FAMILY]
        ]);
    });

    it("changes one word and keeps the other, the first name and the phrase", () => {
        const gen = generatorFor(GOLD);
        const before = paired(GOLD, (r) => partOf(r, "place"));
        for (const key of ["c0", "c1"]) {
            const options = gen.optionsFor(before, key, wildMagic);
            expect(options.filter((o) => o.text === partOf(before, key).text)).toHaveLength(1);
            const choice = options.find((o) => o.text !== partOf(before, key).text);
            const after = gen.generatePartChange(before, key, choice);
            expect(partOf(after, key)).toEqual(choice);
            const others = (r) => r.parts.filter((p) => p.key !== key);
            expect(others(after)).toEqual(others(before));
        }
    });

    it("keeps a locked word: with Wild Magic it is paired anew, without it only as a published clan", () => {
        const gen = generatorFor(SHIELD);
        const before = paired(SHIELD);
        const published = new Set(clansOf(SHIELD).map((c) => c.text.toLowerCase()));
        for (const key of ["c0", "c1"]) {
            const locks = getLocks(before, new Set([key]));
            const roll = (expanded) => {
                const random = seededRandom(9);
                return Array.from({ length: 30 }, () => gen.generate({ style: "feminine", expanded, locks, random }));
            };
            [...roll(true), ...roll(false)].forEach((r) => expect(partOf(r, key)).toEqual(partOf(before, key)));
            expect(new Set(roll(true).map(clanText)).size).toBeGreaterThan(5);
            roll(false).forEach((r) => expect(published.has(clanText(r)), r.name).toBe(true));
            const others = gen.optionsFor(before, key).filter((o) => o.text !== partOf(before, key).text);
            others.forEach((o) =>
                expect(published.has(clanText(gen.generatePartChange(before, key, o))), o.text).toBe(true)
            );
        }
    });

    it("has a Constructed tab beside Published with Wild Magic, and Earthfast for a shield dwarf", () => {
        const labels = (lineage, result, key, options) =>
            generatorFor(lineage)
                .getPartTabs(result, key, new Set(), options)
                .map((t) => [t.kind, t.label, Boolean(t.isCurrent)]);
        const shield = sampleOf(SHIELD).find((r) => partOf(r, "clan") && !phraseForms(r).length);
        expect(labels(SHIELD, shield, "clan", wildMagic)).toEqual([
            ["clan", "Published", true],
            ["constructed", "Constructed", false],
            ["parent_surname", "Earthfast", false]
        ]);
        const gold = paired(GOLD);
        for (const options of [wildMagic, {}]) {
            expect(labels(GOLD, gold, "c1", options)).toEqual([
                ["clan", "Published", false],
                ["constructed", "Constructed", true]
            ]);
        }
    });

    it("starts from any first word on the Constructed tab, and goes back to a published clan unless a word is locked", () => {
        const gen = generatorFor(DUERGAR);
        const before = sampleOf(DUERGAR).find((r) => partOf(r, "clan"));
        const tabOf = (result, key, kind, locked = new Set()) =>
            gen.getPartTabs(result, key, locked, wildMagic).find((t) => t.kind === kind);
        const openings = tabOf(before, "clan", "constructed").options;
        expect(openings.length).toBeGreaterThan(10);
        for (const opening of openings) {
            const after = gen.generateKindChange(before, "clan", opening, wildMagic);
            expect(partOf(after, "c0")).toEqual(opening);
            expect(partOf(after, "clan")).toBeUndefined();
            const back = gen.generateKindChange(after, "c0", partOf(before, "clan"), wildMagic);
            expect(back.name).toBe(before.name);
            expect(tabOf(after, "c0", "clan", new Set(["c1"])).options).toEqual([]);
        }
        expect(tabOf(before, "clan", "constructed", new Set(["clan"])).options).toEqual([]);
    });
});
