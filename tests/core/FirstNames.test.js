import { beforeAll, describe, expect, it } from "vitest";
import { FirstNames, GIVEN_KEY } from "../../js/core/FirstNames.js";
import { createGeneratorFor } from "../../js/core/generators.js";
import { METHOD } from "../../js/core/nameParts.js";
import { FirstNameTable } from "../../js/core/nameTables.js";
import { SPECIES, SUBRACES } from "../../js/core/species.js";
import { cutPublishedNames } from "../../js/core/splitComponents.js";
import { nameTable, publishedName, readSpeciesData, stylesOf } from "../helpers/nameData.js";
import { fixedRandom, sample, seededRandom } from "../helpers/random.js";

const names = ["Landor", "Tador"].map((text) => publishedName(text, "given", { sex: "male" }));
const firstNames = new FirstNames({ names, split: cutPublishedNames(names), sources: [] });
const shown = { sex: "male", parts: [{ key: "given", text: "Landor", method: METHOD.PUBLISHED }] };

describe("the components offered for a slot", () => {
    it("are none for a part the name lacks or one that is not a built component", () => {
        expect(firstNames.getSlotCandidates(shown, "g0")).toEqual([]);
        expect(firstNames.getSlotCandidates(shown, "given")).toEqual([]);
    });
});

describe("a lineage with a name table", () => {
    const entry = (text) => ({ text, meaning: `meaning of ${text}` });
    const table = nameTable("given", { prefixes: [entry("mo")], suffixes: [entry("ik")], sources: [] });
    let withTable, fromTable, cut;
    beforeAll(() => {
        withTable = new FirstNames(
            { names, split: cutPublishedNames(names), sources: [] },
            { table: new FirstNameTable(table) }
        );
        const openings = withTable.getOpenings("male", { expanded: true });
        fromTable = openings.find(({ text }) => text === "mo");
        cut = openings.find(({ method }) => method === METHOD.SPLIT);
    });
    const endingsAfter = (opening, expanded) => {
        const random = seededRandom(1);
        const built = Array.from({ length: 60 }, () =>
            withTable.generateOfKind("male", opening, { expanded, random }).at(-1)
        );
        return new Set(built.map(({ method }) => method === METHOD.SPLIT));
    };

    it("puts a cut ending after a table opening only with Wild Magic", () => {
        expect(endingsAfter(fromTable, false)).toEqual(new Set([false]));
        expect(endingsAfter(fromTable, true)).toEqual(new Set([false, true]));
    });

    it("may put a cut ending after a cut opening once Wild Magic is off, as such a name may be shown then", () => {
        expect(endingsAfter(cut, false)).toContain(true);
    });

    it("lists cut components beside the table's only for the opening, and only with Wild Magic", () => {
        const named = { sex: "male", parts: withTable.table.getParts({ key: "g0", slot: "prefix" }, "male") };
        named.parts.push(...withTable.table.getParts({ key: "g1", slot: "suffix" }, "male"));
        const textsFor = (key, options) => withTable.getSlotCandidates(named, key, options).map(({ text }) => text);
        expect(textsFor("g0")).toEqual(["mo"]);
        expect(textsFor("g0", { expanded: true })).toContain(cut.text);
        expect(textsFor("g1", { expanded: true })).toEqual(["ik"]);
    });
});

describe("the Constructed tab's openings", () => {
    const openingsShown = () => {
        const tabs = firstNames.getTabs(shown, "given", new Set(), { expanded: true, own: () => [] });
        return tabs.find((tab) => tab.kind === "constructed").options;
    };

    it("are worked out once, however often the picker opens, as checking them all is slow", () => {
        const first = openingsShown();
        expect(first.length).toBeGreaterThan(0);
        expect(openingsShown()[0]).toBe(first[0]);
    });
});

describe("the switch to a constructed first name", () => {
    const OPENING_SAMPLE = 40;
    // The same draw every time: one that lands on an ending the opening can't take fails on every try.
    const STUCK_DRAWS = [0, 0.35, 0.7];
    const generatorFor = createGeneratorFor(readSpeciesData());
    const lineages = SUBRACES.filter((lineage) => generatorFor(lineage).firstNames);
    const spread = (items, count) => items.filter((_, i) => i % Math.ceil(items.length / count) === 0);
    const constructedOf = (tabs) => tabs.find((tab) => tab.kind === "constructed");
    const publishedRoll = (lineage) => {
        const random = seededRandom(23);
        const [style] = stylesOf(lineage);
        const rolls = Array.from({ length: 40 }, () => generatorFor(lineage).generate({ style, random }));
        return rolls.find((result) => result.parts.some((part) => part.key === GIVEN_KEY));
    };

    it("covers every species whose first names are built this way", () => {
        const covered = Object.keys(SPECIES).filter((name) =>
            SPECIES[name].lineages.some(({ value }) => lineages.includes(value))
        );
        expect(covered.sort()).toEqual(["dragonborn", "dwarf", "human", "orc", "tiefling"]);
    });

    const NEVER_BUILT = "virtue";
    it.each(lineages.filter((lineage) => lineage !== NEVER_BUILT))(
        "%s: can be undone with Wild Magic off, as a saved name may be shown then",
        (lineage) => {
            const gen = generatorFor(lineage);
            const [style] = stylesOf(lineage);
            const built = sample(gen, 40, { style, expanded: true }).find((result) => result.shape);
            const [published] = gen.getPartTabs(built, "g0", new Set(), {});
            expect(published?.label).toBe("Published");
            expect(published.options.length).toBeGreaterThan(5);
        }
    );

    it.each(lineages)("%s: builds a name from every listed opening, even when every draw fails", (lineage) => {
        const gen = generatorFor(lineage);
        const shownName = publishedRoll(lineage);
        for (const value of STUCK_DRAWS) {
            const stuck = { expanded: true, random: fixedRandom(value) };
            const openings = constructedOf(gen.getPartTabs(shownName, GIVEN_KEY, new Set(), stuck))?.options ?? [];
            const refused = spread(openings, OPENING_SAMPLE).filter(
                (opening) => !gen.generateKindChange(shownName, GIVEN_KEY, opening, stuck)
            );
            expect(
                refused.map((opening) => opening.text),
                `${shownName.name}, every draw ${value}`
            ).toEqual([]);
        }
    });
});
