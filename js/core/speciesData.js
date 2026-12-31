// The data file holds only what the sources say. Make decisions such as source order and lineage mapping here.

import { cutPublishedNames } from "./splitComponents.js?v=4.12.2";

// Refuse any other schema (usually a stale cached copy), so the page asks for a refresh.
export const SCHEMA = 6;

export const NAME_TYPE = Object.freeze({ GIVEN: "given", FAMILY: "family", HOUSE: "house" });
// The tables that aren't of prefixes and suffixes; those take the NAME_TYPE they build.
export const TABLE_TYPE = Object.freeze({ SYLLABLE: "syllable", NICKNAME: "nickname" });

// Official books first, then the creators' own, then licensed games; within each, whichever gives the most names. Use
// this one order in every list, or the same book turns up in different places.
const AUTHORITY_ORDER = ["official", "creator", "licensed"];

/**
 * @param {Object} raw - the parsed data file: { schema, sources, names, tables, words }
 * @param {Object} species - the species' description (species.js SPECIES)
 * @returns {{ sources: Object[], names: Object[], tables: Object[], words: Object[], split: Object }} sources in display
 *   order; names, tables and words with `lineages`, `generic` (tied to no particular lineage) and `peoples` (the
 *   lineage words the file gives); `split`, the
 *   components cut from the names. Sources are { title, authority, setting? }; a `meaningSource`,
 *   `pronunciationSource` or `descriptionSource` is a title, in `otherMeanings` too.
 * @throws {Error} when the schema is not SCHEMA, or an id, authority or lineage word is unknown
 */
export function loadSpeciesData(raw, species) {
    if (raw?.schema !== SCHEMA) {
        throw new Error(`The name data has schema ${raw?.schema}; this version reads schema ${SCHEMA}`);
    }
    for (const [id, { authority }] of Object.entries(raw.sources)) {
        if (!AUTHORITY_ORDER.includes(authority))
            throw new Error(`The name data gives source ${id} an unknown authority`);
    }
    const sourceOf = (id) => {
        const source = raw.sources[id];
        if (!source) throw new Error(`The name data cites an unknown source: ${id}`);
        return source;
    };
    const namesPerSource = new Map();
    for (const name of raw.names) {
        for (const id of name.sources) namesPerSource.set(id, (namesPerSource.get(id) || 0) + 1);
    }
    const rank = (id) => AUTHORITY_ORDER.indexOf(raw.sources[id].authority);
    const count = (id) => namesPerSource.get(id) || 0;
    // Sources alike in both keep the file's order, because sort is stable.
    const shown = Object.keys(raw.sources).sort((a, b) => rank(a) - rank(b) || count(b) - count(a));
    const position = new Map(shown.map((id, index) => [id, index]));
    const ordered = (cited) => [...cited].sort((a, b) => position.get(a) - position.get(b)).map(sourceOf);
    const tie = (entry) => {
        const words = entry.lineages || [];
        const lineages = words.map((word) => {
            const tied = species.lineageWords[word];
            if (!tied) throw new Error(`The name data uses a lineage word the species does not know: ${word}`);
            return tied;
        });
        return {
            peoples: words,
            lineages: [...new Set(lineages.flat())],
            // A file leaves `lineages` out when its sources say only the species' own word ("elf").
            generic: !words.length || lineages.some((tied) => !tied.length)
        };
    };
    return {
        sources: shown.map(sourceOf),
        names: raw.names.map((name) => ({
            ...name,
            ...tie(name),
            sources: ordered(name.sources),
            ...(name.meaningSource ? { meaningSource: sourceOf(name.meaningSource).title } : {}),
            ...(name.pronunciationSource ? { pronunciationSource: sourceOf(name.pronunciationSource).title } : {}),
            ...(name.otherMeanings
                ? {
                      otherMeanings: name.otherMeanings.map(({ meaning, meaningSource }) => ({
                          meaning,
                          meaningSource: sourceOf(meaningSource).title
                      }))
                  }
                : {})
        })),
        tables: raw.tables.map((table) => ({ ...table, ...tie(table), sources: ordered(table.sources) })),
        words: raw.words.map((word) => ({
            ...word,
            ...tie(word),
            ...(word.sources ? { sources: ordered(word.sources) } : {}),
            ...(word.descriptionSource ? { descriptionSource: sourceOf(word.descriptionSource).title } : {})
        })),
        split: cutPublishedNames(raw.names)
    };
}
