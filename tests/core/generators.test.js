import { describe, expect, it } from "vitest";
import { ElfNameGenerator } from "../../js/core/ElfNameGenerator.js";
import { ELF_LINEAGE_RULES } from "../../js/core/elfLineages.js";
import { RULE_SETS, createGeneratorFor } from "../../js/core/generators.js";
import { ELF_SUBRACES, SPECIES, SUBRACES } from "../../js/core/species.js";
import { createCheckedGeneratorFor, readSpeciesData } from "../helpers/nameData.js";
import { seededRandom } from "../helpers/random.js";

const generatorFor = createCheckedGeneratorFor(readSpeciesData());
const readsOf = (lineage) => RULE_SETS.find((ruleSet) => ruleSet.lineages.includes(lineage)).reads;
// an entry as loadSpeciesData gives it: the app's lineages its sources tie it to, and whether one ties it to none
const tied = (lineages, generic = false) => ({ lineages, generic });

describe("generatorFor", () => {
    it.each(ELF_SUBRACES)("gives %s an elf generator of its own, built with its description", (subrace) => {
        expect(generatorFor(subrace)).toBeInstanceOf(ElfNameGenerator);
        expect(generatorFor(subrace).rules).toBe(ELF_LINEAGE_RULES[subrace]);
        const others = ELF_SUBRACES.filter((other) => other !== subrace).map(generatorFor);
        expect(others).not.toContain(generatorFor(subrace));
    });

    it("reads the surface elves' names once: every surface lineage shares the tables, components and lookups", () => {
        const [first, ...others] = ELF_SUBRACES.map(generatorFor);
        for (const other of others) {
            for (const built of ["tables", "splits", "familyNames", "commonWords", "findPublished", "houseNames"]) {
                expect(other[built], built).toBe(first[built]);
            }
            expect(other.recent, "each lineage remembers its own recent names").not.toBe(first.recent);
        }
    });

    it("gives drow an elf generator of its own, built with its description and its own share of the data", () => {
        expect(generatorFor("drow")).toBeInstanceOf(ElfNameGenerator);
        expect(generatorFor("drow").rules).toBe(ELF_LINEAGE_RULES.drow);
        expect(generatorFor("drow").firstName.tables).not.toBe(generatorFor("high-elf").firstName.tables);
    });

    it("has a generator for every lineage the app offers", () => {
        SUBRACES.forEach((subrace) => expect(generatorFor(subrace)).toBeDefined());
    });

    it("rejects a subrace no species owns", () => {
        expect(() => generatorFor("half-elf")).toThrow("Unknown subrace: half-elf");
        expect(() => generatorFor(undefined)).toThrow("Unknown subrace: undefined");
    });

    it("builds a lineage's generator the first time it is asked for, and once", () => {
        const built = [];
        class Counted {
            constructor(data, { lineage }) {
                built.push(lineage);
            }
        }
        const data = { human: { names: [], tables: [], words: [], sources: [] } };
        const ruleSets = ["shou", "turami"].map((lineage) => ({
            species: "human",
            lineages: [lineage],
            reads: () => true,
            Generator: Counted,
            rules: { lineage }
        }));
        const generator = createGeneratorFor(data, ruleSets);
        expect(built).toEqual([]);
        expect(generator("turami")).toBe(generator("turami"));
        expect(built).toEqual(["turami"]);
    });

    it("refuses to build a rule set whose species has no data", () => {
        expect(() => createGeneratorFor({})).toThrow("No name data for elf");
    });
});

describe("which data each rule set reads", () => {
    it("gives the drow rules only what the sources tie to drow", () => {
        const drow = readsOf("drow");
        expect(drow(tied(["drow"]))).toBe(true);
        expect(drow(tied(["drow"], true))).toBe(true);
        expect(drow(tied([], true))).toBe(false);
        expect(drow(tied(["moon-elf"]))).toBe(false);
    });

    it("gives the surface rules everything else, and a name printed both as drow and as plain elf to both", () => {
        const surface = readsOf("sun-elf");
        expect(surface(tied([], true))).toBe(true);
        expect(surface(tied(["moon-elf"]))).toBe(true);
        expect(surface(tied(["drow"], true))).toBe(true);
        expect(surface(tied(["drow"]))).toBe(false);
        // a name printed as drow and as a surface lineage serves both
        expect(surface(tied(["drow", "moon-elf"]))).toBe(true);
    });

    it("builds each generator from only the names, tables and words its rule set reads", () => {
        // a stand-in generator that keeps the data it is given
        class Kept {
            constructor(data) {
                this.data = data;
            }
        }
        const entry = (text, lineages, generic = false) => ({ text, ...tied(lineages, generic) });
        const share = [entry("Drizzt", ["drow"]), entry("Ilsevel", ["moon-elf"]), entry("Aerith", [], true)];
        const dwarves = [
            entry("Dorn", ["shield-dwarf"]),
            entry("Ulda", ["wild-dwarf"]),
            entry("Sturgor", ["duergar"]),
            entry("Bruenor", [], true)
        ];
        const orcs = [entry("Obould", []), entry("Thrull", [], true)];
        const dragonborn = [entry("Arjhan", [], true), entry("bensvelk", ["bahamut"])];
        const humans = [entry("Ayla", ["faerunian"]), entry("Anton", ["turami"])];
        const data = {
            human: { names: humans, tables: humans, words: humans, sources: [] },
            elf: { names: share, tables: share, words: share, sources: [] },
            dwarf: { names: dwarves, tables: dwarves, words: dwarves, sources: [] },
            orc: { names: orcs, tables: orcs, words: orcs, sources: [] },
            dragonborn: { names: dragonborn, tables: dragonborn, words: dragonborn, sources: [] }
        };
        const keptFor = createGeneratorFor(
            data,
            RULE_SETS.map((ruleSet) => ({ ...ruleSet, Generator: Kept }))
        );
        const texts = (lineage, field) => keptFor(lineage).data[field].map((e) => e.text);
        for (const field of ["names", "tables", "words"]) {
            expect(texts("drow", field)).toEqual(["Drizzt"]);
            expect(texts("moon-elf", field)).toEqual(["Ilsevel", "Aerith"]);
            // Shield and gold dwarves also read the untagged names; wild dwarves and duergar only their own
            expect(texts("shield-dwarf", field)).toEqual(["Dorn", "Bruenor"]);
            expect(texts("gold-dwarf", field)).toEqual(["Bruenor"]);
            expect(texts("wild-dwarf", field)).toEqual(["Ulda"]);
            expect(texts("duergar", field)).toEqual(["Sturgor"]);
            // one lineage, so orcs read everything
            expect(texts("orc", field)).toEqual(["Obould", "Thrull"]);
            // Tymanther reads the names tied to no lineage, Bahamut only what is tied to it (its Draconic words)
            expect(texts("tymanther", field)).toEqual(["Arjhan"]);
            expect(texts("bahamut", field)).toEqual(["bensvelk"]);
            // each human lineage reads only its own
            expect(texts("faerunian", field)).toEqual(["Ayla"]);
            expect(texts("turami", field)).toEqual(["Anton"]);
            expect(texts("shou", field)).toEqual([]);
        }
        // the rest of the data reaches every generator as it is
        expect(keptFor("drow").data.sources).toBe(data.elf.sources);
    });
});

describe("a rule's credit", () => {
    // a joining letter or a derived name credits its rule's book by the data's title, so the two never disagree;
    // dragonborn and human names credit no rule (no joining letters, nothing derived)
    const crediting = Object.keys(SPECIES).filter((species) => species !== "dragonborn" && species !== "human");
    it.each(crediting)("names the book of a %s rule as the data titles it", (species) => {
        const titles = new Set(readSpeciesData()[species].sources.map((source) => source.title));
        const random = seededRandom(5);
        const credits = SPECIES[species].lineages.flatMap(({ value }) =>
            ["feminine", "masculine"].flatMap((style) =>
                Array.from({ length: 150 }, () => generatorFor(value).generate({ style, expanded: true, random }))
            )
        );
        const bases = new Set(credits.flatMap((result) => result.parts.map((part) => part.basis).filter(Boolean)));
        expect(bases.size).toBeGreaterThan(0);
        expect([...bases].filter((basis) => !titles.has(basis))).toEqual([]);
    });
});
