// The one place that knows which generator serves which lineage; generators never import each other.
import { BahamutNameGenerator } from "./BahamutNameGenerator.js?v=4.7.0";
import { DragonbornNameGenerator } from "./DragonbornNameGenerator.js?v=4.7.0";
import { DRAGONBORN_LINEAGE_RULES } from "./dragonbornLineages.js?v=4.7.0";
import { DwarfNameGenerator } from "./DwarfNameGenerator.js?v=4.7.0";
import { DWARF_LINEAGE_RULES } from "./dwarfLineages.js?v=4.7.0";
import { ElfNameGenerator } from "./ElfNameGenerator.js?v=4.7.0";
import { ELF_LINEAGE_RULES } from "./elfLineages.js?v=4.7.0";
import { HumanNameGenerator } from "./HumanNameGenerator.js?v=4.7.0";
import { HUMAN_LINEAGE_RULES } from "./humanLineages.js?v=4.7.0";
import { OrcNameGenerator } from "./OrcNameGenerator.js?v=4.7.0";
import { ORC_LINEAGE_RULES } from "./orcLineages.js?v=4.7.0";
import { DROW, DWARF_LINEAGES, ELF_SUBRACES } from "./species.js?v=4.7.0";
import { NAME_TYPE } from "./speciesData.js?v=4.7.0";

/**
 * What every lineage's generator offers the app. A part, structure or surname change keeps every other part in its
 * slot, so locks stay valid; it returns null when unavailable and does not count as a roll.
 * @typedef {Object} NameGenerator
 * @property {function(string): boolean} [hasSmallPool] - whether the published names for a style are few enough to
 *   repeat often; only generators that draw published names by default have it
 * @property {function(Object): NameResult} generate - options: `style`, `expanded`, `random`, `locks` (parts
 *   to keep by key, with the result's `shape`, `familyShape` and `sex`) and `reshape` (a roll: locked slots keep their
 *   place but the shape may change to any that keeps them; otherwise `locks.shape` is kept)
 * @property {function(NameResult, string, { expanded?: boolean }): Part[]} optionsFor - the parts generatePartChange
 *   accepts for that key
 * @property {function(NameResult, string, Part): (NameResult|null)} generatePartChange - same result for the same part
 * @property {function(NameResult, Set<string>, Object): { control: string, on: boolean }[]} getStructureControls -
 *   the controls whose change builds with every part kept
 * @property {function(NameResult, string, Object): (NameResult|null)} generateStructureChange
 * @property {function(NameResult, string, Set<string>, Object): PartTab[]} [getPartTabs] - a part's kinds as the
 *   picker's tabs, in order; empty when the part has one kind. Only generators with a part of several kinds have it
 *   and `generateKindChange`
 * @property {function(NameResult, string, Part, Object): (NameResult|null)} [generateKindChange] - the part changed
 *   to a choice from another of its tabs; every other part is kept
 */

/**
 * One kind of a part, as a tab of its picker.
 * @typedef {Object} PartTab
 * @property {string} kind - stable; sent as an analytics value
 * @property {string} label - what the tab says
 * @property {Part[]} options - the current tab's are optionsFor's; another tab's offers nothing when switching to
 *   it would drop a locked part
 * @property {boolean} [isCurrent] - the part's own kind
 */

// Chosen: drow read what their sources tie to drow; the surface lineages read everything else (a name printed as both
// drow and plain elf serves both). One function, so the surface lineages share one filtered copy of the data.
const readsSurfaceElf = (entry) => entry.generic || entry.lineages.some((tied) => tied !== DROW);
const tiedTo = (lineage) => (entry) => entry.lineages.includes(lineage);
const ownOrAny = (lineage) => (entry) => entry.generic || entry.lineages.includes(lineage);
// One rule set per dwarf lineage, all one class, each handed its lineage's description (`rules`). Chosen: shield and gold dwarves also read the untagged "any dwarf" names; wild dwarves and duergar only their own.
const dwarf = (lineage, reads, tables) => ({
    species: "dwarf",
    lineages: [lineage],
    reads,
    tables,
    Generator: DwarfNameGenerator,
    rules: DWARF_LINEAGE_RULES[lineage]
});

/**
 * The rule sets: lineages served, `reads(entry)` (its share of the data), `tables` needed once each, generator class
 * (whose static `neededWords`, if any, the data must give once each, as it must the `neededWords` of `rules`),
 * and `rules`, the lineage's description the generator is built with. Rule sets with the same `reads` share one filtered
 * copy of the data.
 */
export const RULE_SETS = [
    ...ELF_SUBRACES.map((lineage) => ({
        species: "elf",
        lineages: [lineage],
        reads: readsSurfaceElf,
        tables: [NAME_TYPE.GIVEN],
        Generator: ElfNameGenerator,
        rules: ELF_LINEAGE_RULES[lineage]
    })),
    {
        species: "elf",
        lineages: [DROW],
        reads: tiedTo(DROW),
        tables: [NAME_TYPE.GIVEN, NAME_TYPE.HOUSE],
        Generator: ElfNameGenerator,
        rules: ELF_LINEAGE_RULES[DROW]
    },
    dwarf(DWARF_LINEAGES.SHIELD, ownOrAny(DWARF_LINEAGES.SHIELD), [NAME_TYPE.GIVEN]),
    dwarf(DWARF_LINEAGES.GOLD, ownOrAny(DWARF_LINEAGES.GOLD), [NAME_TYPE.GIVEN]),
    // No table; new wild names come only from split components of their own names
    dwarf(DWARF_LINEAGES.WILD, tiedTo(DWARF_LINEAGES.WILD), []),
    dwarf(DWARF_LINEAGES.DUERGAR, tiedTo(DWARF_LINEAGES.DUERGAR), [NAME_TYPE.GIVEN]),
    // Chosen: each human lineage reads only its own names, so Faerûnian never draws from the other peoples
    ...Object.values(HUMAN_LINEAGE_RULES).map((rules) => ({
        species: "human",
        lineages: [rules.lineage],
        reads: tiedTo(rules.lineage),
        tables: [],
        Generator: HumanNameGenerator,
        rules
    })),
    {
        species: "orc",
        lineages: ["orc"],
        reads: () => true,
        tables: [],
        Generator: OrcNameGenerator,
        rules: ORC_LINEAGE_RULES.orc
    },
    // Tymanther reads the names tied to no lineage; Bahamut only its Draconic words
    {
        species: "dragonborn",
        lineages: ["tymanther"],
        reads: (entry) => entry.generic,
        tables: [],
        Generator: DragonbornNameGenerator,
        rules: DRAGONBORN_LINEAGE_RULES.tymanther
    },
    {
        species: "dragonborn",
        lineages: ["bahamut"],
        reads: tiedTo("bahamut"),
        tables: [],
        Generator: BahamutNameGenerator,
        rules: DRAGONBORN_LINEAGE_RULES.bahamut
    }
];

/**
 * Gives each lineage's generator, built from its species' data the first time it is asked for.
 * @param {Object<string, Object>} dataBySpecies - each species' data, as loadSpeciesData gives it, by species name
 * @param {Object[]} [ruleSets=RULE_SETS]
 * @returns {function(string): NameGenerator} generatorFor(subrace): the generator that serves the lineage; throws for a
 *   lineage no rule set serves
 * @throws {Error} when a rule set's species has no data
 */
export function createGeneratorFor(dataBySpecies, ruleSets = RULE_SETS) {
    const generators = new Map();
    const shares = new Map(); // by species, then by `reads`
    const shareOf = (species, reads) => {
        const data = dataBySpecies[species];
        if (!shares.has(species)) shares.set(species, new Map());
        const ofSpecies = shares.get(species);
        if (!ofSpecies.has(reads)) {
            const [names, tables, words] = [data.names, data.tables, data.words].map((list) => list.filter(reads));
            ofSpecies.set(reads, { ...data, names, tables, words });
        }
        return ofSpecies.get(reads);
    };
    const missing = ruleSets.find(({ species }) => !dataBySpecies[species]);
    if (missing) throw new Error(`No name data for ${missing.species}`);
    const ruleSetOf = new Map(ruleSets.flatMap((ruleSet) => ruleSet.lineages.map((lineage) => [lineage, ruleSet])));
    return (subrace) => {
        const ruleSet = ruleSetOf.get(subrace);
        if (!ruleSet) throw new Error(`Unknown subrace: ${subrace}`);
        if (!generators.has(ruleSet)) {
            const { species, reads, Generator, rules } = ruleSet;
            generators.set(ruleSet, new Generator(shareOf(species, reads), rules));
        }
        return generators.get(ruleSet);
    };
}
