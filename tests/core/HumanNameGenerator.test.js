import { describe, expect, it } from "vitest";
import { createGeneratorFor } from "../../js/core/generators.js";
import { HUMAN_LINEAGE_RULES } from "../../js/core/humanLineages.js";
import { HumanNameGenerator } from "../../js/core/HumanNameGenerator.js";
import { PeoplesFirstNames } from "../../js/core/PeoplesFirstNames.js";
import { getLocks, NAME_STRUCTURE_CONTROL } from "../../js/core/nameEditing.js";
import { givenPartsOf, isLockableWord, METHOD, phraseWordKey, SECTION } from "../../js/core/nameParts.js";
import { SPECIES } from "../../js/core/species.js";
import { cutPublishedNames } from "../../js/core/splitComponents.js";
import {
    expectFirstNames,
    firstNamePoolsByStyle,
    publishedName,
    readLineageData,
    readSpeciesData,
    stylesOf
} from "../helpers/nameData.js";
import { fixedRandom, seededRandom } from "../helpers/random.js";

const { OPTIONAL_PART, OPTIONAL_PART_BEFORE_FAMILY } = NAME_STRUCTURE_CONTROL;
const LINEAGES = SPECIES.human.lineages.map((l) => l.value);
const PEOPLES = LINEAGES.filter((lineage) => lineage !== "faerunian");
const SURNAMELESS = ["bedine", "ulutiun"];
const SAMPLE = 400;

const generatorFor = createGeneratorFor(readSpeciesData());
const sampleOf = (lineage, options = {}, count = SAMPLE) => {
    const random = seededRandom(17);
    return Array.from({ length: count }, (_, i) =>
        generatorFor(lineage).generate({ style: stylesOf(lineage)[i % stylesOf(lineage).length], random, ...options })
    );
};
const partOf = (result, key) => result.parts.find((p) => p.key === key);
const firstNameOf = (result) => {
    const text = givenPartsOf(result)
        .map((p) => p.text)
        .join("");
    const at = result.name.toLowerCase().indexOf(text.toLowerCase());
    return result.name.slice(at, at + text.length);
};
const peoplesOf = (lineage) => {
    const peoples = new Map();
    for (const name of readLineageData(lineage).names.filter((n) => n.type === "given"))
        peoples.set(name.text, [...(peoples.get(name.text) ?? []), ...name.peoples]);
    return peoples;
};
const isBuilt = (result) => Boolean(result.shape);
const texts = (lineage, type) =>
    new Set(
        readLineageData(lineage)
            .names.filter((n) => n.type === type)
            .map((n) => n.text)
    );

describe("which names each lineage draws", () => {
    it.each(LINEAGES)("%s: by default a published first name of the sex, and a published family name", (lineage) => {
        const pools = firstNamePoolsByStyle(readLineageData(lineage).names);
        const families = texts(lineage, "family");
        for (const style of stylesOf(lineage)) {
            const results = sampleOf(lineage, { style }, 100);
            expectFirstNames(results, pools[style], (result) => partOf(result, "given"));
            for (const result of results.filter((r) => partOf(r, "family")))
                expect(families.has(partOf(result, "family").text), result.name).toBe(true);
        }
    });

    it("draws a Faerûnian name only from names no source ties to a people of its own", () => {
        const { names } = readLineageData("faerunian");
        expect(names.every((n) => n.lineages.join() === "faerunian")).toBe(true);
        const drawn = [...sampleOf("faerunian"), ...sampleOf("faerunian", { expanded: true })];
        const known = new Set(names.map((n) => n.text));
        for (const result of drawn)
            for (const part of result.parts.filter((p) => p.sources))
                for (const text of part.from ?? [part.text]) expect(known.has(text), result.name).toBe(true);
    });

    it.each(PEOPLES)("%s: never draws a name recorded only for Faerûnian humans or another lineage", (lineage) => {
        expect(readLineageData(lineage).names.every((n) => n.lineages.join() === lineage)).toBe(true);
    });

    it("lets a first name and a family name come from different peoples of one lineage", () => {
        const familyPeoples = new Map(
            readLineageData("illuskan")
                .names.filter((n) => n.type === "family")
                .map((n) => [n.text, n.peoples])
        );
        const givenPeoples = peoplesOf("illuskan");
        const mixed = sampleOf("illuskan").some(
            (r) => givenPeoples.get(firstNameOf(r)).join() !== familyPeoples.get(partOf(r, "family").text).join()
        );
        expect(mixed).toBe(true);
    });

    it("draws Wulfgar for both peoples a book gives him to", () => {
        for (const lineage of ["uthgardt", "reghed"])
            expect(texts(lineage, "given").has("Wulfgar"), lineage).toBe(true);
    });

    it("never gives an Uthgardt a tribe's name for a family name", () => {
        const families = texts("uthgardt", "family");
        for (const tribe of ["Black Lion", "Elk", "Griffon", "Sky Pony", "Thunderbeast"])
            expect(families.has(tribe), tribe).toBe(false);
        expect(families.has("Bonesnapper")).toBe(true);
    });

    it("lists a name two peoples of a lineage share once, with the books of both", () => {
        const [result] = sampleOf("rashemi", { style: "feminine" });
        const offered = generatorFor("rashemi").optionsFor(result, "given");
        const navarra = offered.filter((o) => o.text === "Navarra");
        const { names, sources } = readLineageData("rashemi");
        const records = names.filter((n) => n.text === "Navarra" && n.type === "given");
        expect(records.length).toBe(2);
        expect(navarra).toHaveLength(1);
        const cited = new Set(records.flatMap((n) => n.sources));
        expect(navarra[0].sources).toEqual(sources.filter((source) => cited.has(source)));
    });
});

describe("hasSmallPool: whether the published names alone will repeat often", () => {
    it("is true for Ulutiuns, whose published names are few, and false for Faerûnian humans", () => {
        for (const style of ["feminine", "masculine"]) {
            expect(generatorFor("ulutiun").hasSmallPool(style), style).toBe(true);
            expect(generatorFor("faerunian").hasSmallPool(style), style).toBe(false);
        }
    });
});

describe("with Wild Magic", () => {
    it.each(LINEAGES)("%s: builds about half of first names, for every gender", (lineage) => {
        for (const style of stylesOf(lineage)) {
            const share = sampleOf(lineage, { style, expanded: true }).filter(isBuilt).length / SAMPLE;
            expect(share, style).toBeGreaterThan(0.3);
            // a published name just rolled is refused, which a people with few and no surnames meets most
            expect(share, style).toBeLessThan(SURNAMELESS.includes(lineage) ? 0.7 : 0.6);
        }
    });

    it.each(LINEAGES)("%s: builds each first name from one people's names only", (lineage) => {
        const peoples = peoplesOf(lineage);
        const groups = HUMAN_LINEAGE_RULES[lineage].peoples;
        const built = sampleOf(lineage, { expanded: true }, 900).filter(isBuilt);
        expect(built.length).toBeGreaterThan(200);
        for (const result of built) {
            const used = givenPartsOf(result).flatMap((p) => p.from ?? []);
            const shared = groups.filter((group) =>
                used.every((name) => peoples.get(name).some((people) => group.includes(people)))
            );
            expect(shared.length, `${result.name} from ${used}`).toBeGreaterThan(0);
        }
    });

    it("does not cut an English name, so no built name holds part of one", () => {
        const built = sampleOf("faerunian", { expanded: true }, 3000).filter(isBuilt);
        const used = new Set(built.flatMap((r) => givenPartsOf(r).flatMap((p) => p.from ?? [])));
        for (const name of ["Westsword", "Hawkguard", "Boneblaster", "Blackwill"]) expect(used.has(name)).toBe(false);
        const { form } = readLineageData("faerunian").names.find((n) => n.text === "Westsword");
        expect(form).toBe("common");
    });

    it("counts Chondathan and Tethyrian as one people, Durpari and Imaskari as another, and every other people as its own", () => {
        const groups = Object.values(HUMAN_LINEAGE_RULES).flatMap((rules) => rules.peoples);
        expect(groups.filter((group) => group.length > 1)).toEqual([
            ["chondathan", "tethyrian"],
            ["durpari", "imaskari"]
        ]);
        expect(new Set(groups.flat())).toEqual(new Set(Object.keys(SPECIES.human.lineageWords)));
    });

    it("keeps to the first component's people when the other component is changed or offered", () => {
        const gen = generatorFor("mulan");
        const peoples = peoplesOf("mulan");
        for (const result of sampleOf("mulan", { expanded: true, style: "masculine" }, 60).filter(isBuilt)) {
            const [first] = givenPartsOf(result);
            const own = new Set(first.from.flatMap((name) => peoples.get(name)));
            for (const option of gen.optionsFor(result, "g1"))
                expect(option.from.some((name) => peoples.get(name).some((p) => own.has(p)))).toBe(true);
        }
    });

    it("lists every people's openings in the Constructed tab, each text once", () => {
        const gen = generatorFor("mulan");
        const [result] = sampleOf("mulan", { style: "masculine" }, 1);
        const tabs = gen.getPartTabs(result, "given", new Set(), { expanded: true });
        const { options } = tabs.find((t) => t.kind === "constructed");
        const peoples = peoplesOf("mulan");
        expect(new Set(options.map((o) => o.text)).size).toBe(options.length);
        const used = new Set(options.flatMap((o) => o.from.flatMap((name) => peoples.get(name))));
        expect(used).toEqual(new Set(["mulan", "chessentan", "untheric"]));
    });

    it("marks a built name that matches a published one of any people of the lineage", () => {
        const published = texts("illuskan", "given");
        const built = sampleOf("illuskan", { expanded: true }, 3000).filter(isBuilt);
        const matching = built.filter((r) => published.has(firstNameOf(r)));
        expect(matching.length).toBeGreaterThan(0);
        for (const result of built)
            expect(Boolean(result.published), result.name).toBe(published.has(firstNameOf(result)));
    });
});

describe("the family name", () => {
    const shareWith = (results) => results.filter((r) => partOf(r, "family")).length / results.length;

    it.each(LINEAGES.filter((lineage) => ![...SURNAMELESS, "chultan", "mulan", "uthgardt"].includes(lineage)))(
        "%s: every roll gives one",
        (lineage) => {
            expect(shareWith(sampleOf(lineage))).toBe(1);
        }
    );

    it("gives about 1 in 10 Untheric first names one, and every other Mulan first name", () => {
        const peoples = peoplesOf("mulan");
        const results = sampleOf("mulan", {}, 6000);
        const isUntheric = (r) => peoples.get(firstNameOf(r)).join() === "untheric";
        const untheric = results.filter(isUntheric);
        expect(untheric.length).toBeGreaterThan(400);
        expect(shareWith(untheric)).toBeGreaterThan(0.06);
        expect(shareWith(untheric)).toBeLessThan(0.14);
        expect(shareWith(results.filter((r) => !isUntheric(r)))).toBe(1);
    });

    it("holds a built Untheric first name to the same share", () => {
        const peoples = peoplesOf("mulan");
        const untheric = sampleOf("mulan", { expanded: true }, 6000).filter(
            (r) =>
                isBuilt(r) &&
                givenPartsOf(r)
                    .flatMap((p) => p.from)
                    .every((name) => peoples.get(name).join() === "untheric")
        );
        expect(untheric.length).toBeGreaterThan(100);
        expect(shareWith(untheric)).toBeLessThan(0.2);
    });

    it.each(SURNAMELESS)("gives a %s name none, and none can be added: the people has no surnames", (lineage) => {
        const results = [...sampleOf(lineage), ...sampleOf(lineage, { expanded: true })];
        expect(shareWith(results)).toBe(0);
        expect(texts(lineage, "family").size).toBe(0);
        expect(generatorFor(lineage).getStructureControls(results[0])).toEqual([]);
    });

    it.each([
        ["3 in 10 Chultan", "chultan", 0.3],
        ["half of Uthgardt", "uthgardt", 0.5]
    ])("gives about %s names one, and lets one be added to the rest", (_share, lineage, share) => {
        const results = sampleOf(lineage, {}, 2000);
        expect(shareWith(results)).toBeGreaterThan(share - 0.05);
        expect(shareWith(results)).toBeLessThan(share + 0.05);
        const bare = results.find((r) => !partOf(r, "family"));
        const [control] = generatorFor(lineage).getStructureControls(bare, new Set(), {
            random: seededRandom(5)
        });
        expect([control.control, control.on]).toEqual([OPTIONAL_PART, false]);
    });

    it("keeps a locked family name on an Untheric first name", () => {
        const start = sampleOf("mulan", {}, 50).find((r) => partOf(r, "family"));
        const locks = getLocks(start, new Set(["family"]));
        for (const result of sampleOf("mulan", { locks }, 200))
            expect(partOf(result, "family").text).toBe(partOf(start, "family").text);
    });

    it("is taken away and added with the - and + at the end, and stays while locked", () => {
        const gen = generatorFor("damaran");
        const random = seededRandom(3);
        const [full] = sampleOf("damaran", { style: "feminine" }, 1);
        const controls = (result, locked) => gen.getStructureControls(result, locked, { random });
        expect(controls(full)).toEqual([
            {
                control: OPTIONAL_PART,
                on: true,
                analytics: "family_name",
                addLabel: "Add a family name",
                removeLabel: "Remove the family name"
            }
        ]);
        const bare = gen.generateStructureChange(full, OPTIONAL_PART, { random });
        expect(bare.name).toBe(firstNameOf(full));
        expect(bare.parts).toEqual(givenPartsOf(full));
        const again = gen.generateStructureChange(bare, OPTIONAL_PART, { random });
        expect(texts("damaran", "family").has(partOf(again, "family").text)).toBe(true);
        expect(controls(full, new Set(["family"]))).toEqual([]);
    });
});

describe("Shou names", () => {
    it("put the family name first, always, with nothing to add or take away", () => {
        for (const result of [...sampleOf("shou"), ...sampleOf("shou", { expanded: true })]) {
            expect(result.parts[0].key, result.name).toBe("family");
            expect(result.name.startsWith(`${result.parts[0].text} `)).toBe(true);
        }
        const [result] = sampleOf("shou", {}, 1);
        expect(generatorFor("shou").getStructureControls(result)).toEqual([]);
    });

    it("build a first name of two different one-syllable words, each the word of a published name", () => {
        const words = new Set([...texts("shou", "given")].flatMap((name) => name.toLowerCase().split(/[ -]/)));
        const built = sampleOf("shou", { expanded: true }, 900).filter(isBuilt);
        for (const result of built) {
            const [first, space, second] = givenPartsOf(result);
            expect([space.role, first.method, second.method]).toEqual(["space", METHOD.SPLIT, METHOD.SPLIT]);
            expect([first.role, second.role]).toEqual(["first word", "second word"]);
            expect(words.has(first.text) && words.has(second.text), result.name).toBe(true);
            expect(first.text, result.name).not.toBe(second.text);
            expect(result.name).toMatch(/^\S+ \p{Lu}\S* \p{Lu}\S*$/u);
        }
    });

    it("end a built name in a word of a name of its sex", () => {
        const sexes = new Map(
            readLineageData("shou")
                .names.filter((n) => n.type === "given")
                .map((n) => [n.text, n.sex])
        );
        const allowed = {
            feminine: ["female", "unisex"],
            masculine: ["male", "unisex"]
        };
        for (const style of stylesOf("shou"))
            for (const result of sampleOf("shou", { style, expanded: true }).filter(isBuilt))
                for (const name of givenPartsOf(result)[2].from)
                    expect(allowed[style], `${result.name}, ${name}`).toContain(sexes.get(name));
    });
});

describe("locks a lineage's names cannot have", () => {
    const lockOf = (lineage, key, style = "feminine") => {
        const part = partOf(
            sampleOf(lineage, { style }, 100).find((r) => partOf(r, key)),
            key
        );
        return { [key]: part };
    };

    it.each([
        ["a parent's name on a Turami one", "turami", () => lockOf("calishite", "parent")],
        ["a family name on a Bedine one", "bedine", () => lockOf("turami", "family")]
    ])("refuses %s", (_what, lineage, locks) => {
        expect(() => generatorFor(lineage).generate({ style: "feminine", locks: locks() })).toThrow(
            "Human names have no such part"
        );
    });

    it("refuses a unisex name, saying which genders there are", () => {
        expect(() =>
            generatorFor("calishite").generate({ style: "unisex", locks: lockOf("calishite", "parent") })
        ).toThrow("Human names are female or male");
    });
});

describe("Calishite names", () => {
    const sexOf = new Map(
        readLineageData("calishite")
            .names.filter((n) => n.type === "given")
            .map((n) => [n.text, n.sex])
    );
    const wordsOf = (result) => result.parts.filter((p) => p.role === "phrase word").map((p) => p.text);

    it("about 1 in 4 female or male names gives the parent and the family's particle, in the book's order", () => {
        for (const [style, particle, sex] of [
            ["feminine", "yr", "female"],
            ["masculine", "yn", "male"]
        ]) {
            const results = sampleOf("calishite", { style }, 1200);
            const full = results.filter((r) => partOf(r, "parent"));
            expect(full.length / results.length).toBeGreaterThan(0.2);
            expect(full.length / results.length).toBeLessThan(0.3);
            for (const result of full) {
                const [own, family] = [firstNameOf(result), partOf(result, "family").text];
                const parent = partOf(result, "parent");
                expect(result.name).toMatch(new RegExp(`^${own} ${particle} ${parent.text} (el|al) ${family}$`));
                expect(parent.section).toBe(SECTION.PHRASE);
                expect([sex, "unisex"], result.name).toContain(sexOf.get(parent.text));
                expect(parent.text).not.toBe(own);
            }
            expect(new Set(full.map((r) => wordsOf(r)[1]))).toEqual(new Set(["el", "al"]));
            expect(full.some((r) => sexOf.get(partOf(r, "parent").text) === sex)).toBe(true);
        }
    });

    it("never offers the parent's name for the first name, on either picker tab", () => {
        const built = sampleOf("calishite", { expanded: true }).filter((r) => isBuilt(r) && partOf(r, "parent"));
        expect(built.length).toBeGreaterThan(10);
        for (const result of built) {
            const tabs = generatorFor("calishite").getPartTabs(result, "g0", new Set(), { expanded: true });
            const published = tabs.find((tab) => tab.kind === "published").options.map((o) => o.text);
            expect(published.length).toBeGreaterThan(0);
            expect(published, result.name).not.toContain(partOf(result, "parent").text);
        }
    });

    it("a plain name has no particle and no parent, and one saved as unisex is offered none", () => {
        const plain = sampleOf("calishite").filter((r) => !partOf(r, "parent"));
        for (const result of plain) expect(wordsOf(result)).toEqual([]);
        const unisex = { ...plain.find((r) => partOf(r, "family")), sex: "unisex" };
        const controls = generatorFor("calishite").getStructureControls(unisex, new Set(), { random: seededRandom(1) });
        expect(controls.map((c) => c.control)).toEqual([OPTIONAL_PART]);
    });

    it("carries each particle's meaning and book, for the sources panel", () => {
        const full = sampleOf("calishite", { style: "masculine" }).find((r) => partOf(r, "parent"));
        const [son, family] = full.parts.filter((p) => p.role === "phrase word");
        expect(son).toMatchObject({ kind: "joint", meaning: "son of" });
        expect(family).toMatchObject({ kind: "joint", meaning: "of the family" });
        expect(son.sources[0].title).toMatch(/Empires of the Shining Sea/);
    });

    it("adds and takes away the parent in front of the family name; the family name stays while there is a parent", () => {
        const gen = generatorFor("calishite");
        const random = seededRandom(8);
        const plain = sampleOf("calishite", { style: "feminine" }).find((r) => !partOf(r, "parent"));
        const on = (result) => gen.getStructureControls(result, new Set(), { random }).map((c) => [c.control, c.on]);
        expect(on(plain)).toEqual([
            [OPTIONAL_PART, true],
            [OPTIONAL_PART_BEFORE_FAMILY, false]
        ]);
        const full = gen.generateStructureChange(plain, OPTIONAL_PART_BEFORE_FAMILY, { random });
        expect(on(full)).toEqual([[OPTIONAL_PART_BEFORE_FAMILY, true]]);
        expect(gen.generateStructureChange(full, OPTIONAL_PART_BEFORE_FAMILY, { random }).name).toBe(plain.name);
        const bare = gen.generateStructureChange(plain, OPTIONAL_PART, { random });
        expect(on(bare)).toEqual([[OPTIONAL_PART, false]]);
    });

    it("keeps the particles when the parent or the family name is changed", () => {
        const gen = generatorFor("calishite");
        for (const full of sampleOf("calishite", { style: "masculine" }).filter((r) => partOf(r, "parent")))
            for (const key of ["parent", "family", "given"]) {
                const other = gen.optionsFor(full, key).find((o) => o.text !== partOf(full, key).text);
                expect(wordsOf(gen.generatePartChange(full, key, other))).toEqual(wordsOf(full));
            }
    });

    it.each([
        ["feminine", "yr"],
        ["masculine", "yn"]
    ])("a locked particle (%s) keeps the whole form, with a new parent, el or al and family", (style, particle) => {
        const gen = generatorFor("calishite");
        const full = sampleOf("calishite", { style }).find((r) => partOf(r, "parent"));
        expect(full.parts.filter(isLockableWord).map((p) => p.text)).toEqual([particle]);
        const locks = getLocks(full, new Set([phraseWordKey("parent")]));
        const random = seededRandom(4);
        const rolled = Array.from({ length: 60 }, () => gen.generate({ style, locks, random }));
        for (const result of rolled) {
            expect(wordsOf(result)[0], result.name).toBe(particle);
            expect(partOf(result, "family"), result.name).toBeDefined();
        }
        expect(new Set(rolled.map((r) => wordsOf(r)[1]))).toEqual(new Set(["el", "al"]));
        expect(new Set(rolled.map((r) => partOf(r, "parent").text)).size).toBeGreaterThan(1);
    });

    it("the - cannot take away a parent whose particle is locked", () => {
        const full = sampleOf("calishite").find((r) => partOf(r, "parent"));
        const locked = new Set([phraseWordKey("parent")]);
        expect(generatorFor("calishite").getStructureControls(full, locked, { random: seededRandom(1) })).toEqual([]);
    });
});

describe("Kozakuran", () => {
    it("puts the family name first in every name", () => {
        for (const result of sampleOf("kozakuran", { expanded: true }, 60)) {
            const family = partOf(result, "family");
            expect(result.parts[0]).toBe(family);
            expect(result.name.startsWith(`${family.text} `), result.name).toBe(true);
        }
    });
});

describe("what a name's parts carry", () => {
    it("gives a name its printed pronunciation, with the book's title", () => {
        const { names } = readLineageData("faerunian");
        const spoken = names.find((n) => n.pronunciation && n.type === "given" && n.sex === "female");
        const [result] = sampleOf("faerunian", { style: "feminine" }, 1);
        const option = generatorFor("faerunian")
            .optionsFor(result, "given")
            .find((o) => o.text === spoken.text);
        expect(option.pronunciation).toBe(spoken.pronunciation);
        expect(spoken.sources.map((s) => s.title)).toContain(option.pronunciationSource);
    });

    it("keeps the printed pronunciation of a published name that Wild Magic builds", () => {
        const spoken = { pronunciation: "AN-ton", pronunciationSource: "Book" };
        const names = [{ ...publishedName("Anton", "given", { sex: "male", peoples: ["turami"] }), ...spoken }];
        const data = { names, split: cutPublishedNames(names), sources: [] };
        const first = new PeoplesFirstNames(data, { peoples: [["turami"]] });
        const built = [
            { key: "g0", kind: "prefix", text: "an", method: "split" },
            { key: "g1", kind: "suffix", text: "ton", method: "split" }
        ];
        expect(first.formatFirstName(built).fields.published).toMatchObject(spoken);
    });

    it("offers a component any of its peoples can join, though another people's cannot", () => {
        const rashemi = generatorFor("rashemi");
        const random = seededRandom(7);
        const candidatesOfEvery = (result, key) =>
            rashemi.firstNames.groups.flatMap(({ firstNames }) => firstNames.getSlotCandidates(result, key));
        const missing = [];
        for (let i = 0; i < 400; i++) {
            const result = rashemi.generate({ style: i % 2 ? "feminine" : "masculine", expanded: true, random });
            for (const { key } of result.parts.filter((p) => rashemi.firstNames.isBuiltKey(p.key))) {
                const offered = new Set(rashemi.optionsFor(result, key).map((o) => o.text));
                const refused = candidatesOfEvery(result, key).filter((c) => !offered.has(c.text));
                const joinable = refused.filter((c) => rashemi.generatePartChange(result, key, c));
                missing.push(...joinable.map((c) => `${result.name}: ${c.text}`));
            }
        }
        expect(missing).toEqual([]);
    });

    const given = (text, peoples) => publishedName(text, "given", { sex: "male", peoples });
    const firstNamesOf = (names) =>
        new PeoplesFirstNames(
            { names, split: cutPublishedNames(names), sources: [] },
            { peoples: [["nar"], ["damaran"]] }
        );

    it("builds a changed component's name in whichever of its peoples can join it", () => {
        // only the second people has a name with "nd" inside it
        const firstNames = firstNamesOf([
            given("Ana", ["nar", "damaran"]),
            given("Tador", ["nar", "damaran"]),
            given("Landor", ["damaran"])
        ]);
        const part = (key, kind, text, from) => ({
            key,
            kind,
            text,
            from,
            method: "split",
            role: kind,
            section: "given"
        });
        const shown = [part("g0", "prefix", "an", ["Ana"]), part("g1", "suffix", "a", ["Ana"])];
        const edited = firstNames.generateChange(shown, "g1", part("g1", "suffix", "dor", ["Tador"]));
        expect(edited?.map((p) => p.text).join("")).toBe("andor");
    });

    it("builds around a saved component whose published name has since left the data", () => {
        const firstNames = firstNamesOf([given("Landor", ["nar"]), given("Tador", ["damaran"])]);
        const saved = (from) => ({ key: "g0", kind: "prefix", text: "lan", from, method: "split", section: "given" });
        const built = (from) =>
            firstNames
                .generate("male", { locks: { g0: saved(from) }, expanded: true, random: seededRandom(1) })
                ?.map((p) => p.text)
                .join("");
        expect(built(["Gone", "Landor"])).toBe("landor");
        expect(firstNames.getPeoplesOf([saved(["Gone"])])).toEqual(["nar", "damaran"]);
    });

    it("offers no choices for a part it does not hold or one with no picker", () => {
        const full = sampleOf("calishite").find((r) => partOf(r, "parent"));
        for (const key of ["nothing", "s1", phraseWordKey("parent")])
            expect(generatorFor("calishite").optionsFor(full, key), key).toEqual([]);
    });

    it("refuses a lock on a part human names do not have", () => {
        const locks = { clan: { key: "clan", text: "Dummik" } };
        expect(() => generatorFor("turami").generate({ style: "feminine", locks })).toThrow(/no such part/);
    });
});

describe("a small made-up set", () => {
    const human = (names, lineage = "turami", words = []) =>
        new HumanNameGenerator({ names, tables: [], words, split: {}, sources: [] }, HUMAN_LINEAGE_RULES[lineage]);
    const name = (text, type, sex, people = "turami") =>
        publishedName(text, type, { sex, form: "human", peoples: [people] });

    it("gives a bare first name when there is no family name to draw", () => {
        const gen = human([name("Anton", "given", "male")]);
        const result = gen.generate({ style: "masculine", random: seededRandom(2) });
        expect(result.name).toBe("Anton");
        expect(gen.getStructureControls(result)).toEqual([]);
    });

    it("fails plainly when no first name has the requested sex", () => {
        const gen = human([name("Anton", "given", "male")]);
        expect(() => gen.generate({ style: "feminine", random: seededRandom(2) })).toThrow(
            "Could not make a human name"
        );
    });

    it("fails plainly when a family-first lineage has no family name: every name there has one", () => {
        const gen = human([name("Mai", "given", "female", "kozakuran")], "kozakuran");
        expect(() => gen.generate({ style: "feminine", random: seededRandom(2) })).toThrow(
            "Could not make a human name"
        );
    });

    describe("a first name two records give", () => {
        const family = name("Tiir", "family");
        const roll = (names, style) => human(names).generate({ style, random: seededRandom(2) }).name;

        it("serves both sexes when the records differ", () => {
            const names = [name("Kim", "given", "female"), name("Kim", "given", "male"), family];
            expect(["feminine", "masculine"].map((style) => roll(names, style))).toEqual(["Kim Tiir", "Kim Tiir"]);
        });

        it("keeps the sex only one of them states", () => {
            const names = [name("Kim", "given"), name("Kim", "given", "female"), family];
            expect(roll(names, "feminine")).toBe("Kim Tiir");
            expect(() => roll(names, "masculine")).toThrow("Could not make");
        });
    });

    // Untheric names take a family name on 1 roll in 10; the draws are the first name, that share, then the family name
    describe("the share of first names a people gives a family name", () => {
        const roll = (peoples, share) => {
            const given = peoples.map((people) => name("Anna", "given", "female", people));
            const gen = human([...given, name("Tiir", "family", undefined, "mulan")], "mulan");
            return gen.generate({ style: "feminine", random: fixedRandom(0, share, 0) }).name;
        };

        it("is taken on a draw under it, and not at it", () => {
            expect(roll(["untheric"], 0.0999)).toBe("Anna Tiir");
            expect(roll(["untheric"], 0.1)).toBe("Anna");
        });

        it("holds a name recorded twice for the people", () => {
            expect(roll(["untheric", "untheric"], 0.5)).toBe("Anna");
        });

        it("is the highest of its peoples' for a name several share", () => {
            expect(roll(["untheric", "mulan"], 0.99)).toBe("Anna Tiir");
            expect(roll(["mulan", "untheric"], 0.99)).toBe("Anna Tiir");
        });
    });

    describe("a Calishite name with a parent", () => {
        const particle = (text) => ({ text, use: "particle", meaning: text, sources: [] });
        const calishite = () =>
            human(
                [
                    name("Anna", "given", "female", "calishite"),
                    name("Berta", "given", "female", "calishite"),
                    name("Tiir", "family", undefined, "calishite")
                ],
                "calishite",
                ["yr", "yn", "el", "al"].map(particle)
            );
        // the draws: the first name, whether to take a parent, then the parent, the family name and its particle
        const rollAt = (share) => calishite().generate({ style: "feminine", random: fixedRandom(0, share, 0) });

        it("is rolled on a draw under 1 in 4, and not at it", () => {
            expect(rollAt(0.2499).name).toBe("Anna yr Berta el Tiir");
            expect(rollAt(0.25).name).toBe("Anna Tiir");
        });

        it("keys the family's particle by its place among the parts", () => {
            const { parts } = rollAt(0);
            expect(parts[6]).toMatchObject({ text: "el", key: "p6" });
        });

        it("takes a parent whose name serves both sexes, for a daughter and a son", () => {
            const names = [
                name("Anna", "given", "female", "calishite"),
                name("Bor", "given", "male", "calishite"),
                name("Kim", "given", "unisex", "calishite"),
                name("Tiir", "family", undefined, "calishite")
            ];
            const gen = human(names, "calishite", ["yr", "yn", "el", "al"].map(particle));
            const parentOf = (style) => partOf(gen.generate({ style, random: fixedRandom(0, 0, 0) }), "parent").text;
            expect(["feminine", "masculine"].map(parentOf)).toEqual(["Kim", "Kim"]);
        });

        it("cannot take the parent's name as its first name", () => {
            const full = rollAt(0);
            const berta = { ...partOf(full, "given"), text: "Berta" };
            expect(calishite().generatePartChange(full, "given", berta)).toBeNull();
            expect(
                calishite()
                    .optionsFor(full, "given")
                    .map((o) => o.text)
            ).toEqual(["Anna"]);
        });
    });
});
