import { describe, expect, it } from "vitest";
import { createGeneratorFor } from "../../js/core/generators.js";
import { sectionsOf } from "../../js/core/nameStructure.js";
import { SPECIES } from "../../js/core/species.js";
import { SAVED_NAME, getSavedNameState, loadFavorites } from "../../js/favorites.js";
import { readLineageData, readSpeciesData, stylesOf } from "../helpers/nameData.js";
import { seededRandom } from "../helpers/random.js";

const generatorFor = createGeneratorFor(readSpeciesData());
const lineagesWithATwoWordSurname = Object.values(SPECIES)
    .flatMap((species) => species.lineages.map((lineage) => lineage.value))
    .map((lineage) => [lineage, readLineageData(lineage).names.filter((n) => n.type !== "given" && / /.test(n.text))])
    .filter(([, names]) => names.length);

/** A rolled name whose surname is changed, through the part picker, to a two-word one of its lineage. */
function rollWithTwoWordSurname(generator, lineage) {
    const random = seededRandom(7);
    for (let i = 0; i < 400; i++) {
        const result = generator.generate({ style: stylesOf(lineage)[0], random });
        for (const { key, section } of result.parts.filter((part) => part.section !== "given")) {
            const option = generator.optionsFor(result, key)?.find(({ text }) => / /.test(text));
            const changed = option && generator.generatePartChange(result, key, option);
            if (changed) return { result: changed, key, section, text: option.text };
        }
    }
    throw new Error(`no two-word surname offered for ${lineage}`);
}

describe.each(lineagesWithATwoWordSurname)("a two-word surname of the %s lineage", (lineage) => {
    const generator = generatorFor(lineage);
    const { result, key, text } = rollWithTwoWordSurname(generator, lineage);

    it("is shown whole, as printed", () => {
        expect(result.name).toContain(text);
        expect(
            Object.values(sectionsOf(result))
                .map((section) => section.text)
                .filter(Boolean)
                .join(" ")
        ).toBe(result.name);
    });

    it("stays when it is locked and the rest is rolled again, with Wild Magic or without", () => {
        const locks = { [key]: result.parts.find((part) => part.key === key), sex: result.sex };
        for (const expanded of [false, true]) {
            const random = seededRandom(3);
            for (let i = 0; i < 50; i++) {
                const again = generator.generate({ style: stylesOf(lineage)[0], expanded, locks, random });
                expect(again.parts.find((part) => part.key === key)?.text).toBe(text);
            }
        }
    });

    it("reads back from Saved Names as it was", () => {
        const record = { name: result.name, generatorType: "elven", subrace: lineage, savedAt: 1, result };
        localStorage.setItem("faerunNameFavorites", JSON.stringify([record]));
        const [loaded] = loadFavorites();
        expect(getSavedNameState(loaded)).toBe(SAVED_NAME.SHOWN);
        expect(loaded.result.parts.find((part) => part.key === key).text).toBe(text);
    });
});
