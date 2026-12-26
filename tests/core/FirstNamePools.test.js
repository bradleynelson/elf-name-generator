import { describe, expect, it } from "vitest";
import { createGeneratorFor } from "../../js/core/generators.js";
import { FirstNamePools } from "../../js/core/FirstNamePools.js";
import { METHOD } from "../../js/core/nameParts.js";
import { firstNamePoolsByStyle, publishedName, readLineageData, readSpeciesData } from "../helpers/nameData.js";
import { seededRandom } from "../helpers/random.js";

const named = (text, sex) => publishedName(text, "given", { sex });
const texts = (names) => names.map((n) => n.text);

describe("FirstNamePools", () => {
    const pools = new FirstNamePools([
        named("Anna", "female"),
        named("Bor", "male"),
        named("Haru", "unisex"),
        named("Kei")
    ]);

    it("gives a sex the names recorded with it and those recorded with both", () => {
        expect(texts(pools.getNames("female"))).toEqual(["Anna", "Haru"]);
        expect(texts(pools.getNames("male"))).toEqual(["Bor", "Haru"]);
    });

    it("with Wild Magic, gives either sex the names no source states a sex for as well", () => {
        expect(texts(pools.getNames("female", { expanded: true }))).toEqual(["Anna", "Haru", "Kei"]);
        expect(texts(pools.getNames("male", { expanded: true }))).toEqual(["Bor", "Haru", "Kei"]);
    });

    it("gives a unisex name saved earlier the names recorded with both sexes or none, whatever the setting", () => {
        expect(texts(pools.getNames("unisex"))).toEqual(["Haru", "Kei"]);
        expect(texts(pools.getNames("unisex", { expanded: true }))).toEqual(["Haru", "Kei"]);
    });

    it("keeps listing names of no stated sex for a name shown that is one, once Wild Magic is off", () => {
        const shown = (text) => ({ sex: "female", parts: [{ key: "given", text, method: METHOD.PUBLISHED }] });
        expect(texts(pools.getChoices(shown("Kei"), "given"))).toEqual(["Anna", "Haru", "Kei"]);
        expect(texts(pools.getChoices(shown("Anna"), "given"))).toEqual(["Anna", "Haru"]);
        expect(texts(pools.getChoices(shown("Anna"), "given", { expanded: true }))).toEqual(["Anna", "Haru", "Kei"]);
        const twoUnstated = new FirstNamePools([named("Kei"), named("Rin")]);
        expect(texts(twoUnstated.getChoices(shown("Kei"), "given"))).toEqual(["Kei", "Rin"]);
    });

    it("judges only a published first name, not a clan before it or a name derived by a rule", () => {
        const choices = (...parts) => texts(pools.getChoices({ sex: "female", parts }, "given"));
        const anna = { key: "given", text: "Anna", method: METHOD.PUBLISHED };
        expect(choices({ key: "clan", text: "Kei", method: METHOD.PUBLISHED }, anna)).toEqual(["Anna", "Haru"]);
        expect(choices({ key: "given", text: "Kei", method: METHOD.DERIVED })).toEqual(["Anna", "Haru"]);
    });
});

// Sampling: rolls from one seed. Where such names are rarest (Illuskan men) they are about 2% of rolls, so
// 1,000 rolls miss them all less than once in a million
const ROLLS = 1000;
const generatorFor = createGeneratorFor(readSpeciesData());
const shownName = (result) => result.parts.find((p) => p.key === "given")?.text;
const drawnFrom = (lineage, options) => {
    const random = seededRandom(23);
    return new Set(
        Array.from({ length: ROLLS }, () => shownName(generatorFor(lineage).generate({ ...options, random })))
    );
};
const unstatedOf = (lineage) => {
    const { unisex, feminine, masculine } = firstNamePoolsByStyle(readLineageData(lineage).names);
    return [...unisex].filter((text) => !feminine.has(text) && !masculine.has(text));
};

describe("a name whose sex no source states", () => {
    describe.each(["shou", "lantanese", "illuskan", "orc", "tymanther", "shield-dwarf"])("%s", (lineage) => {
        const unstated = unstatedOf(lineage);

        it.each(["feminine", "masculine"])("%s: is rolled with Wild Magic, and never without it", (style) => {
            const drawn = drawnFrom(lineage, { style, expanded: true });
            expect(unstated.some((text) => drawn.has(text))).toBe(true);
            const byDefault = drawnFrom(lineage, { style });
            expect(unstated.filter((text) => byDefault.has(text))).toEqual([]);
        });

        it.each(["feminine", "masculine"])("%s: is offered in the picker with Wild Magic, not without it", (style) => {
            const gen = generatorFor(lineage);
            const result = gen.generate({ style, random: seededRandom(4) });
            const offered = (expanded) => {
                const current = gen.getPartTabs(result, "given", new Set(), { expanded }).find((tab) => tab.isCurrent);
                return new Set(texts(current?.options ?? gen.optionsFor(result, "given", { expanded })));
            };
            const [withWildMagic, without] = [offered(true), offered(false)];
            expect(unstated.every((text) => withWildMagic.has(text))).toBe(true);
            expect(unstated.some((text) => without.has(text))).toBe(false);
        });

        it("is offered in place of a constructed name", () => {
            const gen = generatorFor(lineage);
            const random = seededRandom(6);
            const rolls = Array.from({ length: 200 }, () =>
                gen.generate({ style: "feminine", expanded: true, random })
            );
            const built = rolls.find((r) => r.shape);
            const key = built.parts.find((p) => p.kind === "prefix").key;
            const published = gen
                .getPartTabs(built, key, new Set(), { expanded: true })
                .find((tab) => tab.kind === "published");
            const offered = new Set(texts(published.options));
            expect(unstated.every((text) => offered.has(text))).toBe(true);
        });
    });
});
