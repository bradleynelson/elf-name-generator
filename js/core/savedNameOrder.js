// The order and species filter of Saved Names. Rows arrive in saved order (oldest first), each with its stored record.
import { SPECIES, getSpeciesName } from "./species.js?v=4.4.0";

/** How Saved Names can be sorted; the values are stored as the remembered choice. */
export const SAVED_SORT = Object.freeze({
    NEWEST: "newest",
    OLDEST: "oldest",
    NAME: "name",
    NAME_REVERSE: "nameReverse"
});

// a lineage no species offers: saved by the old site (gnomes, halflings, orcs) or by a newer version
const UNKNOWN_SPECIES = { value: "unknown", label: "Unknown" };

const speciesOf = (record) => getSpeciesName(record.subrace) ?? UNKNOWN_SPECIES.value;

const byName = new Intl.Collator("en").compare;
const isDated = (record) => Number.isFinite(record.savedAt);
// names saved before dates were kept go last either way
const byDate = (direction) => (a, b) => {
    if (!isDated(a) || !isDated(b)) return isDated(b) - isDated(a);
    return direction * (a.savedAt - b.savedAt);
};
const COMPARE = {
    [SAVED_SORT.NEWEST]: byDate(-1),
    [SAVED_SORT.OLDEST]: byDate(1),
    [SAVED_SORT.NAME]: (a, b) => byName(a.name, b.name),
    [SAVED_SORT.NAME_REVERSE]: (a, b) => byName(b.name, a.name)
};

/**
 * A sorted copy of the rows. Ties keep saved order, except newest first, which lists the later-saved first.
 * @param {{ record: Object }[]} rows - in saved order
 * @param {string} sort - one of SAVED_SORT
 */
export function sortSavedRows(rows, sort) {
    const ordered = sort === SAVED_SORT.NEWEST ? [...rows].reverse() : [...rows];
    return ordered.sort((a, b) => COMPARE[sort](a.record, b.record));
}

/** The rows of the species chosen ("elf", "dwarf", "unknown"); none chosen keeps every row. */
export const filterSavedRows = (rows, species) =>
    species.length === 0 ? rows : rows.filter((row) => species.includes(speciesOf(row.record)));

/**
 * The species the rows include, as the filter offers them: in the site's species order, then unknown.
 * @returns {{ value: string, label: string }[]}
 */
export function listSavedSpecies(rows) {
    const present = new Set(rows.map((row) => speciesOf(row.record)));
    const known = Object.entries(SPECIES)
        .filter(([value]) => present.has(value))
        .map(([value, { plural }]) => ({ value, label: capitalize(plural) }));
    return present.has(UNKNOWN_SPECIES.value) ? [...known, UNKNOWN_SPECIES] : known;
}

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
