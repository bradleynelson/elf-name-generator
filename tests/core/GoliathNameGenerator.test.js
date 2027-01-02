import { describe, expect, it } from "vitest";
import { createGeneratorFor } from "../../js/core/generators.js";
import { GOLIATH_LINEAGE_RULES } from "../../js/core/goliathLineages.js";
import { getLocks } from "../../js/core/nameEditing.js";
import { KIND, METHOD, SECTION } from "../../js/core/nameParts.js";
import { VOWELS } from "../../js/core/splitComponents.js";
import {
    expectFirstNames,
    expectUnstatedNeedWildMagic,
    firstNamePoolsByStyle,
    readLineageData,
    readSpeciesData
} from "../helpers/nameData.js";
import { sample, seededRandom } from "../helpers/random.js";
import { expectRefusalsToNameTheKind, wholeOf } from "../helpers/sections.js";

const SAMPLE = 600;
const STYLES = ["unisex", "feminine", "masculine"];
const data = readSpeciesData();
const { names, tables, words } = readLineageData("goliath");
const [syllableTable, nicknameTable] = ["syllable", "nickname"].map((type) => tables.find((t) => t.type === type));
// a new generator each time, so no test depends on names another has drawn
const generator = () => createGeneratorFor(data)("goliath");
const sampleOf = (options, gen = generator(), size = SAMPLE) => sample(gen, size, options);
const wild = (options, gen, size) => sampleOf({ expanded: true, ...options }, gen, size);
const partsIn = (result, section) => result.parts.filter((p) => p.section === section && p.kind !== KIND.JOINT);
const birthOf = (result) => partsIn(result, SECTION.GIVEN);
const nicknameOf = (result) => partsIn(result, SECTION.PHRASE);
const clanOf = (result) => partsIn(result, SECTION.FAMILY);
const isBuilt = (parts) => parts[0].kind !== KIND.WHOLE;
const textOf = (parts) => parts.map((p) => p.text).join("");
const endsInVowel = (text) => VOWELS.includes(text.at(-1).toLowerCase());
const publishedTexts = (list) => new Set(list.map((entry) => entry.text));

describe("a goliath always has all three names, in order: birth name, nickname, clan name", () => {
    it.each(STYLES.flatMap((style) => [false, true].map((expanded) => [style, expanded])))(
        "%s, Wild Magic %s",
        (style, expanded) => {
            for (const result of sampleOf({ style, expanded })) {
                const order = result.parts.filter((p) => p.kind !== KIND.JOINT).map((p) => p.section);
                expect([...new Set(order)], result.name).toEqual([SECTION.GIVEN, SECTION.PHRASE, SECTION.FAMILY]);
            }
        }
    );

    it("offers no way to drop or add one", () => {
        const gen = generator();
        const result = gen.generate({ style: "unisex", random: seededRandom(1) });
        expect(gen.getStructureControls(result)).toEqual([]);
        expect(gen.generateStructureChange(result, "optional")).toBeNull();
    });
});

describe("published goliath names", () => {
    const pools = firstNamePoolsByStyle(names);

    it.each(["feminine", "masculine"])("draws %s birth names from the names of that sex", (style) => {
        expectFirstNames(wholeOf(birthOf, sampleOf({ style })), pools[style], (result) => birthOf(result)[0]);
    });

    it("draws every birth name as unisex, since they are rarely linked to gender", () => {
        const rolled = wholeOf(birthOf, sampleOf({ style: "unisex" }, undefined, 6000));
        const drawn = new Set(rolled.map((r) => birthOf(r)[0].text));
        expect(drawn).toEqual(publishedTexts(names.filter((n) => n.type === "given")));
    });

    it("draws whole nicknames and clan names only from the published ones", () => {
        const [nicknames, clans] = [publishedTexts(words), publishedTexts(names.filter((n) => n.type === "family"))];
        const rolled = sampleOf({ style: "unisex" });
        for (const result of wholeOf(nicknameOf, rolled))
            expect(nicknames.has(textOf(nicknameOf(result))), result.name).toBe(true);
        for (const result of wholeOf(clanOf, rolled)) expect(clans.has(textOf(clanOf(result))), result.name).toBe(true);
    });

    it("draws a birth name of no stated sex for either sex only with Wild Magic", () => {
        expectUnstatedNeedWildMagic(names, sampleOf, (r) => birthOf(r)[0]);
    });
});

describe("names built from the tables of Races of Stone", () => {
    const { birthName, clanName } = GOLIATH_LINEAGE_RULES.goliath.syllables;
    const firstColumn = new Set(syllableTable.syllables.map((s) => s.text));
    const secondColumn = new Set(syllableTable.syllables.map((s) => s.afterConsonant));
    const rolls = STYLES.flatMap((style) => wild({ style }));
    const built = (section) => rolls.map((r) => partsIn(r, section)).filter(isBuilt);

    it("builds about half of each of the three names", () => {
        for (const section of [SECTION.GIVEN, SECTION.PHRASE, SECTION.FAMILY]) {
            expect(built(section).length / rolls.length, section).toBeGreaterThan(0.4);
            expect(built(section).length / rolls.length, section).toBeLessThan(0.6);
        }
    });

    it("gives a birth name two or three syllables, never the table's four", () => {
        expect(birthName).toEqual({ min: 2, max: 3 });
        expect(new Set(built(SECTION.GIVEN).map((parts) => parts.length))).toEqual(new Set([2, 3]));
    });

    it("gives a clan name five syllables or more, ending in a vowel", () => {
        expect(clanName).toEqual({ min: 5, max: 7, endsInVowel: true });
        const clans = built(SECTION.FAMILY);
        expect(new Set(clans.map((parts) => parts.length))).toEqual(new Set([5, 6, 7]));
        for (const parts of clans) expect(endsInVowel(textOf(parts)), textOf(parts)).toBe(true);
    });

    it("takes the second column after a consonant, and the first anywhere else", () => {
        for (const parts of [...built(SECTION.GIVEN), ...built(SECTION.FAMILY)]) {
            parts.forEach((part, index) => {
                const followsConsonant = index > 0 && !endsInVowel(parts[index - 1].text);
                const column = followsConsonant ? secondColumn : firstColumn;
                expect(column.has(part.text), `${textOf(parts)}: ${part.text}`).toBe(true);
            });
        }
    });

    it("joins a nickname's two words from one set, the second in lower case", () => {
        const nicknames = STYLES.flatMap((style) => sampleOf({ style })).map(nicknameOf);
        for (const [first, second] of nicknames.filter(isBuilt)) {
            const isOneSet = nicknameTable.sets.some(
                (set) => set.first.includes(first.text) && set.second.some((w) => w.toLowerCase() === second.text)
            );
            expect(isOneSet, first.text + second.text).toBe(true);
        }
    });

    it("never runs a letter three times (Tallleaper, Clifffinder)", () => {
        for (const result of rolls) expect(result.name).not.toMatch(/(.)\1\1/i);
    });

    it("keeps Father for men and Mother for women, and neither for unisex", () => {
        const endings = (style) =>
            new Set(
                wild({ style }, undefined, 6000)
                    .map((r) => nicknameOf(r)[1]?.text)
                    .filter(Boolean)
            );
        const has = (style) => ["father", "mother"].filter((word) => endings(style).has(word));
        expect(has("masculine")).toEqual(["father"]);
        expect(has("feminine")).toEqual(["mother"]);
        expect(has("unisex")).toEqual([]);
    });

    it("credits the book for each part, with no meaning of its own", () => {
        for (const part of rolls.flatMap((r) => r.parts).filter((p) => p.method === METHOD.TABLE)) {
            expect(part.sources.map((s) => s.title)).toEqual(["Races of Stone (3.5e)"]);
            expect(part.meaning).toBeUndefined();
        }
    });
});

it("finds each printed table by its type, whatever the data's order", () => {
    const { tables: inOrder } = data.goliath;
    const reversed = createGeneratorFor({ ...data, goliath: { ...data.goliath, tables: inOrder.toReversed() } });
    const namesFrom = (gen) => wild({ style: "unisex" }, gen, 40).map((r) => r.name);
    expect(namesFrom(reversed("goliath"))).toEqual(namesFrom(generator()));
});

it("says what it cannot do in goliath terms", () => {
    expectRefusalsToNameTheKind(generator(), "unisex", { names: "Goliath names", what: "a goliath name" });
});

describe("keeping and changing parts of a built name", () => {
    const gen = generator();
    const builtRoll = sampleOf({ style: "unisex" }, gen).find((r) =>
        [birthOf(r), nicknameOf(r), clanOf(r)].every(isBuilt)
    );
    const wholeRoll = sampleOf({ style: "unisex" }, gen).find((r) =>
        [birthOf(r), nicknameOf(r), clanOf(r)].every((parts) => !isBuilt(parts))
    );
    const lockedKeys = (result, key) => getLocks(result, new Set([key]));

    it("keeps a locked syllable in its place and joins the rest to it", () => {
        const last = clanOf(builtRoll).at(-1);
        for (const reshape of [true, false]) {
            for (const result of wild({ style: "unisex", reshape, locks: lockedKeys(builtRoll, last.key) }, gen, 60)) {
                expect(result.parts.find((p) => p.key === last.key)).toEqual(last);
                expect(endsInVowel(result.name), result.name).toBe(true);
            }
        }
    });

    it("keeps the clan's length unless the roll may reshape it", () => {
        const [first] = clanOf(builtRoll);
        const lengths = (reshape) =>
            new Set(
                wild({ style: "unisex", reshape, locks: lockedKeys(builtRoll, first.key) }, gen, 80).map(
                    (r) => clanOf(r).length
                )
            );
        expect(lengths(false)).toEqual(new Set([clanOf(builtRoll).length]));
        expect(lengths(true).size).toBeGreaterThan(1);
    });

    it("offers for a nickname's word only words that share a set with the other", () => {
        const [first, second] = nicknameOf(builtRoll);
        const offered = gen.optionsFor(builtRoll, first.key).map((p) => p.text);
        const sets = nicknameTable.sets.filter((s) => s.second.some((w) => w.toLowerCase() === second.text));
        expect(offered).toContain(first.text);
        expect(offered.filter((text) => !sets.some((s) => s.first.includes(text)))).toEqual([]);
    });

    it.each([SECTION.GIVEN, SECTION.PHRASE, SECTION.FAMILY])("switches the %s between its two kinds", (section) => {
        const random = seededRandom(5);
        const [part] = partsIn(builtRoll, section);
        const tabs = gen.getPartTabs(builtRoll, part.key, new Set(), { expanded: true });
        expect(tabs.map((t) => [t.label, Boolean(t.isCurrent)])).toEqual([
            ["Published", false],
            ["Constructed", true]
        ]);
        const published = gen.generateKindChange(builtRoll, part.key, tabs[0].options[0], { random });
        expect(partsIn(published, section)).toEqual([tabs[0].options[0]]);
        const [whole] = partsIn(published, section);
        const openings = gen.getPartTabs(published, whole.key, new Set(), { expanded: true })[1].options;
        const rebuilt = gen.generateKindChange(published, whole.key, openings[3], { random });
        expect(partsIn(rebuilt, section)[0]).toEqual(openings[3]);
        expect(isBuilt(partsIn(rebuilt, section))).toBe(true);
        expect(partsIn(rebuilt, section).length).toBeGreaterThan(1);
    });

    it("offers no switch that would drop a lock", () => {
        const [part] = birthOf(builtRoll);
        const [published] = gen.getPartTabs(builtRoll, part.key, new Set([part.key]), { expanded: true });
        expect(published.options).toEqual([]);
    });

    it("names each part for what it is, each under its own key", () => {
        const rolesIn = (result) => result.parts.filter((p) => p.kind !== KIND.JOINT).map((p) => p.role);
        const published = wholeRoll;
        expect(rolesIn(published)).toEqual(["birth name", "nickname", "clan name"]);
        expect(new Set(rolesIn(builtRoll))).toEqual(
            new Set(["birth name syllable", "nickname’s first word", "nickname’s second word", "clan name syllable"])
        );
        for (const { parts } of [published, builtRoll])
            expect(new Set(parts.map((p) => p.key)).size).toBe(parts.length);
    });

    it("keeps a locked whole name and rolls the other two", () => {
        const published = wholeRoll;
        for (const section of [SECTION.GIVEN, SECTION.PHRASE, SECTION.FAMILY]) {
            const [kept] = partsIn(published, section);
            const results = wild({ style: "unisex", locks: lockedKeys(published, kept.key) }, gen, 40);
            for (const result of results) expect(partsIn(result, section)).toEqual([kept]);
            expect(new Set(results.map((r) => r.name)).size).toBeGreaterThan(20);
        }
    });

    it("offers for a syllable only those of the column its neighbor calls for, and swaps in just that one", () => {
        const parts = clanOf(builtRoll);
        parts.forEach((part, index) => {
            const followsConsonant = index > 0 && !endsInVowel(parts[index - 1].text);
            const column = syllableTable.syllables.map((s) => (followsConsonant ? s.afterConsonant : s.text));
            const options = gen.optionsFor(builtRoll, part.key);
            expect(options.length).toBeGreaterThan(1);
            for (const option of options) {
                expect(column).toContain(option.text);
                const changed = gen.generatePartChange(builtRoll, part.key, option);
                const expected = parts.map((p) => (p.key === part.key ? option.text : p.text));
                expect(clanOf(changed).map((p) => p.text)).toEqual(expected);
                expect([birthOf(changed), nicknameOf(changed)]).toEqual([birthOf(builtRoll), nicknameOf(builtRoll)]);
                expect(endsInVowel(changed.name), changed.name).toBe(true);
            }
        });
    });

    it("offers no syllable that would leave the next one in the wrong column", () => {
        const isRightAfter = (previous, { text }) =>
            syllableTable.syllables.some((s) => (endsInVowel(previous) ? s.text : s.afterConsonant) === text);
        for (const result of wild({ style: "unisex" }, gen, 200).filter((r) => isBuilt(birthOf(r)))) {
            const [first, second] = birthOf(result);
            for (const option of gen.optionsFor(result, first.key)) {
                expect(isRightAfter(option.text, second), `${option.text}-${second.text}`).toBe(true);
            }
        }
    });

    it("offers a woman no Father, and every published name of her sex or none stated, with Wild Magic", () => {
        const result = wild({ style: "feminine" }, gen, 200).find((r) => [birthOf(r), nicknameOf(r)].every(isBuilt));
        const texts = (key) => gen.optionsFor(result, key, { expanded: true }).map((p) => p.text);
        expect(texts(nicknameOf(result)[1].key)).not.toContain("father");
        const [{ options }] = gen.getPartTabs(result, birthOf(result)[0].key, new Set(), { expanded: true });
        const suits = names.filter((n) => n.type === "given" && n.sex !== "male");
        expect(new Set(options.map((p) => p.text))).toEqual(publishedTexts(suits));
    });

    it("offers a locked name no switch, whichever tab is open", () => {
        const published = wholeRoll;
        const { key } = birthOf(published)[0];
        const [current, other] = gen.getPartTabs(published, key, new Set([key]), { expanded: true });
        expect([current.isCurrent, current.options.length > 1, other.options]).toEqual([true, true, []]);
    });

    it("lets a birth name end, and a clan name's other syllables end, in a consonant", () => {
        const rolls = wild({ style: "unisex" }, gen);
        const births = rolls.map(birthOf).filter(isBuilt);
        const clans = rolls.map(clanOf).filter(isBuilt);
        expect(births.some((parts) => !endsInVowel(textOf(parts)))).toBe(true);
        expect(clans.some((parts) => parts.slice(0, -1).some((p) => !endsInVowel(p.text)))).toBe(true);
    });

    it("records the shape of a built name only, and keeps a birth name's length around a lock", () => {
        const published = wholeRoll;
        expect(published).not.toHaveProperty("shape");
        expect(published).not.toHaveProperty("familyShape");
        const kindsOf = (parts) => parts.map((p) => p.kind);
        expect(builtRoll.shape).toEqual(kindsOf(birthOf(builtRoll)));
        expect(builtRoll.familyShape).toEqual(kindsOf(clanOf(builtRoll)));
        const locks = lockedKeys(builtRoll, birthOf(builtRoll)[0].key);
        const lengths = wild({ style: "unisex", locks }, gen, 40).map((r) => birthOf(r).length);
        expect(new Set(lengths)).toEqual(new Set([birthOf(builtRoll).length]));
    });

    it("offers a whole name the other whole names", () => {
        const texts = gen.optionsFor(wholeRoll, clanOf(wholeRoll)[0].key).map((p) => p.text);
        expect(new Set(texts)).toEqual(publishedTexts(names.filter((n) => n.type === "family")));
    });

    it("says when a built birth name is also a published one", () => {
        const rolls = wild({ style: "unisex" }, generator(), 20000);
        const published = new Map(names.filter((n) => n.type === "given").map((n) => [n.text.toLowerCase(), n]));
        const matches = rolls.filter((r) => isBuilt(birthOf(r)) && published.has(textOf(birthOf(r))));
        expect(matches.length).toBeGreaterThan(0);
        for (const match of matches)
            expect(match.published.sources).toEqual(published.get(textOf(birthOf(match))).sources);
    });
});
