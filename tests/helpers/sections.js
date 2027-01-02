// Reading a name by its sections, for the tests of generators whose names are whole names in order (SectionedNames).
import { expect } from "vitest";
import { getLocks } from "../../js/core/nameEditing.js";
import { KIND, SECTION } from "../../js/core/nameParts.js";
import { seededRandom } from "./random.js";

/** The section's parts, joining letters included. */
export const allIn = (result, section) => result.parts.filter((p) => p.section === section && p.role !== "space");
/** The section's components. */
export const partsIn = (result, section) => allIn(result, section).filter((p) => p.kind !== KIND.JOINT);
export const givenOf = (result) => partsIn(result, SECTION.GIVEN);
export const familyOf = (result) => partsIn(result, SECTION.FAMILY);
export const nicknameOf = (result) => partsIn(result, SECTION.PHRASE);
export const isBuilt = ([first]) => Boolean(first) && first.kind !== KIND.WHOLE;
/** The results whose section, one of the readers above, is a whole published name. */
export const wholeOf = (partsOf, results) => results.filter((r) => partsOf(r).length && !isBuilt(partsOf(r)));
export const textIn = (result, section) =>
    allIn(result, section)
        .map((p) => p.text)
        .join("");
export const textsOf = (list) => new Set(list.map((entry) => entry.text));

/** Rolls that lock one part all keep it, and still give more than twenty names. */
export function expectKeepsPart(roll, named, { key }) {
    const kept = named.parts.find((p) => p.key === key);
    const results = roll(getLocks(named, new Set([key])));
    for (const result of results) expect(result.parts.find((p) => p.key === key)).toEqual(kept);
    expect(new Set(results.map((r) => r.name)).size).toBeGreaterThan(20);
}

/** The nicknames built from a table use Man only for men and Lady only for women. */
export function expectManAndLadyBySex(named) {
    const wordsFor = (sex) =>
        new Set(named.filter((r) => r.sex === sex).flatMap((r) => nicknameOf(r).map((p) => p.text.toLowerCase())));
    expect(["man", "lady"].map((w) => wordsFor("male").has(w))).toEqual([true, false]);
    expect(["man", "lady"].map((w) => wordsFor("female").has(w))).toEqual([false, true]);
}

/** A roll refused for a part these names never have, or for a locked component nothing fits, says which names it means. */
export function expectRefusalsToNameTheKind(gen, style, { names, what }) {
    const random = seededRandom(1);
    const rollWith = (key) => () =>
        gen.generate({ style, random, locks: { [key]: { key, text: "xxx", kind: "prefix" } } });
    expect(rollWith("unknown")).toThrow(`${names} have no such part. Unlock it.`);
    expect(rollWith("g0")).toThrow(`Could not make ${what} with these choices.`);
}

/** Every option offered for the part, its own text among them, changes that part alone. Returns the options. */
export function expectSwapsOnly(gen, named, part, settings) {
    const options = gen.optionsFor(named, part.key, settings);
    expect(options.map((o) => o.text)).toContain(part.text);
    const texts = (r) => [...givenOf(r), ...familyOf(r)].map((p) => [p.key, p.text]);
    for (const option of options) {
        const changed = gen.generatePartChange(named, part.key, option);
        expect(texts(changed)).toEqual(texts(named).map(([key, text]) => [key, key === part.key ? option.text : text]));
    }
    return options;
}
