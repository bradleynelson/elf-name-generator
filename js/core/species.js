// The app, page and storage read lineages only from here. Don't rename `subrace`, the word stored records use for a
// lineage: it would break saved names.

// Stored with saved names, sent to analytics and used by the name data, so keep the values stable. In the data, unisex
// marks a name published as both female and male.
export const SEX = Object.freeze({ FEMALE: "female", MALE: "male", UNISEX: "unisex" });

// Sourced: the drow write in Espruar too (Forgotten Realms Campaign Setting 3e p85; Forgotten Realms Player's Guide 4e
// p156)
const ESPRUAR = { font: "espruar", label: "Written in Espruar, the elven alphabet" };

// High elf stands for any surface elf. It's retired, but saved names still use it.
export const ELF_SUBRACES = ["high-elf", "sun-elf", "moon-elf", "wood-elf"];
export const DROW = "drow";

const L = { HIGH: "high-elf", SUN: "sun-elf", MOON: "moon-elf", WOOD: "wood-elf" };
const DETHEK = { font: "dethek", label: "Written in Dethek, the dwarven runes" };
// Sourced: the rare written Orc uses the Dethek alphabet (Sword Coast Adventurer's Guide p118; 4e Forgotten Realms
// Player's Guide p157 agrees)
const ORC_DETHEK = { ...DETHEK, label: "Written in Dethek, the dwarven runic script used by orcs" };
// Sourced: Gnome is written in the Dwarven alphabet (Player's Handbook 3.5e p17; Races of Stone 3.5e p48)
const GNOME_DETHEK = { ...DETHEK, label: "Written in Dethek, the dwarven runic script used by gnomes" };
// Sourced: goliaths have lately taken up the Dwarven alphabet (Races of Stone 3.5e p55), which in Faerûn is Dethek
const GOLIATH_DETHEK = { ...DETHEK, label: "Written in Dethek, the dwarven runic script used by goliaths" };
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
// Sourced: the scripts of the human tongues (Forgotten Realms Campaign Setting 3e p85). Thorass for Faerûnian, and one
// script for all of a lineage's peoples, are our own picks.
const THORASS = { font: "thorass", label: "Written in Thorass, the script of most human tongues" };
// Sourced: Halfling is written in the Common script (Races of the Wild 3.5e p60), which in Faerûn is Thorass
const HALFLING_THORASS = { ...THORASS, label: "Written in Thorass, the script of Common, which halflings use" };
// Sourced: Infernal has its own script (Player's Handbook 5e, languages table; 3.5e)
const INFERNAL = { font: "infernal", label: "Written in Infernal, the script of devils" };
// We found no published Celestial alphabet, so the letters are those of Agrippa's Of Occult Philosophy.
const CELESTIAL = { font: "celestial", label: "Written in the Celestial script, which Mulhorandi uses" };
const DAMARAN_DETHEK = { ...DETHEK, label: "Written in Dethek, the dwarven runic script Damaran uses" };
const TASHALAN_DETHEK = { ...DETHEK, label: "Written in Dethek, the dwarven runic script Tashalan uses" };
const AGLARONDAN_ESPRUAR = { ...ESPRUAR, label: "Written in Espruar, the elven alphabet Aglarondan uses" };
// Sourced: Dambrathan in Espruar, Shaaran in Dethek, Netherese in Draconic, and the Uthgardt speak Illuskan (Forgotten
// Realms Campaign Setting 3e p85). We found no published Imaskari alphabet, so Deep Imaskari names are in Thorass.
const DAMBRATHAN_ESPRUAR = { ...ESPRUAR, label: "Written in Espruar, the elven alphabet Dambrathan uses" };
const SHAARAN_DETHEK = { ...DETHEK, label: "Written in Dethek, the dwarven runic script Shaaran uses" };
// Chosen: no unisex where it would only mean names whose sex no source states. Offer it where names are built from parts
// that imply no sex (elves, Bahamut), or a source makes no difference by sex (duergar, virtue names)
export const FEMALE_AND_MALE = [SEX.FEMALE, SEX.MALE];
export const UNISEX_FEMALE_AND_MALE = [SEX.UNISEX, ...FEMALE_AND_MALE];
// Chosen: virtue names are unisex only, so the page never suggests a word suits one gender
export const UNISEX_ONLY = [SEX.UNISEX];

/**
 * Every species, in alphabetical order, as the species picker shows them: `label` and `plural` (as the page words
 * them), `adjective` (capitalized, for titles such as "Elven"), `analytics` (sent, see ANALYTICS.md), `generatorType`
 * (stored with saved names), `form` (its names' own language; the other is "common"), `sexes` it offers, `dataFile`,
 * `script` (the default), `lineages` in picker order, and `lineageWords`, mapping the lineage words the sources print
 * to the app's lineages (an empty list ties a name to no particular lineage). Optional: `meaningsNote` (the sources
 * panel's note when no part of the name has a known meaning).
 * A lineage: `value` (stored), `label`, `analytics` (sent), and optionally `script`, `sexes` (when they differ from its
 * species'), `note` (shown on the name card with every name of the lineage), `wildMagicOff` (why Wild Magic is switched
 * off for it), `unisexWildMagicOff` (the same, for its unisex names only) and `retired` (no longer offered).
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
        dataFile: "data/dragonbornNames.json?v=4.12.3",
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
        // The v3 site saved "dwarven" too. Those records carry no result, so they stay listed only.
        generatorType: "dwarven",
        form: "dwarvish",
        sexes: FEMALE_AND_MALE,
        meaningsNote:
            "Books give the meaning of only a few dwarf first names and clan names. Names built from the dwarven name tables show meanings, part by part.",
        dataFile: "data/dwarfNames.json?v=4.12.3",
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
        dataFile: "data/elfNames.json?v=4.12.3",
        script: ESPRUAR,
        lineages: [
            // No longer offered, so every name has a lineage. Keep it, or names saved with it won't show.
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
    gnome: {
        label: "gnome",
        plural: "gnomes",
        adjective: "Gnomish",
        analytics: "gnome",
        generatorType: "gnome",
        form: "gnomish",
        sexes: FEMALE_AND_MALE,
        meaningsNote:
            "The books that list gnome names seldom give their meanings. Names built from the gnome name tables show meanings, part by part.",
        dataFile: "data/gnomeNames.json?v=4.12.3",
        script: GNOME_DETHEK,
        lineages: [
            { value: "surface-gnome", label: "surface", analytics: "surface_gnome" },
            { value: "svirfneblin", label: "svirfneblin", analytics: "svirfneblin" }
        ],
        // Chosen: no source names rock and forest gnomes differently, so they share one lineage
        lineageWords: { gnome: [], rock: [], forest: [], surface: [], deep: ["svirfneblin"] }
    },
    goliath: {
        label: "goliath",
        plural: "goliaths",
        adjective: "Goliath",
        analytics: "goliath",
        generatorType: "goliath",
        form: "gol-kaa",
        sexes: UNISEX_FEMALE_AND_MALE,
        meaningsNote:
            "The books that list goliath names don’t give the meanings of birth names or clan names. A nickname is made of everyday words that mean what they say.",
        dataFile: "data/goliathNames.json?v=4.12.3",
        script: GOLIATH_DETHEK,
        lineages: [
            {
                value: "goliath",
                label: "goliath",
                analytics: "goliath",
                unisexWildMagicOff:
                    "Unisex goliath names already include every published birth name, so Wild Magic has no additional names to offer."
            }
        ],
        lineageWords: { goliath: [] }
    },
    "half-elf": {
        label: "half-elf",
        plural: "half-elves",
        adjective: "Half-Elven",
        analytics: "half_elf",
        generatorType: "half-elf",
        form: "elvish",
        sexes: FEMALE_AND_MALE,
        meaningsNote: "The books that name half-elves seldom give the meanings of their names.",
        dataFile: "data/halfElfNames.json?v=4.12.3",
        // Chosen: half-elves speak Common and Elven, and Aglarond, where many live, writes in Espruar
        script: ESPRUAR,
        // Chosen: one lineage. A half-elf's human or elven lineage is left to those species' own generators
        lineages: [{ value: "half-elf", label: "half-elf", analytics: "half_elf" }],
        lineageWords: { "half-elf": [] }
    },
    "half-orc": {
        label: "half-orc",
        plural: "half-orcs",
        adjective: "Half-Orcish",
        analytics: "half_orc",
        generatorType: "half-orc",
        form: "orcish",
        sexes: FEMALE_AND_MALE,
        meaningsNote: "The books that name half-orcs seldom give the meanings of their names.",
        dataFile: "data/halfOrcNames.json?v=4.12.3",
        // Sourced: the Realms' half-orcs speak Common and Orc (Races of Faerûn 3e p68)
        // Chosen: Orc's script, as no source names one for their names
        script: ORC_DETHEK,
        // Chosen: one lineage. Names tied to a human people or to orcs are left to those species' own generators
        lineages: [{ value: "half-orc", label: "half-orc", analytics: "half_orc" }],
        lineageWords: { "half-orc": [] }
    },
    halfling: {
        label: "halfling",
        plural: "halflings",
        adjective: "Halfling",
        analytics: "halfling",
        generatorType: "halfling",
        form: "halfling",
        sexes: FEMALE_AND_MALE,
        meaningsNote:
            "The books that list halfling names seldom give their meanings. Names built from the halfling name table show meanings, part by part.",
        dataFile: "data/halflingNames.json?v=4.12.3",
        script: HALFLING_THORASS,
        // Chosen: no source names the halfling peoples differently, so they share one lineage
        lineages: [{ value: "halfling", label: "halfling", analytics: "halfling" }],
        lineageWords: {
            halfling: [],
            lightfoot: [],
            strongheart: [],
            ghostwise: [],
            deep: [],
            tallfellow: [],
            hairfoot: []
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
        dataFile: "data/humanNames.json?v=4.12.3",
        script: THORASS,
        lineages: [
            { value: "faerunian", label: "Faerûnian", analytics: "faerunian" },
            { value: "aglarondan", label: "Aglarondan", analytics: "aglarondan", script: AGLARONDAN_ESPRUAR },
            { value: "arkaiun", label: "Arkaiun", analytics: "arkaiun", script: DAMBRATHAN_ESPRUAR },
            { value: "bedine", label: "Bedine", analytics: "bedine" },
            { value: "calishite", label: "Calishite", analytics: "calishite" },
            { value: "chondathan", label: "Chondathan", analytics: "chondathan" },
            { value: "chultan", label: "Chultan", analytics: "chultan", script: IOKHARIC },
            { value: "damaran", label: "Damaran", analytics: "damaran", script: DAMARAN_DETHEK },
            { value: "deep-imaskari", label: "Deep Imaskari", analytics: "deep_imaskari" },
            { value: "durpari", label: "Durpari", analytics: "durpari" },
            { value: "ffolk", label: "Ffolk", analytics: "ffolk" },
            { value: "halruaan", label: "Halruaan", analytics: "halruaan", script: IOKHARIC },
            { value: "illuskan", label: "Illuskan", analytics: "illuskan" },
            { value: "kozakuran", label: "Kozakuran", analytics: "kozakuran", script: IOKHARIC },
            { value: "lantanese", label: "Lantanese", analytics: "lantanese", script: IOKHARIC },
            { value: "mulan", label: "Mulan", analytics: "mulan", script: CELESTIAL },
            { value: "netherese", label: "Netherese", analytics: "netherese", script: IOKHARIC },
            { value: "rashemi", label: "Rashemi", analytics: "rashemi" },
            { value: "reghed", label: "Reghed", analytics: "reghed" },
            { value: "shaaran", label: "Shaaran", analytics: "shaaran", script: SHAARAN_DETHEK },
            { value: "shou", label: "Shou", analytics: "shou", script: IOKHARIC },
            { value: "tashalan", label: "Tashalan", analytics: "tashalan", script: TASHALAN_DETHEK },
            { value: "turami", label: "Turami", analytics: "turami" },
            { value: "ulutiun", label: "Ulutiun", analytics: "ulutiun" },
            { value: "uthgardt", label: "Uthgardt", analytics: "uthgardt" }
        ],
        // Chosen: a smaller people counts under the lineage nearest it; its names keep its own word
        lineageWords: {
            faerunian: ["faerunian"],
            aglarondan: ["aglarondan"],
            arkaiun: ["arkaiun"],
            bedine: ["bedine"],
            calishite: ["calishite"],
            chondathan: ["chondathan"],
            tethyrian: ["chondathan"],
            chultan: ["chultan"],
            damaran: ["damaran"],
            nar: ["damaran"],
            deep_imaskari: ["deep-imaskari"],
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
            netherese: ["netherese"],
            rashemi: ["rashemi"],
            gur: ["rashemi"],
            reghed: ["reghed"],
            shaaran: ["shaaran"],
            shou: ["shou"],
            tashalan: ["tashalan"],
            turami: ["turami"],
            ulutiun: ["ulutiun"],
            uthgardt: ["uthgardt"]
        }
    },
    orc: {
        label: "orc",
        plural: "orcs",
        adjective: "Orcish",
        analytics: "orc",
        // The v3 site saved "orc" too. Those records carry no result, so they stay listed only.
        generatorType: "orc",
        form: "orcish",
        sexes: FEMALE_AND_MALE,
        // Sourced: orc names don't always have meaning in Orc (Volo's Guide to Monsters p89)
        meaningsNote:
            "Orc names don’t always have a meaning, and no book gives the meaning of an orc’s first name or surname.",
        dataFile: "data/orcNames.json?v=4.12.3",
        script: ORC_DETHEK,
        // Chosen: no Realms source names orc peoples differently, so orogs and ogrillons born of orcs count as orcs
        lineages: [{ value: "orc", label: "orc", analytics: "orc" }],
        lineageWords: { orc: [], orog: [] }
    },
    tiefling: {
        label: "tiefling",
        plural: "tieflings",
        adjective: "Tiefling",
        analytics: "tiefling",
        generatorType: "tiefling",
        form: "infernal",
        sexes: FEMALE_AND_MALE,
        meaningsNote:
            "The books that list Infernal names don’t give their meanings. A virtue name is an everyday word that means what it says.",
        dataFile: "data/tieflingNames.json?v=4.12.3",
        script: INFERNAL,
        // Sourced kinds (Player's Handbook 5e p38). Chosen: they are the lineage choices, and names from a human culture
        // are left to the human lineages
        lineages: [
            { value: "infernal", label: "Infernal", analytics: "infernal" },
            {
                value: "virtue",
                label: "Virtue",
                analytics: "virtue",
                sexes: UNISEX_ONLY,
                // Chosen: they are everyday words, so they take the script of most human tongues
                script: THORASS,
                wildMagicOff:
                    "Virtue names are whole words chosen for their meaning, so Wild Magic has no components to extract."
            }
        ],
        lineageWords: { infernal: ["infernal"], virtue: ["virtue"] }
    }
};

/** The site starts on this species' first offered lineage. */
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

/** Why Wild Magic is switched off for a lineage's names of one sex; undefined where it is offered. */
export function getWildMagicOff(subrace, sex) {
    const { wildMagicOff, unisexWildMagicOff } = getLineage(subrace);
    return wildMagicOff ?? (sex === SEX.UNISEX ? unisexWildMagicOff : undefined);
}

export const getOfferedLineages = (speciesName, current) =>
    SPECIES[speciesName].lineages.filter((lineage) => !lineage.retired || lineage.value === current);

export const getLoreId = (speciesName) => `lore-${SPECIES[speciesName].plural}`;

export const formatLoreLinkText = (speciesName) => `${SPECIES[speciesName].adjective} Etymology & Realmslore`;

export const getSpeciesName = (subrace) =>
    Object.keys(SPECIES).find((name) => SPECIES[name].lineages.some((lineage) => lineage.value === subrace));

// A style with no entry leaves the sex to the generator.
export const SEX_BY_STYLE = {
    feminine: SEX.FEMALE,
    masculine: SEX.MALE,
    unisex: SEX.UNISEX,
    female: SEX.FEMALE,
    male: SEX.MALE
};

const SEXES = new Set(Object.values(SEX_BY_STYLE));

/**
 * What a name is, in the picker's order and words: "female elf · sun lineage", or "male orc" for a species with one
 * lineage. Leave out a part we don't know (older records, other races from the previous site), so the line can be
 * empty.
 * @param {{ sex?: string, subrace?: string }} kind - a result's sex and lineage
 */
export function formatNameKind({ sex, subrace }) {
    const lineage = getLineage(subrace);
    const gender = SEXES.has(sex) ? sex : undefined;
    const species = [gender, lineage?.species.label].filter(Boolean).join(" ");
    const hasLineageChoice = lineage?.species.lineages.length > 1;
    return [species, hasLineageChoice && `${lineage.label} lineage`].filter(Boolean).join(" · ");
}

/**
 * Whose names a lineage's note is about: "wild dwarves", or "female orcs" for a species with one lineage, where the
 * note concerns one gender's names.
 */
export function formatPluralKind({ sex, subrace }) {
    const { label, species } = getLineage(subrace);
    const kind = species.lineages.length > 1 ? label : sex;
    return `${kind} ${species.plural}`;
}

export function formatNameWithKind(name, kind) {
    const words = formatNameKind(kind);
    return words ? `${name} (${words})` : name;
}

const SEXED_STYLES = ["feminine", "masculine"];
const PICKER_STYLES = ["unisex", ...SEXED_STYLES];

/** Includes the shown name's style even when the lineage no longer offers it. */
export function getStylesFor(subrace, current) {
    const { sexes, species } = getLineage(subrace);
    const isOffered = (style) => (sexes ?? species.sexes).includes(SEX_BY_STYLE[style]);
    return PICKER_STYLES.filter((style) => isOffered(style) || style === current);
}

export const getStyleForSex = (sex) => SEXED_STYLES.find((style) => SEX_BY_STYLE[style] === sex) || "unisex";
