import { describe, expect, it } from "vitest";
import { createGeneratorFor } from "../../js/core/generators.js";
import { getLocks } from "../../js/core/nameEditing.js";
import { METHOD, SECTION } from "../../js/core/nameParts.js";
import { getLineage } from "../../js/core/species.js";
import { validateSpelling } from "../../js/core/spelling.js";
import { TIEFLING_LINEAGE_RULES } from "../../js/core/tieflingLineages.js";
import { expectFirstNames, firstNamePoolsByStyle, readLineageData, readSpeciesData } from "../helpers/nameData.js";
import { seededRandom } from "../helpers/random.js";
import { expectRefusalsToNameTheKind } from "../helpers/sections.js";

const SAMPLE = 400;
const SEXED = ["feminine", "masculine"];
const data = readSpeciesData();
// a new generator each time, so no test depends on names another has drawn
const generator = (lineage) => createGeneratorFor(data)(lineage);
const sampleOf = (lineage, options, gen = generator(lineage), size = SAMPLE) => {
    const random = seededRandom(17);
    return Array.from({ length: size }, () => gen.generate({ random, ...options }));
};
const wholeName = (result) => result.parts[0];

describe("a tiefling name is one name, with no family name", () => {
    it.each([
        ["infernal", "feminine"],
        ["infernal", "masculine"],
        ["virtue", "unisex"]
    ])("%s, %s", (lineage, style) => {
        const gen = generator(lineage);
        for (const expanded of [false, true]) {
            for (const result of sampleOf(lineage, { style, expanded }, gen)) {
                expect(result.name).not.toContain(" ");
                expect(result.subrace).toBe(lineage);
                expect(result.parts.every((p) => p.section === SECTION.GIVEN)).toBe(true);
                expect(gen.getStructureControls(result)).toEqual([]);
                expect(gen.generateStructureChange(result, "optional")).toBeNull();
            }
        }
    });
});

it("says what it cannot do in tiefling terms", () => {
    expectRefusalsToNameTheKind(generator("infernal"), "feminine", {
        names: "Tiefling names",
        what: "a tiefling name"
    });
});

it("the meanings note is true: no tiefling name comes with a meaning", () => {
    expect(getLineage("infernal").species.meaningsNote).toContain("don’t give their meanings");
    expect(data.tiefling.names.filter((n) => n.meaning)).toEqual([]);
});

describe("Infernal names follow the chosen gender", () => {
    const pools = firstNamePoolsByStyle(readLineageData("infernal").names);

    it.each(SEXED)("%s: only published names of that gender, by default", (style) =>
        expectFirstNames(sampleOf("infernal", { style }), pools[style], wholeName)
    );

    it("leave a name with no stated gender to Wild Magic", () => {
        const unstated = new Set(readLineageData("infernal").names.flatMap((n) => (n.sex ? [] : [n.text])));
        const offered = (expanded) => {
            const gen = generator("infernal");
            const [shown] = sampleOf("infernal", { style: "feminine" }, gen);
            return gen.optionsFor(shown, "given", { expanded }).filter((p) => unstated.has(p.text)).length;
        };
        expect(unstated.size).toBeGreaterThan(0);
        expect([offered(false), offered(true)]).toEqual([0, unstated.size]);
    });

    it("are not offered as unisex, as every list gives them by gender", () => {
        expect(() => generator("infernal").generate({ style: "unisex" })).toThrow("female or male");
    });
});

describe("Infernal names with Wild Magic", () => {
    const published = new Set(readLineageData("infernal").names.map((n) => n.text));
    const { spelling } = TIEFLING_LINEAGE_RULES.infernal;

    it.each(SEXED)("%s: some are built from an opening and an ending of published ones, within the limits", (style) => {
        const results = sampleOf("infernal", { style, expanded: true });
        const built = results.filter((r) => r.shape);
        // about half: neither kind is rare
        expect(Math.abs(built.length / SAMPLE - 0.5)).toBeLessThan(0.15);
        for (const result of built) {
            expect(result.parts.map((p) => p.method)).toEqual([METHOD.SPLIT, METHOD.SPLIT]);
            expect(validateSpelling(result.name.toLowerCase(), spelling), result.name).toBe(true);
            expect(Boolean(result.published), result.name).toBe(published.has(result.name));
        }
    });

    it("cuts components from Infernal names only, never from a virtue name", () => {
        const cutFrom = sampleOf("infernal", { style: "feminine", expanded: true }).flatMap((r) =>
            r.parts.flatMap((p) => (p.method === METHOD.SPLIT ? p.from : []))
        );
        expect(cutFrom.length).toBeGreaterThan(0);
        expect(cutFrom.filter((name) => !published.has(name))).toEqual([]);
    });

    it("changes one component and keeps the other, and keeps a locked one through rolls", () => {
        const gen = generator("infernal");
        const built = sampleOf("infernal", { style: "masculine", expanded: true }, gen).find((r) => r.shape);
        const [opening, ending] = built.parts;
        const choice = gen.optionsFor(built, ending.key, { expanded: true }).find((p) => p.text !== ending.text);
        expect(gen.generatePartChange(built, ending.key, choice).parts.map((p) => p.text)).toEqual([
            opening.text,
            choice.text
        ]);
        const locks = getLocks(built, new Set([opening.key]));
        const random = seededRandom(9);
        for (let i = 0; i < 30; i++) {
            const rolled = gen.generate({ style: "masculine", expanded: true, reshape: true, locks, random });
            expect(rolled.parts[0].text).toBe(opening.text);
        }
    });

    it("switches a published name to one built on a chosen opening", () => {
        const gen = generator("infernal");
        const whole = sampleOf("infernal", { style: "feminine" }, gen)[0];
        const tabs = gen.getPartTabs(whole, "given", new Set(), { expanded: true });
        expect(tabs.length).toBe(2);
        const [opening] = tabs.find((tab) => !tab.isCurrent).options;
        const changed = gen.generateKindChange(whole, "given", opening, { expanded: true, random: seededRandom(3) });
        expect(changed.parts[0].text).toBe(opening.text);
    });
});

describe("virtue names", () => {
    const words = new Set(readLineageData("virtue").names.map((n) => n.text));

    it("draw from every one of them, all unisex, as the books give them no gender", () => {
        const results = sampleOf("virtue", { style: "unisex" }, generator("virtue"), 4 * SAMPLE);
        expect(new Set(results.map((r) => r.name))).toEqual(words);
        expect(new Set(results.map((r) => r.sex))).toEqual(new Set(["unisex"]));
    });

    it.each(SEXED)("are not offered as %s", (style) => {
        expect(() => generator("virtue").generate({ style })).toThrow("unisex");
    });

    it("are always whole published words: Wild Magic changes nothing", () => {
        const plain = sampleOf("virtue", { style: "unisex" }).map((r) => r.name);
        expect(sampleOf("virtue", { style: "unisex", expanded: true }).map((r) => r.name)).toEqual(plain);
    });

    it("offer the other virtue names, and no built kind, for the name shown", () => {
        const gen = generator("virtue");
        const [result] = sampleOf("virtue", { style: "unisex" }, gen);
        expect(new Set(gen.optionsFor(result, "given").map((p) => p.text))).toEqual(words);
        expect(gen.getPartTabs(result, "given", new Set(), { expanded: true })).toEqual([]);
    });
});
