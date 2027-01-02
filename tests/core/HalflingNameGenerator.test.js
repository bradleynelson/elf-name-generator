import { describe, expect, it } from "vitest";
import { createGeneratorFor } from "../../js/core/generators.js";
import { getLocks, NAME_STRUCTURE_CONTROL } from "../../js/core/nameEditing.js";
import { capitalize, KIND, METHOD, SECTION } from "../../js/core/nameParts.js";
import {
    expectFirstNames,
    expectUnstatedNeedWildMagic,
    firstNamePoolsByStyle,
    readLineageData,
    readSpeciesData
} from "../helpers/nameData.js";
import { sample, seededRandom } from "../helpers/random.js";
import {
    allIn,
    expectKeepsPart,
    expectManAndLadyBySex,
    expectSwapsOnly,
    familyOf,
    givenOf,
    isBuilt,
    nicknameOf,
    partsIn,
    textIn,
    textsOf,
    wholeOf
} from "../helpers/sections.js";

const { OPTIONAL_PART: AT_END, OPTIONAL_PART_BEFORE_FAMILY: BEFORE_FAMILY } = NAME_STRUCTURE_CONTROL;
const SAMPLE = 1500;
const STYLES = ["feminine", "masculine"];
const BOOK = "Races of the Wild (3.5e)";
const data = readSpeciesData();
const { names, tables, words } = readLineageData("halfling");
const [nameTable, nicknameTable] = ["given", "nickname"].map((type) => tables.find((t) => t.type === type));
const generator = () => createGeneratorFor(data)("halfling");
const sampleOf = (options, gen = generator(), size = SAMPLE) => sample(gen, size, options);
const wild = (options, gen, size) => sampleOf({ expanded: true, ...options }, gen, size);
const isVowel = (letter) => /[aeiouy]/i.test(letter);
const publishedFamilies = names.filter((n) => n.type === "family");
const epithets = words.filter((w) => w.use === "epithet");
const rolls = STYLES.flatMap((style) => wild({ style }));
const builtOf = (partsOf, from = rolls) => from.filter((r) => isBuilt(partsOf(r)));
const isEnglish = (parts) => parts[0].method === METHOD.SPLIT;
const keep = (result, ...keys) => getLocks(result, new Set(keys));

describe("a halfling has a given name and a family name, and possibly a nickname between them", () => {
    it.each(STYLES.flatMap((style) => [false, true].map((expanded) => [style, expanded])))(
        "%s, Wild Magic %s",
        (style, expanded) => {
            const orderOf = (result) =>
                [...new Set(result.parts.filter((p) => p.kind !== KIND.JOINT).map((p) => p.section))].join();
            const describesBearer = (result) => nicknameOf(result)[0]?.text.startsWith("the ");
            const rolled = sampleOf({ style, expanded });
            expect(new Set(rolled.filter(describesBearer).map(orderOf))).toEqual(new Set(["given,family,phrase"]));
            expect(new Set(rolled.filter((r) => !describesBearer(r)).map(orderOf))).toEqual(
                new Set(["given,family", "given,phrase,family"])
            );
        }
    );

    it("gives about one name in ten a nickname", () => {
        const share = rolls.filter((r) => nicknameOf(r).length).length / rolls.length;
        expect(share).toBeGreaterThan(0.07);
        expect(share).toBeLessThan(0.13);
    });

    it("adds or removes a nickname or an epithet and keeps the rest, but never removes a locked one", () => {
        const gen = generator();
        const plain = sampleOf({ style: "feminine" }, gen, 50).find((r) => !nicknameOf(r).length);
        const controls = gen.getStructureControls(plain, new Set(), { random: seededRandom(2) });
        expect(controls.map(({ control, on, addLabel }) => [control, on, addLabel])).toEqual([
            [BEFORE_FAMILY, false, "Add a nickname"],
            [AT_END, false, "Add an epithet"]
        ]);
        for (const [control, what] of [
            [BEFORE_FAMILY, "nickname"],
            [AT_END, "epithet"]
        ]) {
            const named = gen.generateStructureChange(plain, control, { random: seededRandom(3) });
            expect(gen.generateStructureChange(named, control).name).toBe(plain.name);
            const offered = gen.getStructureControls(named);
            expect(offered.map((c) => [c.on, c.analytics, c.removeLabel])).toEqual([
                [true, what, `Remove the ${what}`]
            ]);
            expect(gen.getStructureControls(named, new Set(nicknameOf(named).map((p) => p.key)))).toEqual([]);
        }
    });

    it("writes a nickname in curly quotes before the family name, and an epithet without them after it", () => {
        const seen = new Set();
        for (const result of rolls.filter((r) => nicknameOf(r).length)) {
            const own = nicknameOf(result);
            const text = own.map((p) => p.text).join("");
            const isEpithet = text.startsWith("the ");
            const family = capitalize(textIn(result, SECTION.FAMILY));
            const shown = isBuilt(own) ? capitalize(text) : text;
            expect(result.name.endsWith(isEpithet ? ` ${family} ${text}` : ` “${shown}” ${family}`), result.name).toBe(
                true
            );
            expect(result.name.match(/[“”]/g)?.length ?? 0, result.name).toBe(isEpithet ? 0 : 2);
            seen.add(isEpithet);
        }
        expect(seen).toEqual(new Set([true, false]));
    });

    it("adds a published nickname or one from the book's table without Wild Magic", () => {
        const gen = generator();
        const plain = sampleOf({ style: "feminine" }, gen, 50).find((r) => !nicknameOf(r).length);
        const random = seededRandom(3);
        const added = Array.from({ length: 40 }, () => gen.generateStructureChange(plain, BEFORE_FAMILY, { random }));
        expect(new Set(added.map((named) => isBuilt(nicknameOf(named))))).toEqual(new Set([true, false]));
        for (const named of wholeOf(nicknameOf, added))
            expect(textsOf(epithets).has(nicknameOf(named)[0].text)).toBe(true);
    });

    it("keeps a locked nickname from roll to roll", () => {
        const gen = generator();
        const named = wholeOf(nicknameOf, sampleOf({ style: "feminine" }, gen, 100))[0];
        for (const result of sampleOf({ style: "feminine", locks: keep(named, "nickname") }, gen, 40))
            expect(nicknameOf(result)).toEqual(nicknameOf(named));
    });

    it("has no unisex names", () => {
        expect(() => generator().generate({ style: "unisex" })).toThrow("Halfling names are female or male");
    });
});

describe("published halfling names", () => {
    const pools = firstNamePoolsByStyle(names);

    it.each(STYLES)("draws %s first names from the names of that sex", (style) => {
        expectFirstNames(wholeOf(givenOf, sampleOf({ style })), pools[style], (result) => givenOf(result)[0]);
    });

    it("draws whole family names and nicknames only from the published ones", () => {
        const rolled = sampleOf({ style: "masculine" });
        for (const result of wholeOf(familyOf, rolled))
            expect(textsOf(publishedFamilies).has(familyOf(result)[0].text), result.name).toBe(true);
        for (const result of wholeOf(nicknameOf, rolled))
            expect(textsOf(epithets).has(nicknameOf(result)[0].text), result.name).toBe(true);
    });

    it("draws a first name of no stated sex only with Wild Magic", () => {
        expectUnstatedNeedWildMagic(names, sampleOf, (r) => givenOf(r)[0]);
    });

    it("never takes a family name for a first name", () => {
        const givenTexts = textsOf(names.filter((n) => n.type === "given"));
        const wholes = rolls.map(givenOf).filter((parts) => !isBuilt(parts));
        for (const [{ text }] of wholes) expect(givenTexts.has(text), text).toBe(true);
    });

    it("keeps a nickname that names a man for men, and marks nicknames as English", () => {
        const gen = generator();
        const [him, her] = ["masculine", "feminine"].map(
            (style) => wholeOf(nicknameOf, sampleOf({ style }, gen, 300))[0]
        );
        const offered = (named) => gen.optionsFor(named, "nickname").map((o) => o.text);
        expect(offered(him)).toContain("World's Tiniest Man");
        expect(offered(her)).not.toContain("World's Tiniest Man");
        expect(offered(her)).toContain("Corky");
        expect(nicknameOf(her)[0].form).toBe("common");
    });
});

describe("names built from the name table of Races of the Wild", () => {
    const entries = new Map(nameTable.prefixes.map((e) => [e.text, e.meaning]));
    const givens = builtOf(givenOf);
    const tableFamilies = builtOf(familyOf).filter((r) => !isEnglish(familyOf(r)));

    it("builds about half of the first names and of the family names", () => {
        for (const partsOf of [givenOf, familyOf]) {
            expect(builtOf(partsOf).length / rolls.length).toBeGreaterThan(0.45);
            expect(builtOf(partsOf).length / rolls.length).toBeLessThan(0.55);
        }
    });

    it("makes a first name of one component about a third of the time, otherwise two, as the table's odds have it", () => {
        const single = givens.filter((r) => givenOf(r).length === 1).length / givens.length;
        expect(single).toBeGreaterThan(0.28);
        expect(single).toBeLessThan(0.42);
        const women = givens.filter((r) => r.sex === "female");
        expect(women.filter((r) => givenOf(r).length === 1).length / women.length).toBeLessThan(0.42);
        expect(new Set(givens.map((r) => givenOf(r).length))).toEqual(new Set([1, 2]));
    });

    it("makes a family name of two components", () => {
        expect(new Set(tableFamilies.map((r) => familyOf(r).length))).toEqual(new Set([2]));
    });

    it("gives every component its printed meaning and book", () => {
        for (const part of tableFamilies.flatMap(familyOf)) {
            expect(part.meaning, part.text).toBe(entries.get(part.text));
            expect(part.sources.map((s) => s.title)).toEqual([BOOK]);
        }
    });

    it("never pairs a component with itself, runs a letter three times, or lets two vowels meet", () => {
        for (const result of [...givens, ...tableFamilies]) expect(result.name).not.toMatch(/([a-z])\1\1/i);
        const pairs = [...givens.map(givenOf), ...tableFamilies.map(familyOf)].filter((parts) => parts.length === 2);
        for (const [first, second] of pairs) {
            expect(first.meaning).not.toBe(second.meaning);
            expect(isVowel(first.text.at(-1)) && isVowel(second.text[0]), first.text + second.text).toBe(false);
        }
    });

    it("puts an o or ee between two consonants often, and only there, crediting the book", () => {
        const joins = [SECTION.GIVEN, SECTION.FAMILY].flatMap((section) =>
            [...givens, ...tableFamilies].map((r) => allIn(r, section)).filter((parts) => parts.length > 1)
        );
        const joints = joins.map((parts) => parts.find((p) => p.kind === KIND.JOINT)).filter(Boolean);
        expect(new Set(joints.map((j) => j.text))).toEqual(new Set(["o", "ee"]));
        for (const joint of joints) expect([joint.role, joint.basis]).toEqual(["joining letter", BOOK]);
        for (const [first, joint, second] of joins.filter((parts) => parts.length === 3)) {
            expect(isVowel(first.text.at(-1)) || isVowel(second.text[0]), first.text + joint.text).toBe(false);
        }
    });

    const clusters = new Set(data.halfling.split.given.joins.map((j) => j.text));
    const runOf = (first, second) => first.text.match(/[^aeiouy]*$/)[0] + second.text.match(/^[^aeiouy]*/)[0];

    it("adds a letter about half the time where none is needed", () => {
        const pairs = tableFamilies.filter((r) => {
            const [first, second] = familyOf(r);
            const meet = !isVowel(first.text.at(-1)) && !isVowel(second.text[0]);
            return meet && clusters.has(runOf(first, second));
        });
        const joined = pairs.filter((r) => allIn(r, SECTION.FAMILY).length === 3);
        expect(joined.length / pairs.length).toBeGreaterThan(0.35);
        expect(joined.length / pairs.length).toBeLessThan(0.65);
    });

    it("joins without a letter only consonants a published first name runs together", () => {
        for (const [first, second] of tableFamilies
            .map((r) => allIn(r, SECTION.FAMILY))
            .filter((p) => p.length === 2)) {
            const run = runOf(first, second);
            expect(run.length <= 1 || clusters.has(run), `${first.text}-${second.text}`).toBe(true);
        }
    });

    it("gives some women's names the book's -a, doubling a lone last consonant (Furgren, Furgrenna), and no man's", () => {
        const endings = (sex) =>
            new Set(
                givens
                    .filter((r) => r.sex === sex)
                    .map((r) => givenOf(r).at(-1))
                    .filter((p) => !entries.has(p.text))
                    .map((p) => p.text)
            );
        expect(endings("male")).toEqual(new Set());
        const women = endings("female");
        for (const form of ["grenna", "arva", "cyrra", "kinna", "branda"]) expect(women.has(form), form).toBe(true);
        for (const form of women) expect(form).toMatch(/[^aeiouy]a$/);
        const plain = givens.filter((r) => r.sex === "female" && entries.has(givenOf(r).at(-1).text));
        const canEnd = plain.filter((r) => !isVowel(givenOf(r).at(-1).text.at(-1))).length;
        const ended = givens.filter((r) => r.sex === "female").length - plain.length;
        expect(ended / (ended + canEnd)).toBeGreaterThan(0.4);
        expect(ended / (ended + canEnd)).toBeLessThan(0.6);
    });
});

describe("Wild Magic also rejoins the words of published English family names", () => {
    const families = builtOf(familyOf).map(familyOf).filter(isEnglish);
    const wordsOf = (use) => new Map(words.filter((w) => w.use === use).map((w) => [w.text.toLowerCase(), w.names]));
    const [firsts, seconds] = [wordsOf("common-first"), wordsOf("common-second")];

    it("makes about half of the built family names so, never with one Halfling component", () => {
        const share = families.length / builtOf(familyOf).length;
        expect(share).toBeGreaterThan(0.43);
        expect(share).toBeLessThan(0.57);
        for (const parts of families) expect(parts.map((p) => p.method)).toEqual([METHOD.SPLIT, METHOD.SPLIT]);
    });

    it("makes one in Halfling on a draw of exactly the English share, as shares count the draws below them", () => {
        const named = sampleOf({ style: "feminine" }, undefined, 50).find((r) => !isBuilt(givenOf(r)));
        const locks = keep(named, "given");
        const familyAt = (draw) => {
            // the draws before it: no nickname, then a built family name
            const first = [0.5, 0.4, draw];
            const later = seededRandom(1);
            const random = () => first.shift() ?? later();
            return familyOf(generator().generate({ style: "feminine", expanded: true, locks, random }));
        };
        expect(isBuilt(familyAt(0.5))).toBe(true);
        expect([0.49, 0.5].map((draw) => isEnglish(familyAt(draw)))).toEqual([true, false]);
    });

    it("opens with a first word and closes with a second, each citing the names it came from", () => {
        for (const [first, second] of families) {
            expect(firsts.get(first.text)).toEqual(expect.arrayContaining(first.from));
            expect(seconds.get(second.text)).toEqual(expect.arrayContaining(second.from));
            expect([first.sources.length > 0, first.text === second.text]).toEqual([true, false]);
        }
    });
});

describe("nicknames built from the earned-name table", () => {
    const nicknames = STYLES.flatMap((style) => sampleOf({ style }, undefined, 6000)).filter((r) =>
        isBuilt(nicknameOf(r))
    );

    it("joins two different words of the table as one word", () => {
        const [{ first, second }] = nicknameTable.sets;
        const lower = second.map((w) => w.toLowerCase());
        for (const [a, b] of nicknames.map(nicknameOf)) {
            expect([first.includes(a.text), lower.includes(b.text), a.text.toLowerCase() === b.text]).toEqual([
                true,
                true,
                false
            ]);
        }
    });

    it("keeps Man for men and Lady for women", () => {
        expectManAndLadyBySex(nicknames);
    });
});

describe("keeping and changing parts of a built halfling name", () => {
    const gen = generator();
    const women = wild({ style: "feminine" }, gen);
    const hasPair = (r) => givenOf(r).length === 2 && isBuilt(familyOf(r));
    const tableNamed = women.find((r) => hasPair(r) && !isEnglish(familyOf(r)));
    const englishNamed = women.find((r) => hasPair(r) && isEnglish(familyOf(r)));

    it("keeps a locked component in its place, and its kind of family name", () => {
        for (const named of [tableNamed, englishNamed]) {
            for (const kept of [...givenOf(named), ...familyOf(named)]) {
                expectKeepsPart((locks) => wild({ style: "feminine", reshape: true, locks }, gen, 40), named, kept);
            }
            const [first] = familyOf(named);
            for (const result of wild({ style: "feminine", locks: keep(named, first.key) }, gen, 40))
                expect(new Set(familyOf(result).map((p) => p.method))).toEqual(new Set([first.method]));
        }
    });

    it("keeps a first name's length around a lock unless the roll may reshape it", () => {
        const lengths = (reshape) => {
            const locks = keep(tableNamed, givenOf(tableNamed)[0].key);
            return new Set(wild({ style: "feminine", reshape, locks }, gen, 60).map((r) => givenOf(r).length));
        };
        expect(lengths(false)).toEqual(new Set([2]));
        expect(lengths(true)).toEqual(new Set([1, 2]));
    });

    it("never adds to a locked name that already has its female ending", () => {
        const single = women.find((r) => givenOf(r).length === 1 && givenOf(r)[0].text.endsWith("nna"));
        const locks = keep(single, givenOf(single)[0].key);
        for (const result of wild({ style: "feminine", reshape: true, locks }, gen, 40))
            expect(givenOf(result)).toEqual(givenOf(single));
    });

    it("never joins a component to one that already has the female ending (Cyrraroyl)", () => {
        const [ended] = givenOf(women.find((r) => givenOf(r).length === 1 && givenOf(r)[0].text === "cyrra"));
        const locks = { ...keep(tableNamed, givenOf(tableNamed)[1].key), [ended.key]: ended };
        expect(() => gen.generate({ style: "feminine", locks, random: seededRandom(4) })).toThrow(
            /a halfling name.*Try unlocking/s
        );
    });

    it("swaps in only the chosen component, and offers only its own kind", () => {
        for (const named of [tableNamed, englishNamed]) {
            for (const part of [...givenOf(named), ...familyOf(named)]) {
                const options = expectSwapsOnly(gen, named, part, { expanded: true });
                expect(options.length).toBeGreaterThan(10);
                expect(new Set(options.map((o) => o.method))).toEqual(new Set([part.method]));
            }
        }
    });

    it("never offers an English word beside itself", () => {
        const both = words.filter((w) => w.use === "common-first").map((w) => w.text.toLowerCase());
        const twice = words.find((w) => w.use === "common-second" && both.includes(w.text.toLowerCase()));
        const text = twice.text.toLowerCase();
        const [first, second] = familyOf(englishNamed);
        const opening = gen.optionsFor(englishNamed, first.key, { expanded: true }).find((o) => o.text === text);
        const changed = gen.generatePartChange(englishNamed, first.key, opening);
        const beside = gen.optionsFor(changed, second.key, { expanded: true }).map((o) => o.text);
        expect(beside.length).toBeGreaterThan(10);
        expect(beside).not.toContain(text);
    });

    it("changes a nickname, whole or built, and leaves the rest of the name alone", () => {
        const plain = women.find((r) => nicknameOf(r).length && !isBuilt(nicknameOf(r)));
        const built = sampleOf({ style: "feminine" }, gen, 3000).find((r) => isBuilt(nicknameOf(r)));
        for (const named of [plain, built]) {
            for (const { key, text } of nicknameOf(named)) {
                const option = gen.optionsFor(named, key).find((o) => o.text !== text);
                const changed = gen.generatePartChange(named, key, option);
                expect(nicknameOf(changed).map((p) => p.text)).toEqual(
                    nicknameOf(named).map((p) => (p.key === key ? option.text : p.text))
                );
                expect([givenOf(changed), familyOf(changed)]).toEqual([givenOf(named), familyOf(named)]);
            }
        }
    });

    it("offers names of no stated sex in the picker only with Wild Magic", () => {
        const named = sampleOf({ style: "feminine" }, gen, 1)[0];
        const [{ key }] = givenOf(named);
        const unstated = names.find((n) => n.type === "given" && !n.sex).text;
        const publishedIn = (options) => gen.getPartTabs(named, key, new Set(), options)[0].options.map((o) => o.text);
        expect(publishedIn({ expanded: true })).toContain(unstated);
        expect(publishedIn({})).not.toContain(unstated);
        expect(gen.optionsFor(named, "no such part")).toEqual([]);
    });

    it("keeps the joining letter on a change while it still fits", () => {
        const named = women.find((r) => allIn(r, SECTION.GIVEN).length === 3);
        const [, joint] = allIn(named, SECTION.GIVEN);
        const first = givenOf(named)[0];
        for (const option of gen.optionsFor(named, first.key).filter((o) => !isVowel(o.text.at(-1)))) {
            const changed = gen.generatePartChange(named, first.key, option);
            expect(allIn(changed, SECTION.GIVEN)[1]).toEqual(joint);
        }
    });

    it.each([SECTION.GIVEN, SECTION.FAMILY])("switches the %s between its two kinds", (section) => {
        const random = seededRandom(5);
        const [part] = partsIn(tableNamed, section);
        const tabs = gen.getPartTabs(tableNamed, part.key, new Set(), { expanded: true });
        expect(tabs.map((t) => t.label)).toEqual(["Published", "Constructed"]);
        const published = gen.generateKindChange(tableNamed, part.key, tabs[0].options[0], { random });
        expect(partsIn(published, section)).toEqual([tabs[0].options[0]]);
        const [whole] = partsIn(published, section);
        const { options } = gen.getPartTabs(published, whole.key, new Set(), { expanded: true })[1];
        for (const opening of [options[3], options.at(-1)]) {
            const rebuilt = gen.generateKindChange(published, whole.key, opening, { random });
            expect(partsIn(rebuilt, section)[0]).toEqual(opening);
        }
        const methods = new Set(options.map((o) => o.method));
        expect(methods).toEqual(new Set(section === SECTION.FAMILY ? [undefined, METHOD.SPLIT] : [undefined]));
    });

    it("names each part for what it is, each under its own key", () => {
        const roles = new Set(
            [...rolls, ...sampleOf({ style: "feminine" })].flatMap((r) => r.parts.map((p) => p.role))
        );
        expect(roles).toEqual(
            new Set([
                "first name",
                "prefix",
                "suffix",
                "joining letter",
                "space",
                "family name",
                "family prefix",
                "family suffix",
                "nickname",
                "epithet",
                "nickname’s first word",
                "nickname’s second word"
            ])
        );
        for (const { parts, name } of rolls) expect(new Set(parts.map((p) => p.key)).size, name).toBe(parts.length);
    });

    it("keeps the keys saved names use", () => {
        const keysIn = (section) =>
            new Set(
                [...rolls, ...wild({ style: "feminine" }, gen, 3000)]
                    .flatMap((r) => partsIn(r, section))
                    .map((p) => p.key)
            );
        expect(keysIn(SECTION.GIVEN)).toEqual(new Set(["given", "g0", "g1"]));
        expect(keysIn(SECTION.FAMILY)).toEqual(new Set(["family", "n0", "n1"]));
        expect(keysIn(SECTION.PHRASE)).toEqual(new Set(["nickname", "k0", "k1"]));
        expect(tableNamed.subrace).toBe("halfling");
        expect([tableNamed.shape, tableNamed.familyShape]).toEqual([
            ["prefix", "suffix"],
            ["prefix", "suffix"]
        ]);
    });

    it("lists its parts in the order the name is written, with one space between names", () => {
        for (const { parts, name } of rolls)
            expect(
                parts
                    .map((p) => p.text)
                    .join("")
                    .toLowerCase()
            ).toBe(name.toLowerCase().replace(/[“”]/g, ""));
    });

    it("writes every built name as one capitalized word", () => {
        for (const result of builtOf(givenOf)) {
            const given = result.name.split(" ")[0];
            expect(given).toBe(given[0].toUpperCase() + given.slice(1).toLowerCase());
            expect(given.toLowerCase()).toBe(textIn(result, SECTION.GIVEN));
        }
    });
});
