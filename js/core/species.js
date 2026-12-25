// The app, page and storage read lineages only from here. Stored records call a lineage `subrace` (renaming it would
// break saved names).

// A result's sex: stored with saved names and sent as a controlled analytics value, so keep the values stable.
export const SEX = Object.freeze({ FEMALE: "female", MALE: "male", NEUTRAL: "neutral" });
// The sex the name data records for a name published as both female and male.
export const UNISEX = "unisex";

// Sourced: the drow write in Espruar too (Forgotten Realms Campaign Setting 3e p85; Forgotten Realms Player's Guide 4e
// p156)
const ESPRUAR = { font: "espruar", label: "Written in Espruar, the elven alphabet" };

// high elf, the default, stands for any surface elf
export const ELF_SUBRACES = ["high-elf", "sun-elf", "moon-elf", "wood-elf"];
export const DROW = "drow";

const L = { HIGH: "high-elf", SUN: "sun-elf", MOON: "moon-elf", WOOD: "wood-elf" };
const DETHEK = { font: "dethek", label: "Written in Dethek, the dwarven runes" };
// Sourced: the rare written Orc uses the Dethek alphabet (Sword Coast Adventurer's Guide p118; 4e Forgotten Realms
// Player's Guide p157 agrees)
const ORC_DETHEK = { ...DETHEK, label: "Written in Dethek, the dwarven runic script used by orcs" };
export const DWARF_LINEAGES = Object.freeze({
    SHIELD: "shield-dwarf",
    GOLD: "gold-dwarf",
    WILD: "wild-dwarf",
    DUERGAR: "duergar"
});
const D = DWARF_LINEAGES;
// Sourced: Draconic is written in Iokharic (Draconomicon: Chromatic Dragons 4e p25; Forgotten Realms Player's Guide 4e
// p157)
const IOKHARIC = { font: "iokharic", label: "Written in Iokharic, the draconic script" };
// Sourced: the scripts of the human tongues (Forgotten Realms Campaign Setting 3e p85). Chosen: Thorass for Faerûnian,
// and one script for all of a lineage's peoples
const THORASS = { font: "thorass", label: "Written in Thorass, the script of most human tongues" };
// Chosen: no published Celestial alphabet was found, so the letters are those of Agrippa's Of Occult Philosophy
const CELESTIAL = { font: "celestial", label: "Written in the Celestial script, which Mulhorandi uses" };
const DAMARAN_DETHEK = { ...DETHEK, label: "Written in Dethek, the dwarven runic script Damaran uses" };
const TASHALAN_DETHEK = { ...DETHEK, label: "Written in Dethek, the dwarven runic script Tashalan uses" };
const AGLARONDAN_ESPRUAR = { ...ESPRUAR, label: "Written in Espruar, the elven alphabet Aglarondan uses" };
// Chosen: no unisex where it would only mean names whose sex no source states. Elves and dragonborn of Bahamut offer
// it, as their names are built from parts that imply no sex; duergar, as a source says their names do not differ by sex
export const FEMALE_AND_MALE = [SEX.FEMALE, SEX.MALE];
export const UNISEX_FEMALE_AND_MALE = [SEX.NEUTRAL, ...FEMALE_AND_MALE];

/**
 * Every species: `label` and `plural` (as the page words them), `adjective` (capitalized, for titles such as
 * "Elven"), `analytics` (sent, see ANALYTICS.md), `generatorType` (stored with saved names), `form` (its names' own
 * language; the other is "common"), `sexes` it offers, `dataFile`, `script` (the default), `lineages` in picker order, and `lineageWords`, mapping the lineage words the sources print
 * to the app's lineages (an empty list ties a name to no particular lineage). Optional: `meaningsNote` (the sources
 * panel's note when no part of the name has a known meaning).
 * A lineage: `value` (stored), `label`, `analytics` (sent), and optionally `script`, `sexes` (when they differ from its species'), `note` (shown on the name card
 * with every name of the lineage), `wildMagicOff` (why Wild Magic is switched off for it) and `retired` (no longer
 * offered). Species are listed in alphabetical order, as the
 * species picker shows them.
 */
export const SPECIES = {
    dragonborn: {
        label: "dragonborn",
        plural: "dragonborn",
        adjective: "Dragonborn",
        analytics: "dragonborn",
        generatorType: "dragonborn",
        form: "draconic",
        sexes: UNISEX_FEMALE_AND_MALE,
        // Sourced: no book gives either meaning; Erin M. Evans' blog gives two clans' (Kepeshkmolik, Verthisathurgiesh)
        meaningsNote:
            "No source gives the meaning of a dragonborn’s personal name. Only two clan names have a published meaning, Kepeshkmolik and Verthisathurgiesh, both from Erin M. Evans’ blog.",
        dataFile: "data/dragonbornNames.json?v=4.7.0",
        script: IOKHARIC,
        // Sourced: the Player's Handbook dragonborn live in Tymanther (Forgotten Realms Campaign Guide 4e pp186-187);
        // the dragonborn of Bahamut are reborn from other races (Races of the Dragon 3.5e pp18-19)
        lineages: [
            {
                value: "tymanther",
                label: "Tymanther",
                analytics: "tymanther",
                sexes: FEMALE_AND_MALE
            },
            {
                value: "bahamut",
                label: "Bahamut",
                analytics: "bahamut",
                // Chosen: every name is built from the word list, the few printed names too, so none is drawn whole
                wildMagicOff:
                    "Bahamut names are constructed directly from vocabulary rather than a pool of published names, so Wild Magic has no additional components to extract."
            }
        ],
        // Chosen: a dragon ancestry is not a lineage, so every PHB name is any Tymanther dragonborn's
        lineageWords: { dragonborn: [], bahamut: ["bahamut"] }
    },
    dwarf: {
        label: "dwarf",
        plural: "dwarves",
        adjective: "Dwarven",
        analytics: "dwarf",
        // saved records of the v3 site said "dwarven" too; they carry no result, so they stay listed only
        generatorType: "dwarven",
        form: "dwarvish",
        sexes: FEMALE_AND_MALE,
        meaningsNote:
            "Books give the meaning of only a few dwarf first names and clan names. Names built from the dwarven name tables (Wild Magic Mode) show meanings, part by part.",
        dataFile: "data/dwarfNames.json?v=4.7.0",
        script: DETHEK,
        lineages: [
            {
                value: D.SHIELD,
                label: "shield",
                analytics: "shield_dwarf"
            },
            {
                value: D.GOLD,
                label: "gold",
                analytics: "gold_dwarf"
            },
            {
                value: D.WILD,
                label: "wild",
                analytics: "wild_dwarf",
                // Sourced: FR11 Dwarves Deep p15
                note: "Wild dwarves have no clan names: they count themselves one family, dur Authalar, “the People”."
            },
            {
                value: D.DUERGAR,
                label: "duergar",
                analytics: "duergar",
                sexes: UNISEX_FEMALE_AND_MALE
            }
        ],
        // Chosen: mountain counts as shield, hill as gold; arctic, urdunnir and albino names are "any
        // dwarf". Sourced: FR11 calls shield and gold dwarves northern and southern, and wild dwarves jungle dwarves.
        lineageWords: {
            dwarf: [],
            shield: [D.SHIELD],
            mountain: [D.SHIELD],
            gold: [D.GOLD],
            hill: [D.GOLD],
            wild: [D.WILD],
            gray: [D.DUERGAR],
            arctic: [],
            urdunnir: [],
            albino: []
        }
    },
    elf: {
        label: "elf",
        plural: "elves",
        adjective: "Elven",
        analytics: "elf",
        generatorType: "elven",
        form: "elvish",
        sexes: UNISEX_FEMALE_AND_MALE,
        dataFile: "data/elfNames.json?v=4.7.0",
        script: ESPRUAR,
        lineages: [
            // Chosen (2026-11-23): no longer offered, so every name has a lineage; kept so names saved with it still show
            { value: L.HIGH, label: "any", analytics: "any", retired: true },
            { value: L.SUN, label: "sun", analytics: "sun_elf" },
            { value: L.MOON, label: "moon", analytics: "moon_elf" },
            { value: L.WOOD, label: "wood", analytics: "wood_elf" },
            { value: DROW, label: "drow", analytics: "drow" }
        ],
        lineageWords: {
            elf: [],
            sun: [L.SUN],
            moon: [L.MOON],
            wood: [L.WOOD],
            // Chosen: FR wild elves have no app option; their names inform the wood-elf choice.
            wild: [L.WOOD],
            // Chosen: sun and moon elves are the high elves, so "high" leans to both. Eladrin count as high elves (4e's
            // playable eladrin are its high elves); 5e's fey eladrin never reach the site data.
            high: [L.SUN, L.MOON],
            eladrin: [L.SUN, L.MOON],
            // Sourced: in the Realms, moon elves are "also called silver or gray elves" (FRCS 2e p11, 1e p44; PHB 5e p19).
            gray: [L.MOON],
            // Chosen: elven peoples the app does not offer count for any lineage, never for one they are not.
            sea: [],
            aquatic: [],
            star: [],
            avariel: [],
            lythari: [],
            fey_ri: [],
            llewyrr: [],
            drow: [DROW]
        }
    },
    human: {
        label: "human",
        plural: "humans",
        adjective: "Human",
        analytics: "human",
        generatorType: "human",
        form: "human",
        sexes: FEMALE_AND_MALE,
        dataFile: "data/humanNames.json?v=4.7.0",
        script: THORASS,
        lineages: [
            { value: "faerunian", label: "Faerûnian", analytics: "faerunian" },
            { value: "aglarondan", label: "Aglarondan", analytics: "aglarondan", script: AGLARONDAN_ESPRUAR },
            { value: "bedine", label: "Bedine", analytics: "bedine" },
            { value: "calishite", label: "Calishite", analytics: "calishite" },
            { value: "chondathan", label: "Chondathan", analytics: "chondathan" },
            { value: "chultan", label: "Chultan", analytics: "chultan", script: IOKHARIC },
            { value: "damaran", label: "Damaran", analytics: "damaran", script: DAMARAN_DETHEK },
            { value: "durpari", label: "Durpari", analytics: "durpari" },
            { value: "ffolk", label: "Ffolk", analytics: "ffolk" },
            { value: "halruaan", label: "Halruaan", analytics: "halruaan", script: IOKHARIC },
            { value: "illuskan", label: "Illuskan", analytics: "illuskan" },
            { value: "kozakuran", label: "Kozakuran", analytics: "kozakuran", script: IOKHARIC },
            { value: "lantanese", label: "Lantanese", analytics: "lantanese", script: IOKHARIC },
            { value: "mulan", label: "Mulan", analytics: "mulan", script: CELESTIAL },
            { value: "rashemi", label: "Rashemi", analytics: "rashemi" },
            { value: "reghed", label: "Reghed", analytics: "reghed" },
            { value: "shou", label: "Shou", analytics: "shou", script: IOKHARIC },
            { value: "tashalan", label: "Tashalan", analytics: "tashalan", script: TASHALAN_DETHEK },
            { value: "turami", label: "Turami", analytics: "turami" },
            { value: "ulutiun", label: "Ulutiun", analytics: "ulutiun" }
        ],
        // Chosen: a smaller people counts under the lineage nearest it; its names keep its own word
        lineageWords: {
            faerunian: ["faerunian"],
            aglarondan: ["aglarondan"],
            bedine: ["bedine"],
            calishite: ["calishite"],
            chondathan: ["chondathan"],
            tethyrian: ["chondathan"],
            chultan: ["chultan"],
            damaran: ["damaran"],
            nar: ["damaran"],
            durpari: ["durpari"],
            imaskari: ["durpari"],
            ffolk: ["ffolk"],
            halruaan: ["halruaan"],
            illuskan: ["illuskan"],
            northlander: ["illuskan"],
            kozakuran: ["kozakuran"],
            lantanese: ["lantanese"],
            mulan: ["mulan"],
            chessentan: ["mulan"],
            untheric: ["mulan"],
            rashemi: ["rashemi"],
            gur: ["rashemi"],
            reghed: ["reghed"],
            shou: ["shou"],
            tashalan: ["tashalan"],
            turami: ["turami"],
            ulutiun: ["ulutiun"]
        }
    },
    orc: {
        label: "orc",
        plural: "orcs",
        adjective: "Orcish",
        analytics: "orc",
        // saved records of the v3 site said "orc" too; they carry no result, so they stay listed only
        generatorType: "orc",
        form: "orcish",
        sexes: FEMALE_AND_MALE,
        // Sourced: orc names don't always have meaning in Orc (Volo's Guide to Monsters p89)
        meaningsNote:
            "Orc names don’t always have a meaning, and no book gives the meaning of an orc’s first name or surname.",
        dataFile: "data/orcNames.json?v=4.7.0",
        script: ORC_DETHEK,
        // Chosen: no Realms source names orc peoples differently, so orogs count as orcs and there is one lineage
        lineages: [{ value: "orc", label: "orc", analytics: "orc" }],
        lineageWords: { orc: [], orog: [] }
    }
};

/** The species the site starts on, with its first offered lineage. */
export const DEFAULT_SPECIES = "elf";

export const SUBRACES = Object.values(SPECIES).flatMap((species) => species.lineages.map((lineage) => lineage.value));

/**
 * A lineage's description with its species and script (the species' own when it has none). Read live, so a species
 * registered in a test is found too.
 * @returns {{ value: string, label: string, analytics: string, script: { font: string, label: string },
 *   species: Object } | undefined} undefined for a value no species offers
 */
export function getLineage(value) {
    for (const species of Object.values(SPECIES)) {
        const lineage = species.lineages.find((l) => l.value === value);
        if (lineage) return { ...lineage, species, script: lineage.script || species.script };
    }
    return undefined;
}

/** The lineages the picker offers for a species: all but the retired ones, unless one is the lineage shown now. */
export const getOfferedLineages = (speciesName, current) =>
    SPECIES[speciesName].lineages.filter((lineage) => !lineage.retired || lineage.value === current);

/** The id of a species' section in the page's lore ("lore-elves"). */
export const getLoreId = (speciesName) => `lore-${SPECIES[speciesName].plural}`;

/** The words of the link from a name's sources to its species' lore: the section's title, with the species' adjective. */
export const formatLoreLinkText = (speciesName) => `${SPECIES[speciesName].adjective} Etymology & Realmslore`;

/** The name of the species that offers a lineage ("elf", "dwarf"), or undefined. */
export const getSpeciesName = (subrace) =>
    Object.keys(SPECIES).find((name) => SPECIES[name].lineages.some((lineage) => lineage.value === subrace));

// The sex each name style implies; a style with no entry leaves it to the generator.
export const SEX_BY_STYLE = {
    feminine: SEX.FEMALE,
    masculine: SEX.MALE,
    neutral: SEX.NEUTRAL,
    female: SEX.FEMALE,
    male: SEX.MALE
};

const SEXES = new Set(Object.values(SEX_BY_STYLE));

// The word people see for a sex whose stored value reads differently; the stored value is kept for saved names and analytics.
const SEX_LABELS = { [SEX.NEUTRAL]: "unisex" };

/**
 * The words that say what a name is, in the picker's order and words: "female elf · sun lineage", or "male orc" for a
 * species with one lineage. Leaves out a part it does not know (older records, other races from the previous site), so
 * the line can be empty.
 * @param {{ sex?: string, subrace?: string }} kind - a result's sex and lineage
 */
export function formatNameKind({ sex, subrace }) {
    const lineage = getLineage(subrace);
    const gender = SEXES.has(sex) ? SEX_LABELS[sex] || sex : undefined;
    const species = [gender, lineage?.species.label].filter(Boolean).join(" ");
    const hasLineageChoice = lineage?.species.lineages.length > 1;
    return [species, hasLineageChoice && `${lineage.label} lineage`].filter(Boolean).join(" · ");
}

/**
 * Whose names a note about a lineage speaks of, in the plural: "wild dwarves", or "female orcs" for a species with one
 * lineage, whose note concerns one gender's names.
 */
export function formatPluralKind({ sex, subrace }) {
    const { label, species } = getLineage(subrace);
    const kind = species.lineages.length > 1 ? label : SEX_LABELS[sex] || sex;
    return `${kind} ${species.plural}`;
}

/** A name with what it is after it in parentheses ("Aelar (male elf · moon lineage)"); the bare name if nothing is known. */
export function formatNameWithKind(name, kind) {
    const words = formatNameKind(kind);
    return words ? `${name} (${words})` : name;
}

const SEXED_STYLES = ["feminine", "masculine"];
const PICKER_STYLES = ["neutral", ...SEXED_STYLES];

/** The picker's styles a lineage offers, in picker order, with the style of the name shown now when it no longer does. */
export function getStylesFor(subrace, current) {
    const { sexes, species } = getLineage(subrace);
    const isOffered = (style) => (sexes ?? species.sexes).includes(SEX_BY_STYLE[style]);
    return PICKER_STYLES.filter((style) => isOffered(style) || style === current);
}

/** The page's style for a result's sex (a restored name sets the picker back to it); "neutral" for any other sex. */
export const getStyleForSex = (sex) => SEXED_STYLES.find((style) => SEX_BY_STYLE[style] === sex) || "neutral";
