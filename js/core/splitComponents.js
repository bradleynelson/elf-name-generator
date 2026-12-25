// The cut items hold every lineage's names, so each generator passes the names of its own pool.
import { METHOD, slotPart } from "./nameStructure.js?v=4.7.0";
import { SEX, UNISEX } from "./species.js?v=4.7.0";

export const VOWELS = "aeiouyàáâäåèéêëìíîïòóôöùúûü";
// Every other letter of the name data; the data check fails on a letter in neither list.
export const CONSONANTS = "bcdfghjklmnpqrstvwxz";
const TRAILING_CONSONANTS = new RegExp(`[^${VOWELS}]*$`);
const LEADING_CONSONANTS = new RegExp(`^[^${VOWELS}]*`);
const CONSONANT_RUNS = new RegExp(`[^${VOWELS}]+`, "g");

// Chosen: a cluster is cut before its last consonant, or its last two letters when they make one sound, so each ending
// starts with a consonant sound ("qu" needs no entry: "u" is a vowel).
const DIGRAPHS = new Set(["th", "sh", "ph", "ch", "kh", "gh", "rh", "lh", "wh", "zh"]);
// Chosen: an opening keeps at least two letters; an ending always has its consonant and the vowel run after it.
const SHORTEST_OPENING = 2;
// Chosen: names with an apostrophe, hyphen or space are not cut (the tables supply apostrophe forms; the others are no letters),
// nor Common-form names (Moonwhisper), whose parts would be English, not the species' own language.
const isCut = (name) => !/['\s-]/.test(name.text) && name.form !== "common";

function letterRuns(name) {
    const runs = [];
    for (const letter of name) {
        const isVowel = VOWELS.includes(letter);
        if (runs.at(-1)?.isVowel === isVowel) runs.at(-1).text += letter;
        else runs.push({ text: letter, isVowel });
    }
    return runs;
}

/** The [opening, ending] pairs of a lower-case name, one at each consonant run between two vowel runs. */
function cutPoints(name) {
    const runs = letterRuns(name);
    const pairs = [];
    let position = 0;
    runs.forEach(({ text, isVowel }, index) => {
        if (!isVowel && index > 0 && index < runs.length - 1) {
            const at = position + text.length - (DIGRAPHS.has(text.slice(-2)) ? 2 : 1);
            if (at >= SHORTEST_OPENING) pairs.push([name.slice(0, at), name.slice(at)]);
        }
        position += text.length;
    });
    return pairs;
}

/** {text: Set of names} -> [{ text, from }], both in order. */
const itemsOf = (cuts) => [...cuts.keys()].sort().map((text) => ({ text, from: [...cuts.get(text)].sort() }));

function cutSection(names) {
    const openings = new Map();
    const endings = new Map();
    const joins = new Map();
    const add = (cuts, text, name) => cuts.set(text, (cuts.get(text) || new Set()).add(name));
    for (const name of names.filter(isCut)) {
        const lower = name.text.toLowerCase();
        for (const run of lower.slice(1, -1).match(CONSONANT_RUNS) || []) add(joins, run, name.text);
        for (const [opening, ending] of cutPoints(lower)) {
            add(openings, opening, name.text);
            add(endings, ending, name.text);
        }
    }
    return { openings: itemsOf(openings), endings: itemsOf(endings), joins: itemsOf(joins) };
}

const ONE_SYLLABLE = new RegExp(`^[^${VOWELS}']*[${VOWELS}]+[^${VOWELS}']*$`);

/**
 * The one-syllable words of published first names, for a lineage whose built names are two whole words: each name's
 * first word an opening and its last an ending, a one-word name being both. Common-form names give none.
 * @returns {{ openings: Object[], endings: Object[] }} items as cutPublishedNames gives them
 */
export function cutIntoWords(names) {
    const openings = new Map();
    const endings = new Map();
    const add = (words, text, name) => {
        if (ONE_SYLLABLE.test(text)) words.set(text, (words.get(text) || new Set()).add(name));
    };
    for (const { text } of names.filter((name) => name.form !== "common")) {
        const words = text.toLowerCase().split(/[ -]/);
        add(openings, words[0], text);
        add(endings, words.at(-1), text);
    }
    return { openings: itemsOf(openings), endings: itemsOf(endings) };
}

/**
 * The split components of a species' published names (Wild Magic): for given and family names not in Common form (a
 * drow house is not cut), the openings and endings each name is cut into and the consonant runs inside it (joins),
 * each with every name it came from.
 * @param {Object[]} names - the data's names ({ text, type, form })
 * @returns {{ given: Object, family: Object }} each { openings, endings, joins } of items { text, from }
 */
export function cutPublishedNames(names) {
    const ofType = (type) => names.filter((name) => name.type === type);
    return {
        given: cutSection(ofType("given")),
        family: cutSection(ofType("family"))
    };
}

export const sourcesInOrder = (names, sourceOrder) =>
    [...new Set(names.flatMap((name) => name.sources))].sort((a, b) => sourceOrder.get(a) - sourceOrder.get(b));

/** Whether two components meet cleanly: the consonants at the join occur inside a published name (or are a single one). */
export function joinsCleanly(left, right, clusters) {
    const run = left.match(TRAILING_CONSONANTS)[0] + right.match(LEADING_CONSONANTS)[0];
    return run.length <= 1 || clusters.has(run);
}

// Chosen: a split component cites at most this many of the names it was cut from (the first, alphabetically), and the
// books of those names, so its source line stays readable; the cut items keep every name, and the part counts them all.
export const CITED_NAMES = 5;

/** The sexes a published name gives its components: a unisex name both, a name with no stated sex none. */
const sexesOf = (name) => (name.sex === UNISEX ? [SEX.FEMALE, SEX.MALE] : [name.sex]);

export class SplitComponents {
    /**
     * @param {{ openings?: Object[], endings?: Object[], joins?: Object[] }} cut - a section of cutPublishedNames'
     *   result: items `{ text, from }` cut from published names
     * @param {Object} options
     * @param {Object[]} options.names - the published names of the pool ({ text, sex?, sources }); only items cut from
     *   one of them are used, and the components' sex and sources are worked out from them
     * @param {{ prefix?: Set<string>, suffix?: Set<string> }} [options.tableTexts] - texts the name tables already
     *   offer, in lower case; a component with the same text is left out, because the table's entry has the same letters
     *   and a meaning
     * @param {Object[]} options.sources - every source, in the order sources are shown (speciesData.js)
     */
    constructor({ openings = [], endings = [], joins = [] } = {}, { names, tableTexts = {}, sources }) {
        this.names = new Map(names.map((name) => [name.text, name]));
        const inPool = (items) =>
            items
                .map((item) => ({ text: item.text, from: item.from.filter((name) => this.names.has(name)) }))
                .filter((item) => item.from.length);
        this.openings = inPool(openings);
        this.endings = inPool(endings);
        this.clusters = new Set(inPool(joins).map((join) => join.text));
        this.tableTexts = tableTexts;
        this.sourceOrder = new Map(sources.map((source, index) => [source, index]));
        this.cache = new Map();
    }

    get isAvailable() {
        return this.openings.length > 0 && this.endings.length > 0;
    }

    /**
     * Components for a slot, each a part with up to five of the published names it was cut from (`from`, of
     * `fromTotal`) and their books (`sources`; `sourcesTotal` counts the books of all the names): openings for a
     * prefix slot, endings for a suffix slot. Endings follow gender (those of names published with it); Chosen: a
     * neutral name uses only the endings cut from both female and male names; without a gender, every ending. Throws
     * when there is none (ask hasComponentsFor first where that can happen).
     */
    componentsFor(slot, sex) {
        const components = this._componentsOf(slot, sex);
        if (!components.length) throw new Error(`No published name components for a ${slot}${sex ? ` (${sex})` : ""}`);
        return components;
    }

    /** Whether componentsFor has any component for the slot and sex. */
    hasComponentsFor(slot, sex) {
        return this._componentsOf(slot, sex).length > 0;
    }

    /** componentsFor, or none when there is none. */
    availableFor(slot, sex) {
        return this.hasComponentsFor(slot, sex) ? this.componentsFor(slot, sex) : [];
    }

    /** The available components for a slot, as parts under its key in its place (GIVEN_SLOT, for one). */
    getSlotParts(key, slot, sex, place) {
        return this.availableFor(slot, sex).map((c) => slotPart(c, key, slot, place));
    }

    _componentsOf(slot, sex) {
        const cacheKey = `${slot}|${sex}`;
        if (!this.cache.has(cacheKey)) {
            const inTable = this.tableTexts[slot];
            const items = (slot === "prefix" ? this.openings : this._endingsFor(sex)).filter(
                (item) => !inTable?.has(item.text.toLowerCase())
            );
            this.cache.set(
                cacheKey,
                items.map((item) => {
                    const from = item.from.slice(0, CITED_NAMES);
                    const booksOf = (cited) =>
                        sourcesInOrder(
                            cited.map((name) => this.names.get(name)),
                            this.sourceOrder
                        );
                    const sourcesTotal = booksOf(item.from).length;
                    return {
                        text: item.text,
                        from,
                        fromTotal: item.from.length,
                        sources: booksOf(from),
                        sourcesTotal,
                        method: METHOD.SPLIT
                    };
                })
            );
        }
        return this.cache.get(cacheKey);
    }

    _endingsFor(sex) {
        if (!sex) return this.endings;
        if (sex === SEX.NEUTRAL) return this._endingsForUnisex();
        return this._endingsFrom((name) => sexesOf(name).includes(sex));
    }

    _endingsForUnisex() {
        return this.endings.filter((item) => {
            const sexes = item.from.flatMap((name) => sexesOf(this.names.get(name)));
            return sexes.includes(SEX.FEMALE) && sexes.includes(SEX.MALE);
        });
    }

    /** The endings cut from a name the test accepts, each with only those names. */
    _endingsFrom(accepts) {
        return this.endings
            .map((item) => ({ text: item.text, from: item.from.filter((name) => accepts(this.names.get(name))) }))
            .filter((item) => item.from.length);
    }
}
