import { describe, expect, it } from "vitest";
import { OrcNameGenerator } from "../../js/core/OrcNameGenerator.js";
import { ORC_LINEAGE_RULES } from "../../js/core/orcLineages.js";
import { createGeneratorFor } from "../../js/core/generators.js";
import { getLocks, METHOD, NAME_STRUCTURE_CONTROL, SECTION } from "../../js/core/nameStructure.js";
import {
    cutFrom,
    cutWithAnUnjoinableEnding,
    cutWithTooLongOpenings,
    publishedName,
    readLineageData,
    readSpeciesData,
    rollBuilt,
    source,
    word
} from "../helpers/nameData.js";
import { fixedRandom, seededRandom } from "../helpers/random.js";

const ORC = "orc";
const SAMPLE = 400;
const SECOND = NAME_STRUCTURE_CONTROL.OPTIONAL_PART;
const data = readLineageData(ORC);
const given = data.names.filter((n) => n.type === "given");
const textsWhere = (isIn) => new Set(given.filter(isIn).map((n) => n.text));
const POOLS = {
    feminine: textsWhere((n) => n.sex === "female" || n.sex === "unisex"),
    masculine: textsWhere((n) => n.sex === "male" || n.sex === "unisex"),
    // a unisex request draws the names printed with no sex
    neutral: textsWhere((n) => !n.sex || n.sex === "unisex")
};
const SURNAMES = new Set(data.names.filter((n) => n.type === "family").map((n) => n.text));
const EPITHETS = new Set(data.words.filter((w) => w.use === "epithet").map((w) => w.text));

const sampleOf = (options) => {
    const gen = createGeneratorFor(readSpeciesData())(ORC);
    const random = seededRandom(11);
    return Array.from({ length: SAMPLE }, () => gen.generate({ random, ...options }));
};
const partOf = (result, key) => result.parts.find((p) => p.key === key);
const firstName = (result) => result.parts.find((p) => p.section === SECTION.GIVEN && p.role !== "space");
const secondName = (result) => partOf(result, "surname") || partOf(result, "epithet");
const givenText = (result) => {
    const second = secondName(result);
    return second ? result.name.slice(0, -second.text.length - 1) : result.name;
};
const orcGenerator = (fixture) =>
    new OrcNameGenerator(
        { names: [], tables: [], words: [], split: {}, sources: [], ...fixture },
        ORC_LINEAGE_RULES[ORC]
    );
const male = (text, more) => publishedName(text, "given", { sex: "male", form: "orcish", ...more });
const female = (text, more) => publishedName(text, "given", { sex: "female", form: "orcish", ...more });
const SMALL = {
    names: [
        male("Gorth"),
        female("Neske"),
        publishedName("Agar", "given", { form: "orcish" }),
        publishedName("Dummik", "family", { form: "orcish" })
    ],
    words: [word("the Brutal", "epithet"), word("One-Tusk", "epithet")]
};
// a roll's draws: the first name's, then the second name's weighted draw (none, surname, epithet by weight)
const NO_SECOND = 0;
const A_SURNAME = 0.6;

describe("first names by the requested sex", () => {
    it.each(["feminine", "masculine", "neutral"])(
        "%s: only published names recorded with that sex, by default",
        (style) => {
            for (const result of sampleOf({ style })) {
                const part = firstName(result);
                expect(part.method, result.name).toBe(METHOD.PUBLISHED);
                expect(POOLS[style].has(part.text), result.name).toBe(true);
            }
        }
    );

    it("offers every published name of the sex in the picker, none filtered by the built-name limits", () => {
        const gen = createGeneratorFor(readSpeciesData())(ORC);
        for (const style of ["feminine", "masculine", "neutral"]) {
            const result = gen.generate({ style, random: seededRandom(3) });
            const offered = gen.optionsFor(result, "given").map((p) => p.text);
            expect(new Set(offered), style).toEqual(POOLS[style]);
        }
    });

    it("says the female names are few enough to repeat, and the male and unisex ones are not", () => {
        const gen = createGeneratorFor(readSpeciesData())(ORC);
        expect(POOLS.feminine.size).toBeLessThan(100);
        expect(["feminine", "masculine", "neutral"].map((style) => gen.hasSmallPool(style))).toEqual([
            true,
            false,
            false
        ]);
    });
});

describe("Wild Magic: split components and derived female names", () => {
    const methods = (style) => new Set(sampleOf({ style, expanded: true }).map((result) => firstName(result).method));

    it("builds some first names from split components and keeps published ones too", () => {
        for (const style of ["feminine", "masculine", "neutral"]) {
            expect([...methods(style)], style).toEqual(expect.arrayContaining([METHOD.PUBLISHED, METHOD.SPLIT]));
        }
    });

    it("derives female names from published male names, and only female names", () => {
        expect(methods("feminine").has(METHOD.DERIVED)).toBe(true);
        expect(methods("masculine").has(METHOD.DERIVED)).toBe(false);
        expect(methods("neutral").has(METHOD.DERIVED)).toBe(false);
        for (const result of sampleOf({ style: "feminine", expanded: true })) {
            const part = firstName(result);
            if (part.method === METHOD.DERIVED) expect(POOLS.masculine.has(part.from), part.from).toBe(true);
        }
    });

    // one female opening and ending that build "Grumak", and a male name to derive "Brullix" from
    const cut = cutFrom({
        openings: [{ text: "gru", from: ["Grumak"] }],
        endings: [{ text: "mak", sex: "female", from: ["Grumak"] }]
    });
    const wild = () => orcGenerator({ names: [...cut.names, male("Brullok")], split: { given: cut.split } });
    // the whole first name and how it was made
    const rolled = (...draws) => {
        const result = wild().generate({ style: "feminine", expanded: true, random: fixedRandom(...draws) });
        return { text: givenText(result), method: firstName(result).method };
    };

    it("builds a first name on a draw under one half, and keeps a published one at one half", () => {
        expect(rolled(0.5, 0, NO_SECOND)).toMatchObject({ text: "Grumak", method: METHOD.PUBLISHED });
        expect(rolled(0.49, 0, 0, NO_SECOND).method).not.toBe(METHOD.PUBLISHED);
    });

    it("derives a built female name on a draw under one half, and joins split components at one half", () => {
        expect(rolled(0, 0.49, 0, NO_SECOND)).toMatchObject({ text: "Brullix", method: METHOD.DERIVED });
        expect(rolled(0, 0.5, 0, NO_SECOND)).toMatchObject({ text: "Grumak", method: METHOD.SPLIT });
    });

    it("never builds a name with an apostrophe", () => {
        for (const style of ["feminine", "masculine", "neutral"]) {
            const built = sampleOf({ style, expanded: true }).filter((r) => firstName(r).method !== METHOD.PUBLISHED);
            expect(built.length).toBeGreaterThan(0);
            for (const result of built) expect(givenText(result)).not.toContain("'");
        }
    });

    it("gives a published name no mark saying it is published", () => {
        const result = orcGenerator(SMALL).generate({ style: "masculine", random: fixedRandom(0, NO_SECOND) });
        expect(result.name).toBe("Gorth");
        expect(result.published).toBeUndefined();
    });

    it("marks a built name exactly when it matches a published one", () => {
        const published = new Map(given.map((n) => [n.text.toLowerCase(), n.sources]));
        // a derived name is never a printed one, so the split names of every style are sampled
        const built = ["feminine", "masculine", "neutral"]
            .flatMap((style) => sampleOf({ style, expanded: true }))
            .filter((r) => firstName(r).method !== METHOD.PUBLISHED);
        expect(built.some((r) => r.published)).toBe(true);
        for (const result of built) {
            const text = givenText(result).toLowerCase();
            expect(result.published, result.name).toEqual(
                published.has(text) ? { sources: published.get(text) } : undefined
            );
        }
    });
});

// Sons of Gruumsh p14 prints 30 male and female pairs; 28 follow the male name's ending
const PAIRS = [
    ["Freg", "Fregwa"],
    ["Jarag", "Jaragwa"],
    ["Mog", "Mogwa"],
    ["Reklag", "Reklagwa"],
    ["Tharg", "Thargwa"],
    ["Zrag", "Zragwa"],
    ["Gryth", "Grythora"],
    ["Jaath", "Jaathora"],
    ["Nulth", "Nulthora"],
    ["Vaath", "Vaathora"],
    ["Draxor", "Draxorda"],
    ["Lurthkor", "Lurthkorda"],
    ["Svarklor", "Svarklorda"],
    ["Krimlar", "Krimlarna"],
    ["Leerkar", "Leerkarna"],
    ["Skangar", "Skangarna"],
    ["Urgwar", "Urgwarna"],
    ["Veklar", "Veklarna"],
    ["Brullok", "Brullix"],
    ["Kalûrok", "Kalûrix"],
    ["Vûlok", "Vûlix"],
    ["Prûk", "Pril"],
    ["Smeerdûk", "Smeerdil"],
    ["Grakk", "Grakka"],
    ["Karn", "Karna"],
    ["Myrrk", "Myrrka"],
    ["Nask", "Naska"],
    ["Yrathk", "Yrathka"]
];
const EXCEPTIONS = [
    ["Irûk", "Irûka"],
    ["Ulthic", "Ulthic"]
];
// built (under the share), derived (under the share), the first male name, no second name
const DERIVE = fixedRandom(0, 0, 0, NO_SECOND);
const deriveFrom = (maleName, fixture = {}) =>
    orcGenerator({ names: [male(maleName), ...(fixture.names || [])] }).generate({
        style: "feminine",
        expanded: true,
        random: DERIVE
    });

describe("female names from male names (Sons of Gruumsh p14)", () => {
    it("the pairs are the book's, as the data records them", () => {
        const book = (text) => given.find((n) => n.text === text)?.sources.map((s) => s.title);
        for (const [m, f] of [...PAIRS, ...EXCEPTIONS]) {
            expect(book(m), m).toContain("Sons of Gruumsh (3.5e)");
            expect(book(f), f).toContain("Sons of Gruumsh (3.5e)");
        }
    });

    it.each(PAIRS)("%s gives %s", (m, f) => {
        expect(deriveFrom(m).name).toBe(f);
    });

    it.each(EXCEPTIONS)("the book's exception %s / %s is not what the rule makes", (m, f) => {
        expect(deriveFrom(m).name).not.toBe(f);
    });

    it("keeps the male name, its books and the ending as the part's evidence", () => {
        const result = deriveFrom("Brullok");
        expect(firstName(result)).toMatchObject({
            key: "given",
            role: "first name",
            text: "Brullix",
            method: METHOD.DERIVED,
            from: "Brullok",
            rule: "-ok becomes -ix",
            basis: "Sons of Gruumsh (3.5e)",
            sources: [source("Test book")]
        });
        expect(result.published).toBeUndefined();
    });

    it("adds -a to any other ending, and says so", () => {
        expect(firstName(deriveFrom("Grakk"))).toMatchObject({ text: "Grakka", rule: "-a added" });
    });

    // the female names 20 Wild Magic rolls give from these male names and the published female name Neske
    const femaleNamesFrom = (...males) => {
        const gen = orcGenerator({ names: [...males, female("Neske")] });
        const random = seededRandom(3);
        const names = Array.from(
            { length: 20 },
            () => gen.generate({ style: "feminine", expanded: true, random }).name
        );
        return new Set(names);
    };

    it("never derives a name longer than any published one", () => {
        expect(femaleNamesFrom(male("Gruumbarsklor"))).toEqual(new Set(["Neske"]));
    });

    // Chosen: no pair in the book has a male name ending in -a, so none is derived from one
    it("derives nothing from a male name ending in -a", () => {
        expect(femaleNamesFrom(male("Kra"), male("Ugra"))).toEqual(new Set(["Neske"]));
    });

    it("derives nothing from an English (Common-form) name", () => {
        expect(femaleNamesFrom(male("Graytooth", { form: "common" }))).toEqual(new Set(["Neske"]));
    });

    it("never derives a name the books print, which stays published", () => {
        const fregwa = female("Fregwa", { sources: [source("Sons of Gruumsh (3.5e)")] });
        const gen = orcGenerator({ names: [male("Freg"), fregwa] });
        const random = seededRandom(3);
        const firstNames = Array.from({ length: 20 }, () =>
            firstName(gen.generate({ style: "feminine", expanded: true, random }))
        );
        expect(new Set(firstNames.map((p) => [p.text, p.method].join(" ")))).toEqual(
            new Set([`Fregwa ${METHOD.PUBLISHED}`])
        );
    });

    // "Skalagarna" is long (4 syllables); a long name is kept at the roll's chance, as a built one is
    it("keeps a long derived name only at the roll's long-name chance", () => {
        const { longKeep } = ORC_LINEAGE_RULES[ORC].spelling;
        const roll = (keepDraw) =>
            orcGenerator({ names: [male("Skalagar"), female("Neske")] }).generate({
                style: "feminine",
                expanded: true,
                random: fixedRandom(0, 0, 0, keepDraw, 0.5, 0.5, 0)
            });
        expect(roll(longKeep - 0.01).name).toBe("Skalagarna");
        expect(roll(longKeep).name).toBe("Neske");
    });
});

// the limits are measured from the published names in lineages.test.js
describe("built names stay within the range of published orc names", () => {
    // an opening and an ending of the given lengths, cut from made-up names, joined at one consonant
    const buildOf = (opening, ending) => {
        const { split, names } = cutFrom({
            openings: [{ text: opening, from: ["Qx"] }],
            endings: [{ text: ending, sex: "male", from: ["Qy"] }]
        });
        const gen = orcGenerator({ names, split: { given: split } });
        // every roll chooses to build, so a refused build leaves no name to give
        try {
            return gen.generate({ style: "masculine", expanded: true, random: fixedRandom(0, 0, 0, NO_SECOND) }).name;
        } catch {
            return null;
        }
    };

    it("draws an ending only among those that join the opening, so a build is not wasted", () => {
        const { split, names } = cutWithAnUnjoinableEnding();
        const gen = orcGenerator({ names, split: { given: split } });
        const { built, share } = rollBuilt(gen, (r) => firstName(r).method === METHOD.SPLIT);
        expect(new Set(built.map(givenText))).toEqual(new Set(["Borak"]));
        // half of rolls build (BUILT_NAME_SHARE); a blind draw would have lost half of those to the bad join
        expect(share).toBeGreaterThan(0.4);
    });

    it("rolls a refused build again, as elf names are, instead of giving a published name in its place", () => {
        const { split, names } = cutWithTooLongOpenings();
        const gen = orcGenerator({ names, split: { given: split } });
        const { built, share } = rollBuilt(gen, (r) => firstName(r).method === METHOD.SPLIT, 2000);
        expect(built.every((r) => givenText(r).length === 5)).toBe(true);
        // half of rolls choose to build and half of builds are refused: a third of names built when a refused roll is
        // rolled again, a quarter if a published name took its place
        expect(share).toBeGreaterThan(0.3);
        expect(share).toBeLessThan(0.37);
    });

    it("keeps a built name of the longest published length and refuses a longer one", () => {
        expect(buildOf("grubbo", "rashka")).toBe("Grubborashka");
        expect(buildOf("grubboa", "rashka")).toBeNull();
    });

    it("keeps a built name of the most published syllables and refuses more", () => {
        expect(buildOf("aba", "rika")).toBe("Abarika");
        expect(buildOf("abaga", "rika")).toBeNull();
    });
});

describe("the second name: none, a surname or an epithet", () => {
    it("is none on about half of rolls, else a published surname or an epithet as printed", () => {
        const results = sampleOf({ style: "masculine" });
        const kinds = results.map((r) =>
            partOf(r, "surname") ? "surname" : partOf(r, "epithet") ? "epithet" : "none"
        );
        const share = (kind) => kinds.filter((k) => k === kind).length / results.length;
        expect(share("none")).toBeGreaterThan(0.4);
        expect(share("none")).toBeLessThan(0.6);
        expect(share("surname")).toBeGreaterThan(0.15);
        expect(share("epithet")).toBeGreaterThan(0.15);
        for (const result of results) {
            const second = secondName(result);
            if (!second) continue;
            expect((second.key === "surname" ? SURNAMES : EPITHETS).has(second.text), second.text).toBe(true);
            expect(result.name).toBe(`${givenText(result)} ${second.text}`);
        }
    });

    it("gives a kind with no records no share of rolls", () => {
        // with surnames only: none 2, surname 1, so a draw near the top is a surname, not an empty epithet
        const gen = orcGenerator({ names: SMALL.names });
        expect(gen.generate({ style: "masculine", random: fixedRandom(0, 0.9) }).name).toBe("Gorth Dummik");
    });

    it("takes only the words used as epithets", () => {
        const gen = orcGenerator({ ...SMALL, words: [word("the Brutal", "epithet"), word("Gauntlgrym", "place")] });
        const named = gen.generate({ style: "masculine", random: fixedRandom(0, A_SURNAME) });
        expect(gen.getPartTabs(named, "surname")[1].options.map((p) => p.text)).toEqual(["the Brutal"]);
    });

    it("never joins a lineage phrase to the name", () => {
        for (const result of sampleOf({ style: "feminine" })) expect(result.name).not.toMatch(/ (son|daughter) of /);
    });

    it("is added and taken away with one + / - after the name", () => {
        const gen = orcGenerator(SMALL);
        const bare = gen.generate({ style: "masculine", random: fixedRandom(0, NO_SECOND) });
        expect(bare.name).toBe("Gorth");
        expect(gen.getStructureControls(bare, new Set(), { random: seededRandom(1) })).toEqual([
            {
                control: SECOND,
                on: false,
                analytics: "second_name",
                addLabel: "Add a surname or epithet",
                removeLabel: "Remove the surname or epithet"
            }
        ]);
        const added = gen.generateStructureChange(bare, SECOND, { random: fixedRandom(0) });
        expect(added.name).toBe("Gorth Dummik");
        expect(gen.getStructureControls(added, new Set(), { random: seededRandom(1) }).map((c) => c.on)).toEqual([
            true
        ]);
        expect(gen.generateStructureChange(added, SECOND, { random: seededRandom(1) }).name).toBe("Gorth");
    });

    it("is not taken away while it is locked", () => {
        const gen = orcGenerator(SMALL);
        const named = gen.generate({ style: "masculine", random: fixedRandom(0, A_SURNAME) });
        expect(named.name).toBe("Gorth Dummik");
        expect(gen.getStructureControls(named, new Set(["surname"]), { random: seededRandom(1) })).toEqual([]);
        expect(
            gen.generateStructureChange(named, SECOND, { locked: new Set(["surname"]), random: seededRandom(1) })
        ).toBeNull();
    });

    it("offers nothing to add when the data has no surname or epithet", () => {
        const gen = orcGenerator({ names: [male("Gorth")] });
        const bare = gen.generate({ style: "masculine", random: fixedRandom(0) });
        expect(gen.getStructureControls(bare, new Set(), { random: seededRandom(1) })).toEqual([]);
    });
});

describe("an epithet whose words name a sex", () => {
    const BOY = "the Boy Who Speaks to Lightning";
    const SEXED = { ...SMALL, words: [word("the Brutal", "epithet"), { ...word(BOY, "epithet"), sex: "male" }] };
    const epithetsOffered = (gen, style) => {
        const named = gen.generate({ style, random: fixedRandom(0, A_SURNAME) });
        return gen.getPartTabs(named, "surname")[1].options.map((p) => p.text);
    };

    it("is in the data with its sex, and every other epithet has none", () => {
        expect(data.words.filter((w) => w.sex)).toEqual([expect.objectContaining({ text: BOY, sex: "male" })]);
    });

    it("joins only names of that sex, while an epithet with no sex joins any name", () => {
        const gen = orcGenerator(SEXED);
        expect(epithetsOffered(gen, "masculine")).toEqual(["the Brutal", BOY]);
        expect(epithetsOffered(gen, "feminine")).toEqual(["the Brutal"]);
        expect(epithetsOffered(gen, "neutral")).toEqual(["the Brutal"]);
    });

    it("joins any name when it is recorded for both sexes", () => {
        const gen = orcGenerator({
            ...SMALL,
            words: [word("the Brutal", "epithet"), { ...word("the Twin", "epithet"), sex: "unisex" }]
        });
        for (const style of ["masculine", "feminine", "neutral"])
            expect(epithetsOffered(gen, style), style).toEqual(["the Brutal", "the Twin"]);
    });

    it.each(["feminine", "neutral"])("%s: is never rolled, added or offered in the picker", (style) => {
        const gen = orcGenerator(SEXED);
        const random = seededRandom(5);
        for (let i = 0; i < SAMPLE; i++) {
            const result = gen.generate({ style, random });
            expect(result.name).not.toContain(BOY);
            const added = gen.generateStructureChange(
                gen.generateStructureChange(result, SECOND, { random }) || result,
                SECOND,
                {
                    random
                }
            );
            expect(added?.name ?? "").not.toContain(BOY);
        }
        const named = gen.generate({ style, random: fixedRandom(0, 0.99) });
        expect(gen.optionsFor(named, "epithet").map((p) => p.text)).not.toContain(BOY);
    });
});

describe("the second name's picker tabs, Surname and Epithet", () => {
    // rolled in each test: a roll that throws while the file is collected fails every test in it
    const setUp = () => {
        const gen = orcGenerator(SMALL);
        return { gen, named: gen.generate({ style: "masculine", random: fixedRandom(0, A_SURNAME) }) };
    };

    it("offers each kind's own published records", () => {
        const { gen, named } = setUp();
        const tabs = gen.getPartTabs(named, "surname");
        expect(tabs.map(({ kind, label, isCurrent }) => ({ kind, label, isCurrent }))).toEqual([
            { kind: "surname", label: "Surname", isCurrent: true },
            { kind: "epithet", label: "Epithet", isCurrent: undefined }
        ]);
        expect(tabs.map((tab) => tab.options.map((p) => p.text))).toEqual([["Dummik"], ["the Brutal", "One-Tusk"]]);
        // an epithet is printed in English
        expect(tabs.map((tab) => tab.options.map((p) => p.form))).toEqual([["orcish"], ["common", "common"]]);
    });

    it("keeps a saved name's kind as a tab when that kind has no records left, so it can switch", () => {
        const { named } = setUp();
        const withoutSurnames = orcGenerator({ names: [male("Gorth")], words: SMALL.words });
        const tabs = withoutSurnames.getPartTabs(named, "surname");
        expect(tabs.map(({ kind, isCurrent }) => ({ kind, isCurrent }))).toEqual([
            { kind: "surname", isCurrent: true },
            { kind: "epithet", isCurrent: undefined }
        ]);
        expect(tabs[1].options.map((p) => p.text)).toEqual(["the Brutal", "One-Tusk"]);
    });

    it("switches the kind and keeps the first name", () => {
        const { gen, named } = setUp();
        const [, epithets] = gen.getPartTabs(named, "surname");
        const switched = gen.generateKindChange(named, "surname", epithets.options[0], { random: seededRandom(1) });
        expect(switched.name).toBe("Gorth the Brutal");
        expect(partOf(switched, "given")).toEqual(partOf(named, "given"));
        expect(gen.getPartTabs(switched, "epithet").map((t) => t.isCurrent)).toEqual([undefined, true]);
    });

    it("offers no other kind while the part is locked", () => {
        const { gen, named } = setUp();
        const [, epithets] = gen.getPartTabs(named, "surname", new Set(["surname"]));
        expect(epithets.options).toEqual([]);
    });

    it("has no tabs for the first name without Wild Magic, nor for a kind with nothing to switch to", () => {
        const { gen, named } = setUp();
        expect(gen.getPartTabs(named, "given")).toEqual([]);
        const onlySurnames = orcGenerator({ names: SMALL.names });
        const result = onlySurnames.generate({ style: "masculine", random: fixedRandom(0, A_SURNAME) });
        expect(onlySurnames.getPartTabs(result, "surname")).toEqual([]);
    });
});

describe("the first name's picker tabs with Wild Magic, Published and Constructed", () => {
    const WILD = { expanded: true, random: seededRandom(1) };
    const withOpenings = (more) => {
        const { split, names } = cutWithTooLongOpenings();
        return orcGenerator({ names, split: { given: split }, ...more });
    };
    const setUp = () => {
        const gen = withOpenings();
        return { gen, named: gen.generate({ style: "masculine", random: seededRandom(1) }) };
    };
    const texts = (tab) => tab.options.map((p) => p.text);

    it("offers the published names and every opening that can build a name", () => {
        const { gen, named } = setUp();
        const [published, constructed] = gen.getPartTabs(named, "given", new Set(), WILD);
        expect([published, constructed].map(({ kind, label, isCurrent }) => ({ kind, label, isCurrent }))).toEqual([
            { kind: "published", label: "Published", isCurrent: true },
            { kind: "constructed", label: "Constructed", isCurrent: undefined }
        ]);
        expect(texts(published)).toEqual(gen.optionsFor(named, "given").map((p) => p.text));
        // the long openings build past the longest published name
        expect(texts(constructed)).toEqual(["ba", "bo", "da", "do", "ga", "go", "ka", "ko", "ma", "mo"]);
    });

    it("builds from the opening chosen, and a built name switches back to a published one", () => {
        const { gen, named } = setUp();
        const [, constructed] = gen.getPartTabs(named, "given", new Set(), WILD);
        const built = gen.generateKindChange(named, "given", constructed.options[2], WILD);
        expect(built.name).toBe("Darak");
        expect(partOf(built, "g0")).toEqual(constructed.options[2]);
        const [published, own] = gen.getPartTabs(built, "g1", new Set(), WILD);
        expect(own.isCurrent).toBe(true);
        expect(texts(published)).toEqual(gen.optionsFor(named, "given").map((p) => p.text));
        const back = gen.generateKindChange(built, "g1", published.options[0], WILD);
        expect(back.parts).toEqual([published.options[0]]);
    });

    it("keeps the second name through a switch", () => {
        const small = withOpenings({ words: SMALL.words });
        const withEpithet = small.generate({ style: "masculine", random: fixedRandom(0, 0.9) });
        const [, constructed] = small.getPartTabs(withEpithet, "given", new Set(), WILD);
        const built = small.generateKindChange(withEpithet, "given", constructed.options[0], WILD);
        expect(secondName(built)).toEqual(secondName(withEpithet));
    });

    it("lists a derived name's choices, derived names included, under Published", () => {
        const real = createGeneratorFor(readSpeciesData())(ORC);
        const random = seededRandom(4);
        const derived = Array.from({ length: SAMPLE }, () =>
            real.generate({ style: "feminine", expanded: true, random })
        ).find((r) => firstName(r).method === METHOD.DERIVED);
        const [published, constructed] = real.getPartTabs(derived, "given", new Set(), WILD);
        expect(published.options).toEqual(real.optionsFor(derived, "given"));
        expect(published.options.some((p) => p.method === METHOD.DERIVED)).toBe(true);
        expect(constructed.options.length).toBeGreaterThan(0);
    });

    it("lists a derived name's choices as the published names, then the derived ones, none twice", () => {
        const fregwa = female("Fregwa", { sources: [source("Sons of Gruumsh (3.5e)")] });
        const fixture = orcGenerator({ names: [male("Freg"), male("Brullok"), fregwa] });
        const derived = fixture.generate({ style: "feminine", expanded: true, random: DERIVE });
        expect(fixture.optionsFor(derived, "given").map((p) => [p.text, p.method])).toEqual([
            ["Fregwa", METHOD.PUBLISHED],
            ["Brullix", METHOD.DERIVED]
        ]);
    });

    it("offers nothing on the other tab while switching would drop a locked part", () => {
        const { gen, named } = setUp();
        const [, constructed] = gen.getPartTabs(named, "given", new Set(["given"]), WILD);
        expect(constructed.options).toEqual([]);
        const built = gen.generateKindChange(
            named,
            "given",
            gen.getPartTabs(named, "given", new Set(), WILD)[1].options[0],
            WILD
        );
        expect(gen.getPartTabs(built, "g1", new Set(["g0"]), WILD)[0].options).toEqual([]);
    });

    it("has no first-name tabs without Wild Magic, or with no split components to build from", () => {
        const { gen, named } = setUp();
        expect(gen.getPartTabs(named, "given", new Set(), { random: seededRandom(1) })).toEqual([]);
        const small = orcGenerator(SMALL);
        const plain = small.generate({ style: "masculine", random: fixedRandom(0, NO_SECOND) });
        expect(small.getPartTabs(plain, "given", new Set(), WILD)).toEqual([]);
    });
});

describe("locks and pickers", () => {
    it("keeps each locked part in its place through rolls", () => {
        const gen = createGeneratorFor(readSpeciesData())(ORC);
        const random = seededRandom(5);
        let checked = 0;
        for (let i = 0; i < SAMPLE; i++) {
            const result = gen.generate({ style: "feminine", expanded: true, random });
            for (const part of result.parts.filter((p) => p.role !== "space")) {
                const locks = getLocks(result, new Set([part.key]));
                const again = gen.generate({ style: "feminine", expanded: true, locks, random });
                expect(partOf(again, part.key), `${result.name}: ${part.key}`).toEqual(part);
                checked++;
            }
        }
        expect(checked).toBeGreaterThan(SAMPLE);
    });

    it("changes one part from its picker and keeps the others", () => {
        const gen = orcGenerator(SMALL);
        const named = gen.generate({ style: "masculine", random: fixedRandom(0, A_SURNAME) });
        const [agar] = gen.optionsFor({ ...named, sex: "neutral" }, "given");
        expect(agar.text).toBe("Agar");
        expect(gen.generatePartChange(named, "given", agar).name).toBe("Agar Dummik");
    });

    it("changes a split component from its picker, joined by the same rule as a roll", () => {
        const gen = createGeneratorFor(readSpeciesData())(ORC);
        const random = seededRandom(9);
        const built = Array.from({ length: SAMPLE }, () =>
            gen.generate({ style: "masculine", expanded: true, random })
        ).find((r) => partOf(r, "g1"));
        const options = gen.optionsFor(built, "g1");
        expect(options.length).toBeGreaterThan(1);
        expect(new Set(options.map((o) => o.kind))).toEqual(new Set(["suffix"]));
        for (const option of options.slice(0, 20)) {
            const changed = gen.generatePartChange(built, "g1", option);
            expect(partOf(changed, "g0")).toEqual(partOf(built, "g0"));
            expect(changed.name).not.toContain("'");
        }
    });
});

describe("contradictory inputs and empty pools", () => {
    it("refuses a lock of a part orc names do not have", () => {
        const gen = orcGenerator(SMALL);
        const clan = { key: "clan", role: "clan name", text: "Ironfist" };
        expect(() => gen.generate({ style: "masculine", locks: { clan }, random: seededRandom(1) })).toThrow(/Unlock/);
    });

    it("offers no choices or tabs for a part it does not hold or one with no picker", () => {
        const { split, names } = cutWithTooLongOpenings();
        const gen = orcGenerator({ names: [...names, ...SMALL.names], split: { given: split } });
        // built from the first opening and ending, then a surname (with no epithets: none 2, surname 1)
        const built = gen.generate({ style: "masculine", expanded: true, random: fixedRandom(0, 0, 0, 0.9) });
        expect(built.name).toBe("Barak Dummik");
        const space = built.parts.find((p) => p.role === "space");
        for (const key of ["nothing", space.key, "epithet", "given"])
            expect(gen.optionsFor(built, key), key).toEqual([]);
        expect(gen.getPartTabs(built, "nothing", new Set(), { expanded: true })).toEqual([]);
    });

    it("says so instead of returning a name when the sex's pool is empty", () => {
        const gen = orcGenerator({ names: [male("Gorth")] });
        expect(() => gen.generate({ style: "feminine", random: seededRandom(1) })).toThrow(
            /Could not make an orc name/
        );
    });

    it("uses a published name when Wild Magic has no split components", () => {
        const gen = orcGenerator({ names: [male("Gorth")] });
        expect(gen.generate({ style: "masculine", expanded: true, random: seededRandom(1) }).name).toBe("Gorth");
    });
});
