import { describe, expect, it } from "vitest";
import { DragonbornNameGenerator } from "../../js/core/DragonbornNameGenerator.js";
import { DRAGONBORN_LINEAGE_RULES } from "../../js/core/dragonbornLineages.js";
import { createGeneratorFor } from "../../js/core/generators.js";
import { getLocks } from "../../js/core/nameEditing.js";
import { METHOD, SECTION } from "../../js/core/nameParts.js";
import { getLineage } from "../../js/core/species.js";
import { validateSpelling } from "../../js/core/spelling.js";
import {
    expectFirstNames,
    firstNamePoolsByStyle,
    publishedName,
    readLineageData,
    readSpeciesData
} from "../helpers/nameData.js";
import { seededRandom } from "../helpers/random.js";

const TYMANTHER = "tymanther";
const SAMPLE = 400;
const STYLES = ["feminine", "masculine"];
const data = readLineageData(TYMANTHER);
const POOLS = firstNamePoolsByStyle(data.names);
const CLANS = new Set(data.names.filter((n) => n.type === "family").map((n) => n.text));

const generator = () => createGeneratorFor(readSpeciesData())(TYMANTHER);
const sampleOf = (options, gen = generator()) => {
    const random = seededRandom(17);
    return Array.from({ length: SAMPLE }, () => gen.generate({ random, ...options }));
};
const clanOf = (result) => result.parts.find((p) => p.key === "clan");
const firstNameParts = (result) => result.parts.filter((p) => p.section === SECTION.GIVEN && p.role !== "space");
const firstNameText = (result) => result.name.slice(clanOf(result).text.length + 1);

describe("a dragonborn name: clan name first, then the personal name", () => {
    it.each(STYLES)("%s: a published clan, a space, then the first name", (style) => {
        for (const result of sampleOf({ style })) {
            const [clan, space, ...rest] = result.parts;
            expect(clan.key, result.name).toBe("clan");
            expect(CLANS.has(clan.text), result.name).toBe(true);
            expect(clan.section).toBe(SECTION.FAMILY);
            expect(space.role).toBe("space");
            expect(rest.every((p) => p.section === SECTION.GIVEN)).toBe(true);
            expect(result.name).toBe(`${clan.text} ${firstNameText(result)}`);
            expect(result.subrace).toBe(TYMANTHER);
        }
    });

    it("gives a clan the meanings Erin M. Evans published for it, each with its source", () => {
        const clans = new Map(sampleOf({ style: "masculine" }).map((r) => [clanOf(r).text, clanOf(r)]));
        const named = (text) => clans.get(text);
        expect(named("Kepeshkmolik")).toMatchObject({
            meaning: "storm skin",
            meaningSource: "Lonely Planet Vayemniri (blog by Erin M. Evans, Realms novelist, 2015)",
            otherMeanings: [
                {
                    meaning: "lightning hide",
                    meaningSource:
                        "On Playing a Dragonborn in the Forgotten Realms: Part 1 (blog by Erin M. Evans, Realms novelist, 2015)"
                }
            ]
        });
        expect(named("Verthisathurgiesh").meaning).toBe("the Crippled Mountain");
        expect(named("Delmirev")).not.toHaveProperty("meaning");
    });

    it("names in the meanings note exactly the names that have a published meaning", () => {
        const { meaningsNote } = getLineage(TYMANTHER).species;
        const named = data.names.filter((n) => n.meaning);
        expect(named.every((n) => n.type === "family")).toBe(true);
        const clansInNote = [...CLANS].filter((clan) => meaningsNote.includes(clan));
        expect(clansInNote.sort()).toEqual(named.map((n) => n.text).sort());
    });

    it("draws every clan in time", () => {
        const drawn = new Set(sampleOf({ style: "masculine" }).map((r) => clanOf(r).text));
        expect(drawn.size).toBeGreaterThan(CLANS.size * 0.9);
    });
});

describe("first names by the requested sex", () => {
    it.each(STYLES)("%s: only published names of that sex, by default", (style) =>
        expectFirstNames(sampleOf({ style }), POOLS[style], (result) => firstNameParts(result)[0])
    );

    it("says the published female names are few, so repeats are expected, and the male names are not", () => {
        const gen = generator();
        expect(gen.hasSmallPool("feminine")).toBe(true);
        expect(gen.hasSmallPool("masculine")).toBe(false);
    });
});

describe("with Wild Magic", () => {
    const { spelling } = DRAGONBORN_LINEAGE_RULES[TYMANTHER];

    it("builds some first names from an opening and an ending of published ones, within the measured limits", () => {
        const results = sampleOf({ style: "feminine", expanded: true });
        const built = results.filter((r) => r.shape);
        expect(built.length).toBeGreaterThan(SAMPLE * 0.3);
        expect(results.length - built.length).toBeGreaterThan(SAMPLE * 0.3);
        for (const result of built) {
            const parts = firstNameParts(result);
            expect(parts.map((p) => p.method)).toEqual([METHOD.SPLIT, METHOD.SPLIT]);
            expect(validateSpelling(firstNameText(result).toLowerCase(), spelling), result.name).toBe(true);
        }
    });

    it.each(STYLES)("%s: draws whole only published first names, never a clan", (style) => {
        const given = new Set(data.names.filter((n) => n.type === "given").map((n) => n.text));
        const whole = sampleOf({ style, expanded: true }).filter((r) => !r.shape);
        for (const result of whole) expect(given.has(firstNameText(result)), result.name).toBe(true);
    });

    it("never derives a female name from a male one (that rule is the orcs')", () => {
        for (const result of sampleOf({ style: "feminine", expanded: true }))
            expect(firstNameParts(result).some((p) => p.method === METHOD.DERIVED)).toBe(false);
    });

    it("marks a built first name that matches a published one as published, with its books", () => {
        const published = new Set(data.names.filter((n) => n.type === "given").map((n) => n.text));
        const built = Array.from({ length: 6 }, (_, i) => sampleOf({ style: STYLES[i % 2], expanded: true }))
            .flat()
            .filter((r) => r.shape);
        const matching = built.filter((r) => published.has(firstNameText(r)));
        expect(matching.length, "the sample must build a published name, or this proves nothing").toBeGreaterThan(0);
        for (const result of built)
            expect(Boolean(result.published?.sources.length), result.name).toBe(published.has(firstNameText(result)));
    });

    it("keeps a locked built slot, and a locked published first name, through Wild Magic rolls", () => {
        const gen = generator();
        const results = sampleOf({ style: "masculine", expanded: true }, gen);
        const built = results.find((r) => r.shape);
        const whole = results.find((r) => !r.shape);
        const random = seededRandom(9);
        for (const [start, key] of [
            [built, "g0"],
            [built, "g1"],
            [whole, "given"]
        ]) {
            const locks = getLocks(start, new Set([key]));
            for (let i = 0; i < 30; i++) {
                const rolled = gen.generate({ style: "masculine", expanded: true, reshape: true, locks, random });
                expect(rolled.parts.find((p) => p.key === key)?.text, rolled.name).toBe(locks[key].text);
            }
        }
    });

    it("changes one built slot and keeps the clan and the other slot", () => {
        const gen = generator();
        const built = sampleOf({ style: "feminine", expanded: true }, gen).find((r) => r.shape);
        const keep = (key) => built.parts.find((p) => p.key === key).text;
        const [choice] = gen.optionsFor(built, "g1").filter((o) => o.text !== keep("g1"));
        const changed = gen.generatePartChange(built, "g1", choice);
        expect(changed.parts.find((p) => p.key === "g1").text).toBe(choice.text);
        expect(["clan", "g0"].map((key) => changed.parts.find((p) => p.key === key).text)).toEqual(
            ["clan", "g0"].map(keep)
        );
    });

    it("offers the first name as Published and Constructed tabs, and the clan none", () => {
        const gen = generator();
        const [result] = sampleOf({ style: "masculine" }, gen);
        const tabs = gen.getPartTabs(result, "given", new Set(), { expanded: true });
        expect(tabs.map((t) => t.label)).toEqual(["Published", "Constructed"]);
        expect(gen.getPartTabs(result, "clan", new Set(), { expanded: true })).toEqual([]);
    });
});

describe("changing and keeping parts", () => {
    const gen = generator();
    const [result] = sampleOf({ style: "feminine" }, gen);

    it("offers every clan for the clan, and keeps the first name when one is picked", () => {
        const options = gen.optionsFor(result, "clan");
        expect(new Set(options.map((o) => o.text))).toEqual(CLANS);
        const other = options.find((o) => o.text !== clanOf(result).text);
        const changed = gen.generatePartChange(result, "clan", other);
        expect(clanOf(changed).text).toBe(other.text);
        expect(firstNameText(changed)).toBe(firstNameText(result));
    });

    it("offers every published name of the sex for the first name, and keeps the clan when one is picked", () => {
        const options = gen.optionsFor(result, "given");
        expect(new Set(options.map((o) => o.text))).toEqual(POOLS.feminine);
        const other = options.find((o) => o.text !== firstNameText(result));
        const changed = gen.generatePartChange(result, "given", other);
        expect(firstNameText(changed)).toBe(other.text);
        expect(clanOf(changed).text).toBe(clanOf(result).text);
    });

    it("keeps a locked clan, or a locked first name, through rolls", () => {
        const random = seededRandom(5);
        for (const key of ["clan", "given"]) {
            const locks = getLocks(result, new Set([key]));
            for (let i = 0; i < 20; i++) {
                const rolled = gen.generate({ style: "feminine", locks, reshape: true, random });
                expect(rolled.parts.find((p) => p.key === key).text).toBe(locks[key].text);
            }
        }
    });

    it("refuses a lock on a part dragonborn names do not have", () => {
        const locks = { surname: { key: "surname", text: "Dummik" } };
        expect(() => gen.generate({ style: "feminine", locks, random: seededRandom(1) })).toThrow(
            "Dragonborn names have no such part"
        );
    });

    it("offers no choices for a part it does not hold or one with no picker", () => {
        for (const key of ["nothing", "s1"]) expect(gen.optionsFor(result, key), key).toEqual([]);
    });

    it("has no + or - controls: every dragonborn name has its clan", () => {
        expect(gen.getStructureControls(result)).toEqual([]);
        expect(gen.generateStructureChange(result, "optional")).toBeNull();
    });
});

describe("a small made-up set", () => {
    const rules = DRAGONBORN_LINEAGE_RULES[TYMANTHER];
    const dragonborn = (names) =>
        new DragonbornNameGenerator({ names, tables: [], words: [], split: {}, sources: [] }, rules);
    const clan = (text) => publishedName(text, "family", { form: "draconic" });
    const male = (text) => publishedName(text, "given", { sex: "male", form: "draconic" });

    it("fails plainly when there is no clan to draw", () => {
        const gen = dragonborn([male("Arjhan")]);
        expect(() => gen.generate({ style: "masculine", random: seededRandom(2) })).toThrow(
            "Could not make a dragonborn name"
        );
    });

    it("fails plainly when no first name has the requested sex", () => {
        const gen = dragonborn([male("Arjhan"), clan("Kerrhylon")]);
        expect(() => gen.generate({ style: "feminine", random: seededRandom(2) })).toThrow(/Could not make/);
        expect(gen.generate({ style: "masculine", random: seededRandom(2) }).name).toBe("Kerrhylon Arjhan");
    });
});
