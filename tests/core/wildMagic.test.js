import { describe, expect, it } from "vitest";
import { createGeneratorFor } from "../../js/core/generators.js";
import { getLocks } from "../../js/core/nameEditing.js";
import { KIND, METHOD, SECTION } from "../../js/core/nameParts.js";
import { SEX, SUBRACES } from "../../js/core/species.js";
import { needsWildMagic } from "../../js/core/wildMagic.js";
import { readLineageData, readSpeciesData, stylesOf } from "../helpers/nameData.js";
import { sample, seededRandom } from "../helpers/random.js";
import { stargaze } from "../helpers/results.js";

const generatorFor = createGeneratorFor(readSpeciesData());
const roll = (lineage, expanded) =>
    stylesOf(lineage).flatMap((style) => sample(generatorFor(lineage), 200, { style, expanded }));
const waysOf = ({ parts }) =>
    parts.filter(({ kind }) => kind !== KIND.JOINT).map(({ section, kind, method }) => `${section} ${kind} ${method}`);
const NEVER_NEED_IT = ["bahamut", "virtue"];
const generatorOf = Object.fromEntries(SUBRACES.map((lineage) => [lineage, generatorFor(lineage)]));

// Read the picker with Wild Magic off, from several rolls: one leaves out the name of its own parent.
function standardFirstNames(lineage, standard) {
    const isWhole = ({ parts }) => parts.some(({ key }) => key === "given");
    const offeredTo = (sex) =>
        standard
            .filter((result) => result.sex === sex && isWhole(result))
            .slice(0, 5)
            .flatMap((result) => generatorOf[lineage].optionsFor(result, "given").map(({ text }) => text));
    return Object.fromEntries(Object.values(SEX).map((sex) => [sex, new Set(offeredTo(sex))]));
}

describe.each(SUBRACES)("the names of the %s lineage that need Wild Magic", (lineage) => {
    const standard = roll(lineage, false);
    const rolled = roll(lineage, true);

    it("are none of those rolled without it", () => {
        expect(standard.filter(needsWildMagic).map(({ name }) => name)).toEqual([]);
    });

    it("are those rolled with it that no standard roll for the same gender offers", () => {
        const standardWays = new Set(standard.flatMap(waysOf));
        const offered = standardFirstNames(lineage, standard);
        for (const result of rolled) {
            const given = result.parts.find(({ key, method }) => key === "given" && method === "published");
            const isStandard =
                waysOf(result).every((way) => standardWays.has(way)) && (!given || offered[result.sex].has(given.text));
            expect(needsWildMagic(result), `${result.name} (${result.sex})`).toBe(!isStandard);
        }
        expect(rolled.some(needsWildMagic)).toBe(!NEVER_NEED_IT.includes(lineage));
    });
});

const { GIVEN, PHRASE, FAMILY } = SECTION;
const FROM_BOOK_TABLES = [
    ["shield-dwarf", [GIVEN]],
    ["gold-dwarf", [GIVEN]],
    ["duergar", [GIVEN]],
    ["halfling", [GIVEN, PHRASE, FAMILY]],
    ["surface-gnome", [GIVEN, PHRASE]],
    ["svirfneblin", [GIVEN]],
    ["goliath", [GIVEN, PHRASE, FAMILY]]
];

describe.each(FROM_BOOK_TABLES)("the names a book gives %s a table for, without Wild Magic", (lineage, sections) => {
    const rolls = stylesOf(lineage).flatMap((style) => sample(generatorFor(lineage), 1500, { style }));
    const partsIn = (result, section) =>
        result.parts.filter((part) => part.section === section && part.kind !== KIND.JOINT);
    const isBuilt = (parts) => parts.length > 0 && parts[0].kind !== KIND.WHOLE;
    const builtIn = (section) => rolls.filter((result) => isBuilt(partsIn(result, section)));

    it("are built on about half of rolls, and the other names never", () => {
        for (const section of Object.values(SECTION)) {
            const named = rolls.filter((result) => partsIn(result, section).length);
            const share = builtIn(section).length / (named.length || 1);
            if (!sections.includes(section)) expect(share, section).toBe(0);
            else expect(Math.abs(share - 0.5), `${section} ${share}`).toBeLessThan(0.07);
        }
    });

    it("take no component cut from a published name, in a roll or in the picker", () => {
        const isCut = ({ method }) => method === METHOD.SPLIT;
        expect(rolls.flatMap(({ parts }) => parts).filter(isCut)).toEqual([]);
        const gen = generatorOf[lineage];
        for (const section of sections) {
            const whole = rolls.find((result) => partsIn(result, section)[0]?.kind === KIND.WHOLE);
            const [published, constructed] = gen.getPartTabs(whole, partsIn(whole, section)[0].key);
            expect([published.isCurrent, constructed.label]).toEqual([true, "Constructed"]);
            expect(constructed.options.length).toBeGreaterThan(1);
            expect(constructed.options.filter(isCut)).toEqual([]);
            const built = gen.generateKindChange(whole, partsIn(whole, section)[0].key, constructed.options[0], {
                random: seededRandom(1)
            });
            expect(isBuilt(partsIn(built, section))).toBe(true);
            expect(built.parts.filter(isCut)).toEqual([]);
            const [back] = gen.getPartTabs(built, partsIn(built, section)[0].key);
            expect(back.options.filter((part) => part.needsWildMagic)).toEqual([]);
        }
    });
});

it("counts a surname saved as a word pair, which only Wild Magic makes now", () => {
    expect(needsWildMagic({ subrace: "sun-elf", parts: [stargaze()] })).toBe(true);
});

const HAS_WORD_PAIRS = Object.keys(generatorOf).filter((lineage) =>
    readLineageData(lineage).words.some(({ use }) => use === "common-first")
);

describe.each(HAS_WORD_PAIRS)("a %s surname that pairs English words, shown with Wild Magic off", (lineage) => {
    const gen = generatorOf[lineage];
    const { names } = readLineageData(lineage);
    const published = new Set(names.filter(({ type }) => type === "family").map(({ text }) => text.toLowerCase()));
    const surnameOf = ({ parts }) => parts.filter(({ section }) => section === FAMILY);
    const textOf = (result) => surnameOf(result).reduce((text, part) => text + part.text, "");
    const isPair = (result) => surnameOf(result).length === 2 && surnameOf(result).every((p) => p.from && isEnglish(p));
    const isEnglish = ({ from }) => from.every((name) => names.find(({ text }) => text === name)?.form === "common");
    const [style] = stylesOf(lineage);
    const pair = sample(gen, 1500, { style, expanded: true }).find(isPair);

    it("keeps a locked word only in a published surname", () => {
        for (const { key } of surnameOf(pair)) {
            const rolled = sample(gen, 40, { style, locks: getLocks(pair, new Set([key])) });
            expect(rolled.map(textOf).filter((text) => !published.has(text))).toEqual([]);
        }
    });

    it("offers a word only the words it is published with, and the one it has", () => {
        for (const { key, text } of surnameOf(pair)) {
            const options = gen.optionsFor(pair, key);
            expect(options.map((option) => option.text)).toContain(text);
            const others = options.filter((option) => option.text !== text);
            const built = others.map((option) => textOf(gen.generatePartChange(pair, key, option)));
            expect(built.filter((surname) => !published.has(surname))).toEqual([]);
        }
    });

    it("can still be swapped for a published one", () => {
        for (const { key } of surnameOf(pair)) {
            const [back, own] = gen.getPartTabs(pair, key);
            expect([back?.label, back?.isCurrent, own?.isCurrent]).toEqual(["Published", undefined, true]);
            expect(back.options.length).toBeGreaterThan(10);
        }
    });
});
