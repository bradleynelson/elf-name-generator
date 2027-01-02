import { describe, expect, it } from "vitest";
import { sample, seededRandom } from "../helpers/random.js";
import {
    expectKeepsPart,
    expectRefusalsToNameTheKind,
    expectSwapsOnly,
    familyOf,
    givenOf,
    isBuilt,
    textIn,
    textsOf
} from "../helpers/sections.js";
import {
    expectFirstNames,
    expectUnstatedNeedWildMagic,
    firstNamePoolsByStyle,
    readLineageData,
    readSpeciesData
} from "../helpers/nameData.js";
import { createGeneratorFor } from "../../js/core/generators.js";
import { getLocks } from "../../js/core/nameEditing.js";
import { KIND, METHOD, SECTION } from "../../js/core/nameParts.js";

const SAMPLE = 1500;
const STYLES = ["feminine", "masculine"];
const generatorFor = createGeneratorFor(readSpeciesData());

describe.each([
    {
        lineage: "half-elf",
        kind: { names: "Half-elf names", what: "a half-elf name" },
        surnames: { share: 2 / 3, words: "two names in three" },
        maxLetters: 12
    },
    {
        lineage: "half-orc",
        kind: { names: "Half-orc names", what: "a half-orc name" },
        surnames: { share: 1 / 4, words: "one name in four" },
        maxLetters: 11
    }
])("$lineage names", ({ lineage, kind, surnames, maxLetters }) => {
    const { names, words } = readLineageData(lineage);
    const generator = () => generatorFor(lineage);
    const sampleOf = (options, size = SAMPLE) => sample(generator(), size, options);
    const publishedFamilies = textsOf(names.filter((n) => n.type === "family"));
    const hasFamily = (result) => familyOf(result).length > 0;

    describe("a name is a first name and sometimes a surname, both published for the species", () => {
        it.each(STYLES)("%s: draws the first names recorded for the sex, and only surnames of the species", (style) => {
            const rolls = sampleOf({ style });
            expectFirstNames(rolls, firstNamePoolsByStyle(names)[style], (r) => givenOf(r)[0]);
            for (const part of rolls.flatMap(familyOf)) {
                expect(part.method).toBe(METHOD.PUBLISHED);
                expect(publishedFamilies.has(part.text), part.text).toBe(true);
            }
        });

        it(`gives about ${surnames.words} a surname, after the first name`, () => {
            const rolls = STYLES.flatMap((style) => sampleOf({ style }));
            const share = rolls.filter(hasFamily).length / rolls.length;
            expect(share).toBeGreaterThan(surnames.share - 0.035);
            expect(share).toBeLessThan(surnames.share + 0.035);
            for (const result of rolls) {
                const texts = [...givenOf(result), ...familyOf(result)].map((p) => p.text);
                expect(result.name).toBe(texts.join(" "));
            }
        });

        it("leaves the surname out on a draw of exactly its share, as shares count the draws below them", () => {
            const atShare = (share) => generator().generate({ style: "feminine", random: () => share });
            expect(hasFamily(atShare(surnames.share))).toBe(false);
            expect(hasFamily(atShare(surnames.share - 0.001))).toBe(true);
        });

        it("says what it cannot do in the species' terms", () => {
            expectRefusalsToNameTheKind(generator(), "feminine", kind);
        });

        it("shows the sources of every part", () => {
            const parts = sampleOf({ style: "feminine" }, 200).flatMap((r) =>
                r.parts.filter((p) => p.kind === KIND.WHOLE)
            );
            for (const part of parts) expect(part.sources.length, part.text).toBeGreaterThan(0);
        });

        it("draws a name whose sex no source states only with Wild Magic", () => {
            expectUnstatedNeedWildMagic(
                names,
                (options) => sampleOf(options),
                (r) => givenOf(r)[0]
            );
        });
    });

    const wild = (options, size = SAMPLE) => sampleOf({ expanded: true, ...options }, size);

    describe("Wild Magic also builds names from published ones", () => {
        const rolls = STYLES.flatMap((style) => wild({ style }));
        const shareBuilt = (sections) => sections.filter(isBuilt).length / sections.length;

        it("builds about half of the first names and half of the surnames", () => {
            for (const share of [shareBuilt(rolls.map(givenOf)), shareBuilt(rolls.filter(hasFamily).map(familyOf))]) {
                // under half: a roll whose built first name breaks a limit starts again
                expect(share).toBeGreaterThan(0.4);
                expect(share).toBeLessThan(0.56);
            }
        });

        it("takes a published name on a draw of exactly the share built", () => {
            const { parts } = generator().generate({ style: "feminine", expanded: true, random: () => 0.5 });
            expect(parts[0].method).toBe(METHOD.PUBLISHED);
        });

        it("lists in the picker's own tab what the plain list offers, names of no stated sex included", () => {
            const [published] = sampleOf({ style: "feminine" }, 1);
            const wildMagic = { expanded: true };
            const own = generator()
                .getPartTabs(published, "given", new Set(), wildMagic)
                .find((tab) => tab.isCurrent);
            expect(own.options).toEqual(generator().optionsFor(published, "given", wildMagic));
            expect(own.options.some((option) => option.needsWildMagic)).toBe(true);
        });

        it("joins the opening of a published first name to the ending of one used for the same sex, no longer than a published one", () => {
            const sexesOf = new Map(names.filter((n) => n.type === "given").map((n) => [n.text, n.sex]));
            for (const result of rolls.filter((r) => isBuilt(givenOf(r)))) {
                const [opening, ending] = givenOf(result);
                expect([opening.method, ending.method]).toEqual([METHOD.SPLIT, METHOD.SPLIT]);
                for (const name of opening.from) expect(name.toLowerCase().startsWith(opening.text)).toBe(true);
                for (const name of ending.from) {
                    expect(name.toLowerCase().endsWith(ending.text)).toBe(true);
                    expect([result.sex, "unisex"]).toContain(sexesOf.get(name));
                }
                expect(textIn(result, SECTION.GIVEN).length).toBeLessThanOrEqual(maxLetters);
            }
        });

        it("rejoins only the words of English surnames, an opening word before a closing one", () => {
            const wordsOf = (use) =>
                new Map(words.filter((w) => w.use === use).map((w) => [w.text.toLowerCase(), w.names]));
            const [firsts, seconds] = [wordsOf("common-first"), wordsOf("common-second")];
            for (const [first, second] of rolls.map(familyOf).filter(isBuilt)) {
                expect(firsts.get(first.text)).toEqual(expect.arrayContaining(first.from));
                expect(seconds.get(second.text)).toEqual(expect.arrayContaining(second.from));
            }
        });

        it("keeps the surname's keys, roles and shape that saved names use", () => {
            const built = rolls.filter((r) => isBuilt(familyOf(r)));
            for (const result of built) {
                expect(familyOf(result).map(({ key, role }) => [key, role])).toEqual([
                    ["n0", "surname prefix"],
                    ["n1", "surname suffix"]
                ]);
                expect(result.familyShape).toEqual(["prefix", "suffix"]);
            }
        });

        it("keeps a locked piece, swaps one piece alone, and removes a built surname", () => {
            const built = rolls.find((r) => isBuilt(givenOf(r)) && isBuilt(familyOf(r)));
            const style = built.sex === "female" ? "feminine" : "masculine";
            for (const part of [...givenOf(built), ...familyOf(built)]) {
                expectKeepsPart((locks) => wild({ style, locks }, 80), built, part);
                const options = expectSwapsOnly(generator(), built, part, { expanded: true });
                expect(options.length).toBeGreaterThan(10);
                expect(new Set(options.map((o) => o.method))).toEqual(new Set([METHOD.SPLIT]));
            }
            const single = generator().generateStructureChange(built, "optional");
            expect([hasFamily(single), givenOf(single)]).toEqual([false, givenOf(built)]);
        });

        it("can start a first name from every opening its picker offers, however long", () => {
            const [published] = sampleOf({ style: "feminine" }, 1);
            const tabs = generator().getPartTabs(published, "given", new Set(), { expanded: true });
            const openings = tabs.flatMap((tab) => tab.options).filter((option) => option.method === METHOD.SPLIT);
            expect(openings.length).toBeGreaterThan(100);
            for (const opening of openings) {
                const changed = generator().generateKindChange(published, "given", opening, {
                    random: seededRandom(3)
                });
                expect(givenOf(changed)[0].text).toBe(opening.text);
            }
        });
    });

    describe("editing a name", () => {
        const rolls = sampleOf({ style: "masculine" }, 60);
        const single = rolls.find((r) => !hasFamily(r));
        const full = rolls.find(hasFamily);

        it("adds or removes the surname and keeps the first name", () => {
            const [control, ...others] = generator().getStructureControls(single, new Set(), {
                random: seededRandom(2)
            });
            expect(control).toMatchObject({ control: "optional", on: false, addLabel: "Add a surname" });
            expect(others).toEqual([]);
            const named = generator().generateStructureChange(single, "optional", { random: seededRandom(2) });
            expect(named.name.startsWith(`${single.name} `)).toBe(true);
            expect(publishedFamilies.has(familyOf(named)[0].text)).toBe(true);
            expect(generator().getStructureControls(named)[0]).toMatchObject({
                on: true,
                analytics: "family_name",
                removeLabel: "Remove the surname"
            });
            expect(generator().generateStructureChange(named, "optional").name).toBe(single.name);
        });

        it("adds only a published surname unless Wild Magic is on", () => {
            const random = seededRandom(4);
            const methodsWith = (options) =>
                new Set(
                    Array.from({ length: 30 }, () =>
                        generator().generateStructureChange(single, "optional", { random, ...options })
                    ).flatMap((named) => familyOf(named).map((part) => part.method))
                );
            expect(methodsWith({})).toEqual(new Set([METHOD.PUBLISHED]));
            expect(methodsWith({ expanded: true })).toContain(METHOD.SPLIT);
        });

        it("never removes a locked surname", () => {
            const locked = new Set(["family"]);
            expect(generator().getStructureControls(full, locked)).toEqual([]);
            expect(generator().generateStructureChange(full, "optional", { locked })).toBeNull();
        });

        it("keeps a locked part on every roll, and a locked surname is never left out", () => {
            const roll = (locks) => sampleOf({ style: "masculine", locks }, 100);
            for (const key of ["given", "family"]) expectKeepsPart(roll, full, { key });
            expect(roll(getLocks(full, new Set(["family"]))).every(hasFamily)).toBe(true);
        });

        it("offers every fitting name for a part, and changes that part alone", () => {
            for (const part of [...givenOf(full), ...familyOf(full)]) {
                expect(expectSwapsOnly(generator(), full, part).length).toBeGreaterThan(100);
            }
        });
    });
});
