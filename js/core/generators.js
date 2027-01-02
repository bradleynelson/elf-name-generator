// Only this file knows which generator serves which lineage. Never let generators import each other.
import { BahamutNameGenerator } from "./BahamutNameGenerator.js?v=4.13.0";
import { DragonbornNameGenerator } from "./DragonbornNameGenerator.js?v=4.13.0";
import { DRAGONBORN_LINEAGE_RULES } from "./dragonbornLineages.js?v=4.13.0";
import { DwarfNameGenerator } from "./DwarfNameGenerator.js?v=4.13.0";
import { DWARF_LINEAGE_RULES } from "./dwarfLineages.js?v=4.13.0";
import { ElfNameGenerator } from "./ElfNameGenerator.js?v=4.13.0";
import { ELF_LINEAGE_RULES } from "./elfLineages.js?v=4.13.0";
import { GnomeNameGenerator } from "./GnomeNameGenerator.js?v=4.13.0";
import { GNOME_LINEAGE_RULES } from "./gnomeLineages.js?v=4.13.0";
import { GoliathNameGenerator } from "./GoliathNameGenerator.js?v=4.13.0";
import { GOLIATH_LINEAGE_RULES } from "./goliathLineages.js?v=4.13.0";
import { HalfSpeciesNameGenerator } from "./HalfSpeciesNameGenerator.js?v=4.13.0";
import { HALF_ELF_LINEAGE_RULES } from "./halfElfLineages.js?v=4.13.0";
import { HALF_ORC_LINEAGE_RULES } from "./halfOrcLineages.js?v=4.13.0";
import { HalflingNameGenerator } from "./HalflingNameGenerator.js?v=4.13.0";
import { HALFLING_LINEAGE_RULES } from "./halflingLineages.js?v=4.13.0";
import { HumanNameGenerator } from "./HumanNameGenerator.js?v=4.13.0";
import { HUMAN_LINEAGE_RULES } from "./humanLineages.js?v=4.13.0";
import { OrcNameGenerator } from "./OrcNameGenerator.js?v=4.13.0";
import { ORC_LINEAGE_RULES } from "./orcLineages.js?v=4.13.0";
import { DROW, DWARF_LINEAGES, ELF_SUBRACES } from "./species.js?v=4.13.0";
import { NAME_TYPE, TABLE_TYPE } from "./speciesData.js?v=4.13.0";
import { TieflingNameGenerator } from "./TieflingNameGenerator.js?v=4.13.0";
import { TIEFLING_LINEAGE_RULES } from "./tieflingLineages.js?v=4.13.0";

/**
 * What every lineage's generator offers the app. A part, structure or surname change keeps every other part in its
 * slot, so locks stay valid; it returns null when unavailable and does not count as a roll.
 * @typedef {Object} NameGenerator
 * @property {function(string): boolean} [hasSmallPool] - whether a style's rolls without Wild Magic draw only published
 *   first names, few enough to repeat often; generators that never do leave it out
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
 * @property {function(NameResult, string, { expanded?: boolean, locked: Set<string> }): Part[]} getOpenChoices - for a
 *   component with others after it: all that work with the ones before it, whatever follows now. `locked`: the keys of
 *   the later components to keep
 * @property {function(NameResult, string, Part, Object): (NameResult|null)} generateKindChange - the part changed to a
 *   choice from another of its tabs, or to one of getOpenChoices, with what follows drawn to fit (but for `locked`, as
 *   there); every other section is kept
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

// A name printed as both drow and plain elf belongs to both. Keep this one shared function: the surface lineages share
// one filtered copy of the data because of it.
const readsSurfaceElf = (entry) => entry.generic || entry.lineages.some((tied) => tied !== DROW);
const tiedTo = (lineage) => (entry) => entry.lineages.includes(lineage);
const ownOrAny = (lineage) => (entry) => entry.generic || entry.lineages.includes(lineage);
// Shield and gold dwarves also get the names no source ties to a lineage; wild dwarves and duergar only get their own.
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
    // No table, so new wild names come only from split components of their own names.
    dwarf(DWARF_LINEAGES.WILD, tiedTo(DWARF_LINEAGES.WILD), []),
    dwarf(DWARF_LINEAGES.DUERGAR, tiedTo(DWARF_LINEAGES.DUERGAR), [NAME_TYPE.GIVEN]),
    {
        species: "gnome",
        lineages: ["surface-gnome"],
        reads: (entry) => entry.generic,
        tables: [NAME_TYPE.GIVEN, TABLE_TYPE.NICKNAME],
        Generator: GnomeNameGenerator,
        rules: GNOME_LINEAGE_RULES["surface-gnome"]
    },
    {
        species: "gnome",
        lineages: ["svirfneblin"],
        reads: tiedTo("svirfneblin"),
        tables: [NAME_TYPE.GIVEN],
        Generator: GnomeNameGenerator,
        rules: GNOME_LINEAGE_RULES.svirfneblin
    },
    {
        species: "goliath",
        lineages: ["goliath"],
        reads: () => true,
        tables: Object.values(TABLE_TYPE),
        Generator: GoliathNameGenerator,
        rules: GOLIATH_LINEAGE_RULES.goliath
    },
    {
        species: "half-elf",
        lineages: ["half-elf"],
        reads: () => true,
        tables: [],
        Generator: HalfSpeciesNameGenerator,
        rules: HALF_ELF_LINEAGE_RULES["half-elf"]
    },
    {
        species: "half-orc",
        lineages: ["half-orc"],
        reads: () => true,
        tables: [],
        Generator: HalfSpeciesNameGenerator,
        rules: HALF_ORC_LINEAGE_RULES["half-orc"]
    },
    {
        species: "halfling",
        lineages: ["halfling"],
        reads: () => true,
        tables: [NAME_TYPE.GIVEN, TABLE_TYPE.NICKNAME],
        Generator: HalflingNameGenerator,
        rules: HALFLING_LINEAGE_RULES.halfling
    },
    // Only its own names, so Faerûnian doesn't become a mix of every other people.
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
    // Tymanther reads the names tied to no lineage; Bahamut only its Draconic words.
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
    },
    ...Object.values(TIEFLING_LINEAGE_RULES).map((rules) => ({
        species: "tiefling",
        lineages: [rules.lineage],
        reads: tiedTo(rules.lineage),
        tables: [],
        Generator: TieflingNameGenerator,
        rules
    }))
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
