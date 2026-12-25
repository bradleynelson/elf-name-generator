import { describe, expect, it } from "vitest";
import { RULE_SETS } from "../../js/core/generators.js";
import { SPECIES } from "../../js/core/species.js";
import { countSyllables } from "../../js/core/spelling.js";
import { createCheckedGeneratorFor, readSpeciesData, stylesOf } from "../helpers/nameData.js";
import { seededRandom } from "../helpers/random.js";

// The lineage descriptions (elfLineages.js, dwarfLineages.js, orcLineages.js) as the rule sets hand them out.
const data = readSpeciesData();
const LIMITS = ["minLetters", "maxLetters", "minSyllables", "maxSyllables"];
// the words a built name's spelling judges: each word, from its last apostrophe on; an ending with no vowel
// (Atchoch't) is no word of its own, so the whole word counts
const judgedWord = (word) => {
    const ending = word.split("'").at(-1);
    return countSyllables(ending) ? ending : word;
};
const judgedWords = (text) => text.split(" ").map(judgedWord);
const range = (values) => [Math.min(...values), Math.max(...values)];

describe("every lineage's spelling limits are the measured range of its published names", () => {
    const limited = RULE_SETS.filter(({ rules }) => rules.spelling?.maxLetters !== undefined);
    // lineages of one species with the same limits (the surface elves, the dwarves) are measured over every name any
    // of them reads; their long-name keep chances may differ
    const limitsOf = ({ species, rules }) => JSON.stringify([species, ...LIMITS.map((limit) => rules.spelling[limit])]);
    const groups = [...new Set(limited.map(limitsOf))].map((limits) => {
        const ruleSets = limited.filter((ruleSet) => limitsOf(ruleSet) === limits);
        return [ruleSets.map((ruleSet) => ruleSet.lineages[0]).join(", "), ruleSets[0].rules.spelling, ruleSets];
    });

    it("covers every species that builds names", () => {
        expect(new Set(limited.map((ruleSet) => ruleSet.species))).toEqual(
            new Set(["elf", "dwarf", "orc", "dragonborn", "human"])
        );
    });

    it.each(groups)(
        "%s: from the shortest to the longest published first name, never a cutoff below it",
        (_lineages, spelling, ruleSets) => {
            const words = data[ruleSets[0].species].names
                .filter((n) => n.type === "given" && ruleSets.some(({ reads }) => reads(n)))
                .flatMap((n) => judgedWords(n.text.toLowerCase()));
            expect(LIMITS.every((limit) => Number.isInteger(spelling[limit]))).toBe(true);
            expect([spelling.minLetters, spelling.maxLetters]).toEqual(range(words.map((w) => w.length)));
            expect([spelling.minSyllables, spelling.maxSyllables]).toEqual(range(words.map(countSyllables)));
        }
    );
});

// Sampling: per lineage, Wild Magic rolls from one seed, styles cycled; every word of each built first name is judged
// as the spelling judges it. A rarer long name needs more rolls, so about 40 or more long built words are expected.
const ROLLS = 3000;
// The largest samples take over 5 seconds, the default limit, when the whole suite runs.
const SAMPLE_TIMEOUT_MS = 30000;
const generatorFor = createCheckedGeneratorFor(data);

describe("the long-name preference keeps long built names about as common as long published ones", () => {
    it.each([
        ["surface elves", "high-elf", ["neutral", "feminine", "masculine"]],
        ["shield dwarves", "shield-dwarf", ["feminine", "masculine"], 4 * ROLLS],
        ["wild dwarves", "wild-dwarf", ["feminine", "masculine"], 4 * ROLLS],
        ["duergar", "duergar", ["feminine", "masculine"], 4 * ROLLS],
        ["orcs", "orc", ["feminine", "masculine"]],
        ["Tymanther dragonborn", "tymanther", ["feminine", "masculine"]],
        // Shou builds from whole words, so it has no length to prefer
        ...SPECIES.human.lineages
            .filter((l) => l.value !== "shou")
            .map((l) => [`${l.label} humans`, l.value, stylesOf(l.value), 2 * ROLLS])
    ])(
        "%s",
        (_species, lineage, styles, rolls = ROLLS) => {
            const { species, reads, rules } = RULE_SETS.find((ruleSet) => ruleSet.lineages.includes(lineage));
            const { longLetters, longSyllables } = rules.spelling;
            const isLong = (word) => word.length >= longLetters || countSyllables(word) >= longSyllables;
            const share = (words) => words.filter(isLong).length / words.length;
            const published = data[species].names
                .filter((n) => n.type === "given" && reads(n))
                .flatMap((n) => judgedWords(n.text.toLowerCase()));
            const gen = generatorFor(lineage);
            const random = seededRandom(31);
            const built = Array.from({ length: rolls }, (_, i) =>
                gen.generate({ style: styles[i % styles.length], expanded: true, random })
            )
                .filter((result) => result.shape)
                .flatMap((result) => {
                    const given = result.parts.filter((p) => p.section === "given" && p.key !== "given");
                    const text = given
                        .map((p) => p.text)
                        .join("")
                        .toLowerCase();
                    return judgedWords(text.trim());
                });
            expect(share(built) / share(published)).toBeGreaterThan(0.7);
            expect(share(built) / share(published)).toBeLessThan(1.4);
        },
        SAMPLE_TIMEOUT_MS
    );
});
