// Name data for the generator tests, in the form loadSpeciesData gives it and generators.js hands each rule set: the
// real data as a lineage's rule set reads it, and builders for small fixtures in the same shape.
import { expect } from "vitest";
import { RULE_SETS, createGeneratorFor } from "../../js/core/generators.js";
import { SPECIES, getStylesFor } from "../../js/core/species.js";
import { loadSpeciesData } from "../../js/core/speciesData.js";
import { readJson } from "./files.js";
import { seededRandom } from "./random.js";

/** Every species' data from the project folder, by species name (what the app gives createGeneratorFor). */
export const readSpeciesData = () =>
    Object.fromEntries(
        Object.entries(SPECIES).map(([name, species]) => [
            name,
            loadSpeciesData(readJson(species.dataFile.split("?")[0]), species)
        ])
    );

/** The real data as the rule set that serves `lineage` reads it (what generators.js gives that generator). */
export function readLineageData(lineage) {
    const { species, reads } = RULE_SETS.find((ruleSet) => ruleSet.lineages.includes(lineage));
    const data = readSpeciesData()[species];
    return {
        ...data,
        names: data.names.filter(reads),
        tables: data.tables.filter(reads),
        words: data.words.filter(reads)
    };
}

export const source = (title, authority = "official") => ({ title, authority });

/**
 * The published first names each picker style draws by default, as texts: the sex's own and those printed as both;
 * a unisex name draws those printed with no sex, or as both.
 */
export function firstNamePoolsByStyle(names) {
    const given = names.filter((n) => n.type === "given");
    const textsWhere = (isIn) => new Set(given.filter(isIn).map((n) => n.text));
    return {
        feminine: textsWhere((n) => n.sex === "female" || n.sex === "unisex"),
        masculine: textsWhere((n) => n.sex === "male" || n.sex === "unisex"),
        unisex: textsWhere((n) => !n.sex || n.sex === "unisex")
    };
}

/** Every result's first name is a published name of the style's pool (firstNamePoolsByStyle). */
export function expectFirstNames(results, pool, firstNameOf) {
    for (const result of results) {
        const part = firstNameOf(result);
        expect(part.method, result.name).toBe("published");
        expect(pool.has(part.text), result.name).toBe(true);
    }
}

/** A first name of no stated sex is drawn for either sex, but only with Wild Magic. */
export function expectUnstatedNeedWildMagic(names, sample, firstNameOf) {
    const unstated = new Set(names.filter((n) => n.type === "given" && !n.sex).map((n) => n.text));
    const draws = (options) =>
        sample(options)
            .map(firstNameOf)
            .some(({ method, text }) => method === "published" && unstated.has(text));
    expect(draws({ style: "feminine" })).toBe(false);
    expect(draws({ style: "feminine", expanded: true })).toBe(true);
}

/** A published name; `lineages` are the app's lineages its sources tie it to (none: no particular one). */
export const publishedName = (
    text,
    type,
    { sex, form = "elvish", lineages = [], sources = [source("Test book")], ...more } = {}
) => ({
    text,
    type,
    form,
    ...(sex ? { sex } : {}),
    ...more,
    lineages,
    generic: !lineages.length,
    sources
});

export const nameTable = (type, { prefixes, suffixes, sources = [source("Test tables")] }) => ({
    type,
    sources,
    prefixes,
    suffixes,
    lineages: [],
    generic: true
});

export const word = (text, use, lineages = []) => ({ text, use, lineages, generic: !lineages.length });

/**
 * Split components `{ openings, endings, joins }` and the published names they were cut from. An ending's `sex` is
 * that of its names, as in the data; a join cluster is given a name that holds it. Names already published are kept.
 */
export function cutFrom({ openings = [], endings = [], joins = [] }, published = []) {
    const known = new Set(published.map((n) => n.text));
    const names = new Map();
    const add = (text, sex) => {
        if (known.has(text)) return;
        const name = names.get(text) || publishedName(text, "given");
        const sexes = new Set([name.sex, sex].filter(Boolean));
        names.set(text, { ...name, ...(sexes.size ? { sex: sexes.size > 1 ? "unisex" : sex || name.sex } : {}) });
    };
    for (const opening of openings) opening.from.forEach((text) => add(text));
    for (const ending of endings) ending.from.forEach((text) => add(text, ending.sex));
    const joinItems = joins.map((cluster) => {
        const text = `Qu${cluster}uq`;
        add(text);
        return { text: cluster, from: [text] };
    });
    // one item per spelling, every name it was cut from, as the data gives them
    const merged = (items) => {
        const byText = new Map();
        for (const { text, from } of items) byText.set(text, [...new Set([...(byText.get(text) || []), ...from])]);
        return [...byText].map(([text, from]) => ({ text, from }));
    };
    return {
        split: { openings: merged(openings), endings: merged(endings), joins: joinItems },
        names: [...names.values()]
    };
}

/**
 * Every split component cites each book of the names it was cut from, once. `namesOf(part)` gives the published names
 * of the part's pool (its section's names).
 */
export function expectBooksOfItsNames(splits, namesOf) {
    expect(splits.length).toBeGreaterThan(0);
    for (const part of splits) {
        const booksOf = new Map(namesOf(part).map((n) => [n.text, n.sources]));
        expect(new Set(part.sources)).toEqual(new Set(part.from.flatMap((name) => booksOf.get(name))));
        expect(new Set(part.sources).size).toBe(part.sources.length);
    }
}

/**
 * The styles the page offers for a lineage. Taken from the species, not from what the generator accepts: a generator
 * that wrongly accepted a style would otherwise have the tests roll it as if it were offered.
 */
export const stylesOf = (subrace) => getStylesFor(subrace);

const letters = (text) => text.toLowerCase().replace(/[\s“”]/g, "");

/** The name is its parts' text, ignoring case, spaces and the quotation marks around a nickname. */
export function expectNameIsParts(result, label = "name") {
    const joined = result.parts.map((part) => part.text).join("");
    expect(letters(result.name), `${label}: name "${result.name}" vs parts "${joined}"`).toBe(letters(joined));
}

const RESULT_METHODS = new Set(["generate", "generatePartChange", "generateKindChange", "generateStructureChange"]);

/**
 * `createGeneratorFor(data)` whose generators check each result as it is made. A malformed name fails the roll that
 * made it. Without this, a sampling test that only reads parts keeps rolling: every name repeats, the generator
 * retries each roll to its limit, and the test crawls instead of failing.
 */
export const createCheckedGeneratorFor = (data) => {
    const generatorFor = createGeneratorFor(data);
    return (lineage) => checked(generatorFor(lineage), lineage);
};

const checked = (generator, lineage) =>
    new Proxy(generator, {
        get(target, property) {
            const value = Reflect.get(target, property);
            if (!RESULT_METHODS.has(property)) return value;
            return (...args) => {
                const result = value.apply(target, args);
                if (result) expectNameIsParts(result, `${lineage} ${property}`);
                return result;
            };
        }
    });

/** One opening "bo" and two male endings: "rak" joins it at one consonant; "zgo" meets it at "zg", in no name. */
export const cutWithAnUnjoinableEnding = () =>
    cutFrom({
        openings: [{ text: "bo", from: ["Borak"] }],
        endings: [
            { text: "rak", sex: "male", from: ["Borak"] },
            { text: "zgo", sex: "male", from: ["Bazgo"] }
        ]
    });

/**
 * Ten short openings that each build a name with the male ending "rak" ("Barak"), and ten so long that no species'
 * limits allow what they build, so half of builds are refused. Twenty male published names, so the recent-name memory
 * barely shifts the shares.
 */
export const cutWithTooLongOpenings = () => {
    const starts = ["ba", "bo", "da", "do", "ga", "go", "ka", "ko", "ma", "mo"];
    return cutFrom({
        openings: starts.flatMap((start) => [
            { text: start, from: [`${start}na`] },
            { text: `${start}bbobgrubbobgru`, from: [`${start}bbobgrubbobgruna`] }
        ]),
        endings: [{ text: "rak", sex: "male", from: starts.flatMap((start) => [`${start}rak`, `${start}ruk`]) }]
    });
};

/** Male Wild Magic rolls from a seeded draw: those `isBuilt` picks, and their share of the rolls. */
export function rollBuilt(gen, isBuilt, count = 400) {
    const random = seededRandom(2);
    const rolls = Array.from({ length: count }, () => gen.generate({ style: "masculine", expanded: true, random }));
    const built = rolls.filter(isBuilt);
    return { built, share: built.length / count };
}
