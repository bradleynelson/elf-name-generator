import { describe, expect, it } from "vitest";
import { SAVED_SORT, filterSavedRows, listSavedSpecies, sortSavedRows } from "../../js/core/savedNameOrder.js";

// Saved Names rows in saved order (oldest first), each with its stored record.
const row = (name, savedAt, subrace = "sun-elf") => ({ record: { name, savedAt, subrace } });
const names = (rows) => rows.map((r) => r.record.name);

const saved = [row("Mira", 300), row("aelar", 100), row("Thorin", 200, "shield-dwarf"), row("Zed", undefined)];

describe("sorting Saved Names", () => {
    it("keeps the sort values stored as the remembered choice", () => {
        expect(SAVED_SORT).toEqual({ NEWEST: "newest", OLDEST: "oldest", NAME: "name", NAME_REVERSE: "nameReverse" });
    });

    it("lists the newest first, with names saved before dates were kept last", () => {
        expect(names(sortSavedRows(saved, SAVED_SORT.NEWEST))).toEqual(["Mira", "Thorin", "aelar", "Zed"]);
    });

    it("lists the oldest first, with undated names still last", () => {
        expect(names(sortSavedRows(saved, SAVED_SORT.OLDEST))).toEqual(["aelar", "Thorin", "Mira", "Zed"]);
    });

    it("sorts by name A to Z and Z to A, ignoring capitals and accents", () => {
        const withAccent = [...saved, row("Élan", 50)];
        expect(names(sortSavedRows(withAccent, SAVED_SORT.NAME))).toEqual(["aelar", "Élan", "Mira", "Thorin", "Zed"]);
        expect(names(sortSavedRows(withAccent, SAVED_SORT.NAME_REVERSE))).toEqual([
            "Zed",
            "Thorin",
            "Mira",
            "Élan",
            "aelar"
        ]);
    });

    it("keeps names saved at the same moment newest-saved first, and in saved order when oldest first", () => {
        const sameMoment = [row("First", 100), row("Second", 100), row("Old", undefined), row("Older", undefined)];
        expect(names(sortSavedRows(sameMoment, SAVED_SORT.NEWEST))).toEqual(["Second", "First", "Older", "Old"]);
        expect(names(sortSavedRows(sameMoment, SAVED_SORT.OLDEST))).toEqual(["First", "Second", "Old", "Older"]);
    });

    it("leaves the rows it was given in their order", () => {
        const rows = [...saved];
        sortSavedRows(rows, SAVED_SORT.NAME);
        expect(rows).toEqual(saved);
    });
});

describe("filtering Saved Names by species", () => {
    const mixed = [
        row("Vic Baenre", 100, "drow"),
        row("Thorin", 200, "shield-dwarf"),
        row("Pip", 300, "lightfoot-halfling"),
        row("Mira", 400, "moon-elf")
    ];

    it("lists each species present once, in the site's species order, with names from elsewhere last", () => {
        expect(listSavedSpecies(mixed)).toEqual([
            { value: "elf", label: "Elves" },
            { value: "dwarf", label: "Dwarves" },
            { value: "unknown", label: "Unknown" }
        ]);
        expect(listSavedSpecies([row("Mira", 1), row("Vic", 2, "drow")])).toEqual([{ value: "elf", label: "Elves" }]);
    });

    it("keeps the rows of the species chosen (drow are elves), and every row when none is chosen", () => {
        expect(names(filterSavedRows(mixed, ["elf"]))).toEqual(["Vic Baenre", "Mira"]);
        expect(names(filterSavedRows(mixed, ["unknown"]))).toEqual(["Pip"]);
        expect(names(filterSavedRows(mixed, ["dwarf", "unknown"]))).toEqual(["Thorin", "Pip"]);
        expect(filterSavedRows(mixed, [])).toEqual(mixed);
    });
});
