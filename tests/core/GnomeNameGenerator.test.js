import { describe, expect, it } from "vitest";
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
import { sample, seededRandom } from "../helpers/random.js";
import { KIND, METHOD, SECTION } from "../../js/core/nameParts.js";
import { createGeneratorFor } from "../../js/core/generators.js";
import { getLocks, NAME_STRUCTURE_CONTROL } from "../../js/core/nameEditing.js";
import {
    expectFirstNames,
    expectUnstatedNeedWildMagic,
    firstNamePoolsByStyle,
    readLineageData,
    readSpeciesData
} from "../helpers/nameData.js";

const { OPTIONAL_PART: AT_END, OPTIONAL_PART_BEFORE_FAMILY: BEFORE_CLAN } = NAME_STRUCTURE_CONTROL;
const SAMPLE = 1500;
const STYLES = ["feminine", "masculine"];
const SURFACE = "surface-gnome";
const LINEAGES = [SURFACE, "svirfneblin"];
const data = readSpeciesData();
const generatorFor = createGeneratorFor(data);
const lineageData = Object.fromEntries(LINEAGES.map((lineage) => [lineage, readLineageData(lineage)]));
const sampleOf = (lineage, options, size = SAMPLE) => sample(createGeneratorFor(data)(lineage), size, options);
const rolls = Object.fromEntries(
    LINEAGES.map((lineage) => [
        lineage,
        STYLES.flatMap((style) => sampleOf(lineage, { style, expanded: true }, 2 * SAMPLE))
    ])
);
const isVowel = (letter) => /[aeiouy]/i.test(letter);
const describesBearer = (text) => /^(the|of) /.test(text);
const givenText = (result) => textIn(result, SECTION.GIVEN);
const namesOf = (lineage, type) => lineageData[lineage].names.filter((n) => n.type === type);
const epithetsOf = (lineage) => lineageData[lineage].words.filter((w) => w.use === "epithet");
const tableOf = (lineage, type) => lineageData[lineage].tables.find((t) => t.type === type);
const builtGivens = (lineage) => rolls[lineage].filter((r) => isBuilt(givenOf(r)));
const shareOf = (list, accepts) => list.filter(accepts).length / list.length;
const keep = (result, ...keys) => getLocks(result, new Set(keys));

describe("a gnome has a first name and a clan name, and possibly a nickname", () => {
    it.each(LINEAGES)(
        "%s: the nickname goes between them, but after the clan when it describes its bearer",
        (lineage) => {
            const orders = { plain: new Set(), describing: new Set() };
            for (const result of rolls[lineage]) {
                const [nickname] = nicknameOf(result);
                const order = [
                    ...new Set(result.parts.filter((p) => p.kind !== KIND.JOINT).map((p) => p.section))
                ].join();
                if (!nickname) expect(order).toBe("given,family");
                else orders[describesBearer(nickname.text) ? "describing" : "plain"].add(order);
            }
            expect(orders.plain).toEqual(new Set(["given,phrase,family"]));
            expect(orders.describing).toEqual(new Set(["given,family,phrase"]));
        }
    );

    it("gives a gnome a nickname on two rolls in ten, and a svirfneblin rarely", () => {
        const shares = LINEAGES.map((lineage) => shareOf(rolls[lineage], (r) => nicknameOf(r).length));
        expect(shares[0]).toBeGreaterThan(0.17);
        expect(shares[0]).toBeLessThan(0.23);
        expect(shares[1]).toBeGreaterThan(0.03);
        expect(shares[1]).toBeLessThan(0.07);
    });

    it.each(LINEAGES)("%s: adds a nickname before the clan name or an epithet after it, one at a time", (lineage) => {
        const gen = generatorFor(lineage);
        const plain = sampleOf(lineage, { style: "feminine" }, 50).find((r) => !nicknameOf(r).length);
        const random = seededRandom(3);
        const controlsOf = (r, locked = new Set()) =>
            gen.getStructureControls(r, locked, { random }).map((c) => [c.control, c.on, c.analytics]);
        expect(controlsOf(plain)).toEqual([
            [BEFORE_CLAN, false, "nickname"],
            [AT_END, false, "epithet"]
        ]);
        for (const [control, analytics] of [
            [BEFORE_CLAN, "nickname"],
            [AT_END, "epithet"]
        ]) {
            for (let i = 0; i < 100; i++) {
                const named = gen.generateStructureChange(plain, control, { random });
                const [added] = nicknameOf(named);
                expect(describesBearer(added.text)).toBe(control === AT_END);
                if (!isBuilt([added])) {
                    expect(textsOf(epithetsOf(lineage)).has(added.text)).toBe(true);
                    expect(added.role).toBe(analytics);
                }
                expect([givenOf(named), familyOf(named)]).toEqual([givenOf(plain), familyOf(plain)]);
                expect(controlsOf(named)).toEqual([[control, true, analytics]]);
                expect(gen.generateStructureChange(named, control).name).toBe(plain.name);
                expect(controlsOf(named, new Set(["nickname"]))).toEqual([]);
            }
        }
    });

    it("has no unisex names", () => {
        for (const lineage of LINEAGES)
            expect(() => generatorFor(lineage).generate({ style: "unisex" })).toThrow("Gnome names are female or male");
    });
});

describe("published gnome names", () => {
    describe.each(LINEAGES)("%s", (lineage) => {
        const pools = firstNamePoolsByStyle(lineageData[lineage].names);

        it.each(STYLES)("draws %s first names from the names of that sex", (style) => {
            expectFirstNames(
                wholeOf(givenOf, sampleOf(lineage, { style })),
                pools[style],
                (result) => givenOf(result)[0]
            );
        });

        it("draws only its own published clan names without Wild Magic, and whole nicknames only from its own", () => {
            for (const result of sampleOf(lineage, { style: "masculine" })) {
                expect(textsOf(namesOf(lineage, "family")).has(familyOf(result)[0].text), result.name).toBe(true);
            }
            for (const result of wholeOf(nicknameOf, sampleOf(lineage, { style: "masculine" })))
                expect(textsOf(epithetsOf(lineage)).has(nicknameOf(result)[0].text), result.name).toBe(true);
        });

        it("draws a first name of no stated sex only with Wild Magic", () => {
            expectUnstatedNeedWildMagic(
                lineageData[lineage].names,
                (options) => sampleOf(lineage, options),
                (r) => givenOf(r)[0]
            );
        });
    });

    it("keeps a name tied only to svirfneblin from other gnomes, and the other way round", () => {
        for (const type of ["given", "family"]) {
            const [gnome, deep] = LINEAGES.map((lineage) => namesOf(lineage, type));
            for (const { text, peoples } of deep) expect(peoples, text).toContain("deep");
            const shared = gnome.filter((n) => textsOf(deep).has(n.text));
            for (const { text, peoples } of shared) expect(peoples.length, text).toBeGreaterThan(1);
        }
    });
});

describe("first names built from each lineage's printed table", () => {
    it.each([
        [SURFACE, "Races of Stone (3.5e)", [0.4, 0.5, 0.1]],
        ["svirfneblin", "Dragon #281", [0.3, 0.4, 0.3]]
    ])("%s: about half are built, of one to three components as the printed rolls have it", (lineage, book, shares) => {
        const built = builtGivens(lineage);
        expect(built.length / rolls[lineage].length).toBeGreaterThan(0.45);
        expect(built.length / rolls[lineage].length).toBeLessThan(0.55);
        const lengths = [1, 2, 3].map((length) => shareOf(built, (r) => givenOf(r).length === length));
        lengths.forEach((share, index) => expect(Math.abs(share - shares[index])).toBeLessThan(0.05));
        for (const part of built.flatMap(givenOf)) {
            expect(part.meaning, part.text).toBeTruthy();
            expect(part.sources.map((s) => s.title)).toEqual([book]);
        }
    });

    it.each(LINEAGES)("%s: never repeats a component, meets two vowels or runs a letter three times", (lineage) => {
        for (const result of builtGivens(lineage)) {
            const components = givenOf(result);
            expect(new Set(components.map((p) => p.meaning)).size, result.name).toBe(components.length);
            expect(givenText(result)).not.toMatch(/([a-z])\1\1/i);
            components.slice(1).forEach((next, index) => {
                expect(isVowel(components[index].text.at(-1)) && isVowel(next.text[0]), result.name).toBe(false);
            });
        }
    });

    it("svirfneblin: a female name takes only female components, a male name only male ones, with nothing added", () => {
        const { prefixes } = tableOf("svirfneblin", "given");
        for (const sex of ["female", "male"]) {
            const printed = new Set(prefixes.map((entry) => entry[sex]));
            const built = builtGivens("svirfneblin").filter((r) => r.sex === sex);
            for (const { text } of built.flatMap(givenOf)) expect(printed.has(text), text).toBe(true);
            expect(built.flatMap((r) => allIn(r, SECTION.GIVEN)).some((p) => p.kind === KIND.JOINT)).toBe(false);
        }
    });

    it("svirfneblin: consonants meet only as they do inside a published svirfneblin name", () => {
        const inside = namesOf("svirfneblin", "given").map((n) => n.text.toLowerCase().slice(1, -1));
        const runs = new Set(inside.flatMap((text) => text.match(/[^aeiouyáéíóú]+/g) ?? []));
        for (const result of builtGivens("svirfneblin")) {
            const components = givenOf(result);
            components.slice(1).forEach((next, index) => {
                const left = components[index].text.match(/[^aeiouy]*$/)[0];
                const right = next.text.match(/^[^aeiouy]*/)[0];
                if (left && right) expect(runs.has(left + right), `${components[index].text}-${next.text}`).toBe(true);
            });
        }
    });

    describe("a gnome's joining letters and endings", () => {
        const printed = textsOf(tableOf(SURFACE, "given").prefixes);
        const joined = builtGivens(SURFACE).map((r) => allIn(r, SECTION.GIVEN));

        it("puts an a or e between components, before a vowel too (Wannearum), never beside the same vowel or two", () => {
            const joints = joined.flatMap((parts) =>
                parts.flatMap((p, index) => (p.kind === KIND.JOINT ? [[p, parts[index + 1].text]] : []))
            );
            expect(new Set(joints.map(([p]) => p.text))).toEqual(new Set(["a", "e"]));
            expect(joints.some(([, next]) => isVowel(next[0]))).toBe(true);
            for (const [joint, next] of joints) {
                expect(joint.basis).toBe("Races of Stone (3.5e)");
                expect(joint.text === next[0] || /^[aeiouy]{2}/.test(next), joint.text + next).toBe(false);
            }
        });

        it("gives a name of one component its own endings, and a longer one only a woman's -a or -ae", () => {
            const endingsOf = (sex, isSingle) =>
                new Set(
                    builtGivens(SURFACE)
                        .filter((r) => r.sex === sex && (givenOf(r).length === 1) === isSingle)
                        .map((r) => givenOf(r).at(-1).text)
                        .filter((text) => !printed.has(text))
                        .map((text) => {
                            const stem = [...printed]
                                .filter((entry) => text.startsWith(entry))
                                .sort((a, b) => b.length - a.length);
                            return text.slice(stem[0].length);
                        })
                );
            expect(endingsOf("male", true)).toEqual(new Set(["l", "el"]));
            expect(endingsOf("female", true)).toEqual(new Set(["al", "a", "anna"]));
            expect(endingsOf("male", false)).toEqual(new Set());
            expect(endingsOf("female", false)).toEqual(new Set(["a", "ae"]));
        });

        it("adds an -l alone only after an r (Barl), and ends half of one-component names and most longer female ones", () => {
            const isEnded = (r) => !printed.has(givenOf(r).at(-1).text);
            const singles = builtGivens(SURFACE).filter((r) => givenOf(r).length === 1);
            const men = singles.filter((r) => r.sex === "male" && isEnded(r)).map(givenText);
            for (const text of men.filter((name) => !name.endsWith("el"))) expect(text).toMatch(/rl$/);
            expect(Math.abs(shareOf(singles, isEnded) - 0.5)).toBeLessThan(0.05);
            const women = builtGivens(SURFACE).filter((r) => r.sex === "female" && givenOf(r).length > 1);
            expect(Math.abs(shareOf(women, isEnded) - 0.75)).toBeLessThan(0.05);
        });

        it("adds an ending only to the last component", () => {
            for (const parts of joined) {
                for (const { text } of parts.filter((p) => p.kind !== KIND.JOINT).slice(0, -1))
                    expect(printed.has(text), text).toBe(true);
            }
        });
    });
});

describe("Wild Magic rejoins the words of published English clan names", () => {
    it.each(LINEAGES)("%s: a first word and a different second word, each only from its own clans", (lineage) => {
        const own = textsOf(namesOf(lineage, "family"));
        const built = rolls[lineage].map(familyOf).filter(isBuilt);
        expect(built.length / rolls[lineage].length).toBeGreaterThan(0.45);
        for (const [first, second] of built) {
            expect([first.method, second.method]).toEqual([METHOD.SPLIT, METHOD.SPLIT]);
            expect(first.text).not.toBe(second.text);
            for (const name of [...first.from, ...second.from]) expect(own.has(name), name).toBe(true);
            for (const name of first.from) expect(name.toLowerCase().startsWith(first.text), name).toBe(true);
            for (const name of second.from) expect(name.toLowerCase().endsWith(second.text), name).toBe(true);
        }
    });
});

describe("a gnome's nickname built from the printed table", () => {
    const built = STYLES.flatMap((style) => sampleOf(SURFACE, { style }, 2 * SAMPLE)).filter((r) =>
        isBuilt(nicknameOf(r))
    );

    it("joins two different words of the table, keeping Man for men and Lady for women", () => {
        const [{ first }] = tableOf(SURFACE, "nickname").sets;
        const printed = new Set(first.map((w) => w.toLowerCase()));
        for (const parts of built.map(nicknameOf)) {
            const [a, b] = parts.map((p) => p.text.toLowerCase());
            expect([printed.has(a), printed.has(b), a === b]).toEqual([true, true, false]);
        }
        expectManAndLadyBySex(built);
    });

    it("never builds one for a svirfneblin without Wild Magic, and offers no tabs for it", () => {
        const named = STYLES.flatMap((style) => sampleOf("svirfneblin", { style }, 2 * SAMPLE)).filter(
            (r) => nicknameOf(r).length
        );
        expect(named.length).toBeGreaterThan(50);
        for (const result of named) {
            expect(isBuilt(nicknameOf(result)), result.name).toBe(false);
            expect(generatorFor("svirfneblin").getPartTabs(result, "nickname")).toEqual([]);
        }
        const change = generatorFor("svirfneblin").optionsFor(named[0], "nickname", { expanded: true });
        expect(change.length).toBeGreaterThan(1);
    });
});

describe.each(LINEAGES)("keeping and changing parts of a built %s name", (lineage) => {
    const gen = generatorFor(lineage);
    const women = rolls[lineage].filter((r) => r.sex === "female" && isBuilt(familyOf(r)));
    const ofLength = (length) => women.find((r) => isBuilt(givenOf(r)) && givenOf(r).length === length);
    const wild = (options, size = 60) => sample(gen, size, { style: "feminine", expanded: true, ...options });
    const lengthsWith = (options) => new Set(wild(options).map((r) => givenOf(r).length));

    it("keeps a locked component in its place while the rest changes", () => {
        const named = ofLength(3);
        for (const kept of [...givenOf(named), ...familyOf(named)]) {
            expectKeepsPart((locks) => wild({ reshape: true, locks }), named, kept);
        }
    });

    it("keeps the length around a lock unless the roll may reshape it, and never drops a locked component", () => {
        const named = ofLength(3);
        const [first, second, third] = givenOf(named).map((p) => p.key);
        expect(lengthsWith({ locks: keep(named, first) })).toEqual(new Set([3]));
        expect(lengthsWith({ reshape: true, locks: keep(named, first) })).toEqual(new Set([1, 2, 3]));
        expect(lengthsWith({ reshape: true, locks: keep(named, third) })).toEqual(new Set([3]));
        const middle = lengthsWith({ reshape: true, locks: keep(named, second) });
        expect(middle.has(1)).toBe(false);
        expect(middle.has(3)).toBe(true);
    });

    it("swaps in only the chosen component, and offers what can stand there", () => {
        for (const named of [1, 2, 3].map(ofLength)) {
            for (const part of [...givenOf(named), ...familyOf(named)]) {
                expectSwapsOnly(gen, named, part);
            }
        }
    });

    it("switches the first name and the clan name between published and constructed", () => {
        const random = seededRandom(5);
        const named = ofLength(2);
        for (const section of [SECTION.GIVEN, SECTION.FAMILY]) {
            const [part] = partsIn(named, section);
            const tabs = gen.getPartTabs(named, part.key, new Set(), { expanded: true });
            expect(tabs.map((t) => t.label)).toEqual(["Published", "Constructed"]);
            const published = gen.generateKindChange(named, part.key, tabs[0].options[0], { random });
            expect(partsIn(published, section)).toEqual([tabs[0].options[0]]);
            const { options } = gen.getPartTabs(published, partsIn(published, section)[0].key, new Set(), {
                expanded: true
            })[1];
            const rebuilt = gen.generateKindChange(published, partsIn(published, section)[0].key, options[3], {
                random
            });
            expect(partsIn(rebuilt, section)[0]).toEqual(options[3]);
        }
    });
});

describe("changing a component of a gnome's first name", () => {
    const gen = generatorFor(SURFACE);

    it("keeps every joining letter that still fits", () => {
        const named = rolls[SURFACE].find(
            (r) => allIn(r, SECTION.GIVEN).filter((p) => p.kind === KIND.JOINT).length === 2
        );
        const jointsOf = (r) => allIn(r, SECTION.GIVEN).filter((p) => p.kind === KIND.JOINT);
        const [first] = givenOf(named);
        for (const option of gen.optionsFor(named, first.key))
            expect(jointsOf(gen.generatePartChange(named, first.key, option))).toEqual(jointsOf(named));
    });

    it("offers endings only where the last component stands", () => {
        const printed = textsOf(tableOf(SURFACE, "given").prefixes);
        const named = rolls[SURFACE].find((r) => r.sex === "female" && isBuilt(givenOf(r)) && givenOf(r).length === 2);
        const [first, last] = givenOf(named);
        const plain = (key) => gen.optionsFor(named, key).every((o) => printed.has(o.text));
        expect([plain(first.key), plain(last.key)]).toEqual([true, false]);
    });

    it("offers a nickname in place of a nickname, and an epithet in place of an epithet, built ones included", () => {
        const wild = { expanded: true };
        const find = (accepts) => rolls[SURFACE].find((r) => nicknameOf(r).length && accepts(nicknameOf(r)));
        const published = find(([p]) => p.key === "nickname" && !describesBearer(p.text));
        const epithet = find(([p]) => describesBearer(p.text));
        const built = find(isBuilt);
        const kindsIn = (options) => new Set(options.map((o) => describesBearer(o.text)));
        expect(kindsIn(gen.optionsFor(published, "nickname", wild))).toEqual(new Set([false]));
        expect(kindsIn(gen.optionsFor(epithet, "nickname", wild))).toEqual(new Set([true]));
        const [toPublished] = gen.getPartTabs(built, nicknameOf(built)[0].key, new Set(), wild);
        expect(kindsIn(toPublished.options)).toEqual(new Set([false]));
        expect(gen.getPartTabs(published, "nickname", new Set(), wild)).toHaveLength(2);
        // no table builds an epithet
        expect(gen.getPartTabs(epithet, "nickname", new Set(), wild)).toEqual([]);
    });
});

it("names each part for what it is, each under its own key", () => {
    const all = LINEAGES.flatMap((lineage) => rolls[lineage]);
    expect(new Set(all.flatMap((r) => r.parts.map((p) => p.role)))).toEqual(
        new Set([
            "first name",
            "prefix",
            "suffix",
            "joining letter",
            "space",
            "clan name",
            "clan name prefix",
            "clan name suffix",
            "nickname",
            "epithet",
            "nickname’s first word",
            "nickname’s second word"
        ])
    );
    for (const { parts, name } of all) expect(new Set(parts.map((p) => p.key)).size, name).toBe(parts.length);
});

// saved names and locks carry these
it.each(LINEAGES)("%s: a built name has the lineage, keys and shapes that saved names keep", (lineage) => {
    const isAllBuilt = (r) => givenOf(r).length === 2 && isBuilt(givenOf(r)) && isBuilt(familyOf(r));
    const named = rolls[lineage].find(isAllBuilt);
    expect(named.subrace).toBe(lineage);
    expect([...givenOf(named), ...familyOf(named)].map((p) => p.key)).toEqual(["g0", "g1", "c0", "c1"]);
    expect([named.shape, named.familyShape]).toEqual([
        [KIND.PREFIX, KIND.SUFFIX],
        [KIND.PREFIX, KIND.SUFFIX]
    ]);
    const published = rolls[lineage].find((r) => !isBuilt(familyOf(r)));
    expect(familyOf(published).map((p) => p.key)).toEqual(["clan"]);
    expect(generatorFor(lineage).optionsFor(named, "no_such_part")).toEqual([]);
});

it("reads the first-name table wherever it stands in the data", () => {
    const { gnome } = data;
    const reversed = { ...data, gnome: { ...gnome, tables: [...gnome.tables].reverse() } };
    const [name] = sample(createGeneratorFor(reversed)(SURFACE), 1, { style: "feminine", expanded: true });
    expect(name.subrace).toBe(SURFACE);
});

it("says a gnome name could not be made when the locks allow none", () => {
    const named = rolls.svirfneblin.find((r) => r.sex === "female" && isBuilt(givenOf(r)) && givenOf(r).length === 2);
    const [first] = givenOf(named);
    const locks = { ...keep(named, first.key), g1: { ...first, key: "g1" } };
    const random = seededRandom(1);
    expect(() => generatorFor("svirfneblin").generate({ style: "feminine", expanded: true, locks, random })).toThrow(
        /a gnome name.*Try unlocking/s
    );
});
