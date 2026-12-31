// Rows must arrive in saved order (oldest first), each with its stored record.
import { capitalize } from "./nameParts.js?v=4.12.1";
import { SPECIES, getSpeciesName } from "./species.js?v=4.12.1";

/** Keep these values stable: the chosen one is stored. */
export const SAVED_SORT = Object.freeze({
    NEWEST: "newest",
    OLDEST: "oldest",
    NAME: "name",
    NAME_REVERSE: "nameReverse"
});

// For a lineage no species offers: saved by the old site (rock gnomes, lightfoot halflings) or by a newer version.
const UNKNOWN_SPECIES = { value: "unknown", label: "Unknown" };

const speciesOf = (record) => getSpeciesName(record.subrace) ?? UNKNOWN_SPECIES.value;

const byName = new Intl.Collator("en").compare;
const isDated = (record) => Number.isFinite(record.savedAt);
// Names saved before dates were kept go last either way.
const byDate = (direction) => (a, b) => {
    if (isDated(a) && isDated(b)) return direction * (a.savedAt - b.savedAt);
    if (isDated(a)) return -1;
    return isDated(b) ? 1 : 0;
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

export const filterSavedRows = (rows, species) =>
    species.length === 0 ? rows : rows.filter((row) => species.includes(speciesOf(row.record)));

export function listSavedSpecies(rows) {
    const present = new Set(rows.map((row) => speciesOf(row.record)));
    const known = Object.entries(SPECIES)
        .filter(([value]) => present.has(value))
        .map(([value, { plural }]) => ({ value, label: capitalize(plural) }));
    return present.has(UNKNOWN_SPECIES.value) ? [...known, UNKNOWN_SPECIES] : known;
}
