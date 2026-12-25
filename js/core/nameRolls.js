// The values and steps every generator's roll shares, so a lineage differs only where its rules do.
import { formatFirstName, publishedPronunciation } from "./nameStructure.js?v=4.7.0";
import { generateUnrepeated, RecentNames } from "./random.js?v=4.7.0";
import { FEMALE_AND_MALE, SEX_BY_STYLE } from "./species.js?v=4.7.0";

// Chosen: with Wild Magic, the chance that a prefix or suffix slot takes a split component.
const SPLIT_COMPONENT_SHARE = 0.5;
// Chosen: the share of rolled surnames taken whole from published family names or houses; the rest are built.
const PUBLISHED_FAMILY_SHARE = 0.5;
// Chosen: names, words and surnames tied to a lineage (inferred from small samples) are this many times likelier than
// others, a preference. Reconsider if a lineage's results feel too narrow.
export const OWN_LINEAGE_WEIGHT = 3;
// Chosen: fewer published names of one sex than this, and repeats come up often enough to explain.
const SMALL_POOL = 100;
// Chosen: how many rolls a list makes for a first name it does not have yet; of ten names, the last is found all but
// about 1 time in 40,000
const LIST_ATTEMPTS = 100;

/** Whether a pool of published names is small enough that its names repeat often. */
export const isSmallPool = (pool) => pool.length < SMALL_POOL;

export const takesSplitComponent = (random) => random() < SPLIT_COMPONENT_SHARE;

export const takesPublishedFamily = (random) => random() < PUBLISHED_FAMILY_SHARE;

/** The weight of an entry for a lineage's roll: `ownWeight` when the entry is tied to the lineage, else 1. */
export const weightByLineage = (lineage, ownWeight) => (entry) => (entry.lineages.includes(lineage) ? ownWeight : 1);

/**
 * Looks a built first name up among the published ones.
 * @param {{ text: string, sources: Object[], pronunciation?: string, pronunciationSource?: string }[]} names
 * @returns {function(string): Object} the result's `published` field (nameStructure.js, NameResult) when a published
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
 * One more name for a list, with a first name none of the `listed` results has; when LIST_ATTEMPTS rolls find none
 * (fewer first names than the list is long), a repeat. A generator repeats a recent name only when it can make no
 * other (generateUnrepeated), so one that does ends the search.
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

/** The rolls of a generator whose locks may name only its own parts, with its own recent-use memory. */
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
     * The name `build(sex)` makes for the style's sex (generateName); the shape and sex a lock carries are not parts.
     * @throws {Error} when the names are not offered in that sex, or a lock names a part key these names lack; a part
     *   under a key they share (another species' `given`) passes, so the app clears locks whenever the lineage changes
     */
    generate(style, locks, build) {
        const unknown = Object.values(locks).find((part) => part?.key && !this.partKeys.has(part.key));
        if (unknown) throw new Error(`${this.names} have no such part. Unlock it.`);
        const sex = SEX_BY_STYLE[style];
        if (!this.sexes.includes(sex)) throw new Error(`${this.names} are ${this.sexes.join(" or ")}. Choose one.`);
        return generateName(() => build(sex), this.recent, this.what);
    }
}

/** The candidates for a part that the generator's part change accepts: a picker offers no choice it would refuse. */
export const filterPartOptions = (generator, result, key, candidates) =>
    candidates.filter((option) => generator.generatePartChange(result, key, option));

/** A NameGenerator's optionsFor, for a generator whose `_candidatesFor(result, key, options)` lists a part's candidates. */
export function getPartOptions(result, key, options = {}) {
    return filterPartOptions(this, result, key, this._candidatesFor(result, key, options));
}

/** A NameGenerator's getPartTabs for its first name, for a generator with `firstNames` and `optionsFor`. */
export function getFirstNamePartTabs(result, key, locked = new Set(), options = {}) {
    return this.firstNames.getTabs(result, key, locked, {
        ...options,
        own: () => this.optionsFor(result, key, options)
    });
}
