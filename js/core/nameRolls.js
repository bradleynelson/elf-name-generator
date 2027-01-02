import { formatFirstName, publishedPronunciation } from "./nameParts.js?v=4.13.0";
import { generateUnrepeated, RecentNames } from "./random.js?v=4.13.0";
import { FEMALE_AND_MALE, SEX_BY_STYLE } from "./species.js?v=4.13.0";

// Chosen: with Wild Magic, the chance that a prefix or suffix slot takes a split component.
const SPLIT_COMPONENT_SHARE = 0.5;
// Chosen: the share of rolled surnames taken whole from published family names or houses; the rest are built.
const PUBLISHED_FAMILY_SHARE = 0.5;
// Chosen: names, words and surnames tied to a lineage (inferred from small samples) are this many times likelier than
// others, a preference.
export const OWN_LINEAGE_WEIGHT = 3;
// Below this many published names, repeats are common enough that we tell the visitor why.
const SMALL_POOL = 100;
// Rolls to try for a first name the list doesn't have yet. With only ten names to find, 100 misses the last one about
// 1 time in 40,000.
const LIST_ATTEMPTS = 100;

export const isSmallPool = (pool) => pool.length < SMALL_POOL;

export const takesSplitComponent = (random) => random() < SPLIT_COMPONENT_SHARE;

export const takesPublishedFamily = (random) => random() < PUBLISHED_FAMILY_SHARE;

// Inferred from the published surnames: a roll makes an English one as often as they are English.
export const measureEnglishShare = (surnames) =>
    surnames.length && surnames.filter(({ form }) => form === "common").length / surnames.length;

export const weightByLineage = (lineage, ownWeight) => (entry) => (entry.lineages.includes(lineage) ? ownWeight : 1);

/**
 * Looks a built first name up among the published ones.
 * @param {{ text: string, sources: Object[], pronunciation?: string, pronunciationSource?: string }[]} names
 * @returns {function(string): Object} the result's `published` field (nameParts.js, NameResult) when a published
 *   name matches the text in any case, else nothing to add
 */
export function createPublishedLookup(names) {
    const byName = new Map(names.map((name) => [name.text.toLowerCase(), name]));
    return (text) => {
        const found = byName.get(text.toLowerCase());
        return found ? { published: { sources: found.sources, ...publishedPronunciation(found) } } : {};
    };
}

/**
 * The first name `build` makes that was not used recently (generateUnrepeated).
 * @param {string} what - what was asked for, for the message ("an elf name")
 * @throws {Error} when every attempt broke a rule
 */
export function generateName(build, recent, what) {
    const result = generateUnrepeated(build, recent);
    if (!result) throw new Error(`Could not make ${what} with these choices. Try unlocking a part.`);
    return result;
}

/**
 * One more name for a list, with a first name none of the `listed` results has, or a repeat when LIST_ATTEMPTS rolls
 * find none. A generator repeats a recent name only when it can make no other (generateUnrepeated), so stop at the
 * first one that does.
 * @param {function(): Object} roll - rolls a name, or throws
 * @param {Object[]} listed - the results already in the list
 * @param {{ keepsFirstName?: boolean }} [options] - whether the locks keep the first name, so every roll repeats it
 */
export function generateForList(roll, listed, { keepsFirstName = false } = {}) {
    let result = roll();
    if (keepsFirstName) return result;
    const used = new Set(listed.map(formatFirstName));
    const rolled = new RecentNames();
    for (let attempt = 1; attempt < LIST_ATTEMPTS && used.has(formatFirstName(result)); attempt++) {
        if (rolled.has(result.name)) break;
        rolled.add(result.name);
        result = roll();
    }
    return result;
}

export class LockedNameRolls {
    recent = new RecentNames();

    /**
     * @param {Set<string>} partKeys - the part keys these names have
     * @param {{ names: string, what: string, sexes?: string[] }} kind - what the messages call these names ("Orc names")
     *   and one of them ("an orc name"), and the sexes they are offered in
     */
    constructor(partKeys, { names, what, sexes = FEMALE_AND_MALE }) {
        this.partKeys = partKeys;
        this.names = names;
        this.what = what;
        this.sexes = sexes;
    }

    /**
     * The name `build(sex)` makes for the style's sex (generateName). Skip the shape and sex a lock carries: they
     * aren't parts.
     * @throws {Error} when the names are not offered in that sex, or a lock names a part key these names lack. A key
     *   they share (another species' `given`) passes, so the app must clear locks whenever the lineage changes
     */
    generate(style, locks, build) {
        const unknown = Object.values(locks).find((part) => part.key && !this.partKeys.has(part.key));
        if (unknown) throw new Error(`${this.names} have no such part. Unlock it.`);
        const sex = SEX_BY_STYLE[style];
        if (!this.sexes.includes(sex)) throw new Error(`${this.names} are ${this.sexes.join(" or ")}. Choose one.`);
        return generateName(() => build(sex), this.recent, this.what);
    }
}

/** Offer only what the generator's part change accepts, so a picker never shows a choice it would refuse. */
export const filterPartOptions = (generator, result, key, candidates) =>
    candidates.filter((option) => generator.generatePartChange(result, key, option));

/** optionsFor (NameGenerator) for any generator with `_candidatesFor(result, key, options)`. */
export function getPartOptions(result, key, options = {}) {
    return filterPartOptions(this, result, key, this._candidatesFor(result, key, options));
}

/** getOpenChoices (NameGenerator) for any generator whose built names are only first names (`firstNames`). */
export function getFirstNameOpenChoices(result, _key, options) {
    return this.firstNames.getOpenings(result.sex, options);
}

/** getPartTabs (NameGenerator) for the first name, for any generator with `firstNames` and `optionsFor`. */
export function getFirstNamePartTabs(result, key, locked = new Set(), options = {}) {
    return this.firstNames.getTabs(result, key, locked, {
        ...options,
        own: () => this.optionsFor(result, key, options)
    });
}
