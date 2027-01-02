import { describe, expect, it } from "vitest";
import {
    DROW,
    ELF_SUBRACES,
    SEX_BY_STYLE,
    SPECIES,
    SUBRACES,
    getLineage,
    formatNameKind,
    formatPluralKind,
    formatNameWithKind,
    formatLoreLinkText,
    getLoreId,
    getStyleForSex,
    getStylesFor
} from "../../js/core/species.js";
import { readLineageData } from "../helpers/nameData.js";

describe("ELF_SUBRACES", () => {
    it("lists the four surface-elf subraces, high elf first (the default)", () => {
        expect(ELF_SUBRACES).toEqual(["high-elf", "sun-elf", "moon-elf", "wood-elf"]);
    });
});

describe("SUBRACES", () => {
    it("lists every lineage the app offers, species in alphabetical order: dragonborn, dwarves, elves (drow last), gnomes, goliaths, half-elves, half-orcs, halflings, humans, orcs, tieflings", () => {
        expect(DROW).toBe("drow");
        expect(SUBRACES).toEqual([
            "tymanther",
            "bahamut",
            "shield-dwarf",
            "gold-dwarf",
            "wild-dwarf",
            "duergar",
            ...ELF_SUBRACES,
            "drow",
            "surface-gnome",
            "svirfneblin",
            "goliath",
            "half-elf",
            "half-orc",
            "halfling",
            "faerunian",
            "aglarondan",
            "arkaiun",
            "bedine",
            "calishite",
            "chondathan",
            "chultan",
            "damaran",
            "deep-imaskari",
            "durpari",
            "ffolk",
            "halruaan",
            "illuskan",
            "kozakuran",
            "lantanese",
            "mulan",
            "netherese",
            "rashemi",
            "reghed",
            "shaaran",
            "shou",
            "tashalan",
            "turami",
            "ulutiun",
            "uthgardt",
            "orc",
            "infernal",
            "virtue"
        ]);
    });
});

describe("the species description", () => {
    it("notes only a lineage that lacks a part its species has: naming conventions belong in Etymology & Realmslore", () => {
        const noted = Object.values(SPECIES).flatMap((s) => s.lineages.filter((l) => l.note).map((l) => l.value));
        expect(noted).toEqual(["wild-dwarf"]);
    });

    it("keeps the values stored with saved names and sent in usage events (ANALYTICS.md)", () => {
        expect(SPECIES.elf.lineages.map((l) => [l.value, l.label, l.analytics])).toEqual([
            ["high-elf", "any", "any"],
            ["sun-elf", "sun", "sun_elf"],
            ["moon-elf", "moon", "moon_elf"],
            ["wood-elf", "wood", "wood_elf"],
            ["drow", "drow", "drow"]
        ]);
        expect(SPECIES.elf.analytics).toBe("elf");
        expect(SPECIES.dwarf.lineages.map((l) => [l.value, l.label, l.analytics])).toEqual([
            ["shield-dwarf", "shield", "shield_dwarf"],
            ["gold-dwarf", "gold", "gold_dwarf"],
            ["wild-dwarf", "wild", "wild_dwarf"],
            ["duergar", "duergar", "duergar"]
        ]);
        expect(SPECIES.dwarf.analytics).toBe("dwarf");
        expect(SPECIES.orc.lineages.map((l) => [l.value, l.label, l.analytics])).toEqual([["orc", "orc", "orc"]]);
        expect(SPECIES.orc.analytics).toBe("orc");
        expect(SPECIES.dragonborn.lineages.map((l) => [l.value, l.label, l.analytics])).toEqual([
            ["tymanther", "Tymanther", "tymanther"],
            ["bahamut", "Bahamut", "bahamut"]
        ]);
        expect(SPECIES.dragonborn.analytics).toBe("dragonborn");
        expect(SPECIES.goliath.lineages.map((l) => [l.value, l.label, l.analytics])).toEqual([
            ["goliath", "goliath", "goliath"]
        ]);
        expect(SPECIES.goliath.analytics).toBe("goliath");
        expect(SPECIES.gnome.lineages.map((l) => [l.value, l.label, l.analytics])).toEqual([
            ["surface-gnome", "surface", "surface_gnome"],
            ["svirfneblin", "svirfneblin", "svirfneblin"]
        ]);
        expect(SPECIES.gnome.analytics).toBe("gnome");
        expect(SPECIES["half-elf"].lineages.map((l) => [l.value, l.label, l.analytics])).toEqual([
            ["half-elf", "half-elf", "half_elf"]
        ]);
        expect(SPECIES["half-elf"].analytics).toBe("half_elf");
        expect(SPECIES["half-orc"].lineages.map((l) => [l.value, l.label, l.analytics])).toEqual([
            ["half-orc", "half-orc", "half_orc"]
        ]);
        expect(SPECIES["half-orc"].analytics).toBe("half_orc");
        expect(SPECIES.halfling.lineages.map((l) => [l.value, l.label, l.analytics])).toEqual([
            ["halfling", "halfling", "halfling"]
        ]);
        expect(SPECIES.halfling.analytics).toBe("halfling");
        expect(SPECIES.tiefling.lineages.map((l) => [l.value, l.label, l.analytics])).toEqual([
            ["infernal", "Infernal", "infernal"],
            ["virtue", "Virtue", "virtue"]
        ]);
        expect(SPECIES.tiefling.analytics).toBe("tiefling");
        // a saved record's generatorType says its species; "orc" is also what the v3 site stored
        expect(Object.values(SPECIES).map((s) => s.generatorType)).toEqual([
            "dragonborn",
            "dwarven",
            "elven",
            "gnome",
            "goliath",
            "half-elf",
            "half-orc",
            "halfling",
            "human",
            "orc",
            "tiefling"
        ]);
    });

    it("offers humans Faerûnian first, then the other peoples in alphabetical order", () => {
        const { human } = SPECIES;
        expect(human.lineages.map((l) => [l.value, l.label, l.analytics])).toEqual([
            ["faerunian", "Faerûnian", "faerunian"],
            ["aglarondan", "Aglarondan", "aglarondan"],
            ["arkaiun", "Arkaiun", "arkaiun"],
            ["bedine", "Bedine", "bedine"],
            ["calishite", "Calishite", "calishite"],
            ["chondathan", "Chondathan", "chondathan"],
            ["chultan", "Chultan", "chultan"],
            ["damaran", "Damaran", "damaran"],
            ["deep-imaskari", "Deep Imaskari", "deep_imaskari"],
            ["durpari", "Durpari", "durpari"],
            ["ffolk", "Ffolk", "ffolk"],
            ["halruaan", "Halruaan", "halruaan"],
            ["illuskan", "Illuskan", "illuskan"],
            ["kozakuran", "Kozakuran", "kozakuran"],
            ["lantanese", "Lantanese", "lantanese"],
            ["mulan", "Mulan", "mulan"],
            ["netherese", "Netherese", "netherese"],
            ["rashemi", "Rashemi", "rashemi"],
            ["reghed", "Reghed", "reghed"],
            ["shaaran", "Shaaran", "shaaran"],
            ["shou", "Shou", "shou"],
            ["tashalan", "Tashalan", "tashalan"],
            ["turami", "Turami", "turami"],
            ["ulutiun", "Ulutiun", "ulutiun"],
            ["uthgardt", "Uthgardt", "uthgardt"]
        ]);
        expect([human.label, human.plural, human.adjective, human.analytics]).toEqual([
            "human",
            "humans",
            "Human",
            "human"
        ]);
    });

    it("writes each human people's names in its own script", () => {
        const fonts = Object.fromEntries(SPECIES.human.lineages.map((l) => [l.value, getLineage(l.value).script.font]));
        expect(fonts).toEqual({
            faerunian: "thorass",
            aglarondan: "espruar",
            arkaiun: "espruar",
            bedine: "thorass",
            calishite: "thorass",
            chondathan: "thorass",
            chultan: "iokharic",
            damaran: "dethek",
            "deep-imaskari": "thorass",
            durpari: "thorass",
            ffolk: "thorass",
            halruaan: "iokharic",
            illuskan: "thorass",
            kozakuran: "iokharic",
            lantanese: "iokharic",
            mulan: "celestial",
            netherese: "iokharic",
            rashemi: "thorass",
            reghed: "thorass",
            shaaran: "dethek",
            shou: "iokharic",
            tashalan: "dethek",
            turami: "thorass",
            ulutiun: "thorass",
            uthgardt: "thorass"
        });
    });

    it("labels each script by its name, and by the people that borrow it", () => {
        const borrowed = {
            aglarondan: "Aglarondan",
            arkaiun: "Dambrathan",
            damaran: "Damaran",
            shaaran: "Shaaran",
            tashalan: "Tashalan",
            mulan: "Mulhorandi"
        };
        for (const { value } of Object.values(SPECIES).flatMap((s) => s.lineages)) {
            const { font, label } = getLineage(value).script;
            expect(label.toLowerCase(), value).toMatch(new RegExp(`^written in (the )?${font}\\b`));
            if (borrowed[value]) expect(label).toContain(borrowed[value]);
        }
    });

    it("ties the dragonborn data's own word to no lineage, and Bahamut's to Bahamut", () => {
        expect(SPECIES.dragonborn.lineageWords).toEqual({ dragonborn: [], bahamut: ["bahamut"] });
    });

    it("ties only deep gnomes' names to one of these species' lineages: the other words name peoples that share one", () => {
        const wordsOf = (...names) => names.map((name) => SPECIES[name].lineageWords);
        expect(wordsOf("gnome", "goliath", "half-elf", "half-orc", "halfling")).toEqual([
            { gnome: [], rock: [], forest: [], surface: [], deep: ["svirfneblin"] },
            { goliath: [] },
            { "half-elf": [] },
            { "half-orc": [] },
            {
                halfling: [],
                lightfoot: [],
                strongheart: [],
                ghostwise: [],
                deep: [],
                tallfellow: [],
                hairfoot: []
            }
        ]);
    });

    it.each([
        ["surface-gnome", "gnome names seldom give their meanings"],
        ["goliath", "goliath names don’t give the meanings of birth names or clan names"],
        ["half-elf", "half-elves seldom give the meanings of their names"],
        ["half-orc", "half-orcs seldom give the meanings of their names"],
        ["halfling", "halfling names seldom give their meanings"]
    ])("%s: the meanings note is true, as no published first or family name has one", (lineage, claim) => {
        expect(getLineage(lineage).species.meaningsNote).toContain(claim);
        const { names } = readLineageData(lineage);
        expect(names.length).toBeGreaterThan(0);
        expect(names.filter((name) => name.meaning)).toEqual([]);
    });

    it("counts the smaller human peoples under the lineage they belong to, each word under exactly one", () => {
        const words = Object.entries(SPECIES.human.lineageWords);
        const joined = words.filter(([word, lineages]) => lineages.join() !== word.replace("_", "-"));
        expect(joined.map(([word, lineages]) => `${word}: ${lineages}`)).toEqual([
            "tethyrian: chondathan",
            "nar: damaran",
            "imaskari: durpari",
            "northlander: illuskan",
            "chessentan: mulan",
            "untheric: mulan",
            "gur: rashemi"
        ]);
        expect(new Set(words.flatMap(([, lineages]) => lineages))).toEqual(
            new Set(SPECIES.human.lineages.map((l) => l.value))
        );
    });

    it("gives a reason wherever Wild Magic is switched off, and only there", () => {
        const off = Object.values(SPECIES).flatMap((s) => s.lineages.filter((l) => l.wildMagicOff).map((l) => l.value));
        expect(off).toEqual(["bahamut", "virtue"]);
    });

    it("words each species as the page does: its name, and its plural for a note about all of them", () => {
        expect([SPECIES.elf.label, SPECIES.elf.plural]).toEqual(["elf", "elves"]);
        expect([SPECIES.dwarf.label, SPECIES.dwarf.plural]).toEqual(["dwarf", "dwarves"]);
        expect([SPECIES.orc.label, SPECIES.orc.plural]).toEqual(["orc", "orcs"]);
        expect([SPECIES.dragonborn.label, SPECIES.dragonborn.plural]).toEqual(["dragonborn", "dragonborn"]);
        expect([SPECIES.gnome.label, SPECIES.gnome.plural]).toEqual(["gnome", "gnomes"]);
        expect([SPECIES.goliath.label, SPECIES.goliath.plural]).toEqual(["goliath", "goliaths"]);
        expect([SPECIES["half-elf"].label, SPECIES["half-elf"].plural]).toEqual(["half-elf", "half-elves"]);
        expect([SPECIES["half-orc"].label, SPECIES["half-orc"].plural]).toEqual(["half-orc", "half-orcs"]);
        expect([SPECIES.halfling.label, SPECIES.halfling.plural]).toEqual(["halfling", "halflings"]);
        expect([SPECIES.tiefling.label, SPECIES.tiefling.plural]).toEqual(["tiefling", "tieflings"]);
    });

    it.each([
        ["elf", "high-elf", ["common"]],
        ["dwarf", "shield-dwarf", ["common"]],
        ["orc", "orc", ["common"]],
        ["half-elf", "half-elf", ["common"]],
        ["half-orc", "half-orc", ["common"]],
        ["human", "chondathan", ["common"]],
        ["dragonborn", "tymanther", ["common"]]
    ])("names the language of %s names as their data does, any other being common", (species, lineage, others) => {
        const forms = new Set(readLineageData(lineage).names.map((n) => n.form));
        expect(forms).toEqual(new Set([SPECIES[species].form, ...others]));
    });

    it("keeps each style of tiefling name in its own language: Infernal, or the everyday words of a virtue", () => {
        const formsOf = (lineage) => new Set(readLineageData(lineage).names.map((n) => n.form));
        expect(formsOf("infernal")).toEqual(new Set([SPECIES.tiefling.form]));
        expect(formsOf("virtue")).toEqual(new Set(["common"]));
    });

    it("gives a lineage its own script, or else its species' script, and its species", () => {
        expect(getLineage("drow").script.font).toBe("espruar");
        expect(getLineage("aglarondan").script.font).toBe("espruar");
        expect(getLineage("chondathan").script.font).toBe("thorass");
        expect(["surface-gnome", "svirfneblin", "goliath"].map((l) => getLineage(l).script.font)).toEqual(
            Array(3).fill("dethek")
        );
        expect(getLineage("half-elf").script.font).toBe("espruar");
        expect(getLineage("half-orc").script.font).toBe("dethek");
        expect(getLineage("halfling").script.font).toBe("thorass");
        expect(getLineage("infernal").script.font).toBe("infernal");
        expect(getLineage("virtue").script.font).toBe("thorass");
        expect(getLineage("moon-elf").species).toBe(SPECIES.elf);
        expect(getLineage("rock-gnome")).toBeUndefined();
    });

    it("translates the sources' lineage words into lineages the app offers", () => {
        const offered = new Set(SUBRACES);
        Object.values(SPECIES.elf.lineageWords).forEach((lineages) =>
            lineages.forEach((lineage) => expect(offered.has(lineage)).toBe(true))
        );
        const words = SPECIES.elf.lineageWords;
        // each lineage the app offers is printed under its own word
        expect([words.sun, words.moon, words.wood, words.drow]).toEqual([
            ["sun-elf"],
            ["moon-elf"],
            ["wood-elf"],
            ["drow"]
        ]);
        // wild elves inform the wood-elf choice; gray elves are moon elves (FRCS); high elves and eladrin are sun or moon
        expect(words.wild).toEqual(["wood-elf"]);
        expect(words.gray).toEqual(["moon-elf"]);
        expect(words.high).toEqual(["sun-elf", "moon-elf"]);
        expect(words.eladrin).toEqual(["sun-elf", "moon-elf"]);
        // "elf" alone, and elves the app does not offer, tie a name to no particular lineage
        for (const word of ["elf", "sea", "aquatic", "star", "avariel", "lythari", "fey_ri", "llewyrr"]) {
            expect(words[word], word).toEqual([]);
        }
    });

    it("translates the sources' dwarf words into lineages the app offers", () => {
        const words = SPECIES.dwarf.lineageWords;
        const offered = new Set(SUBRACES);
        Object.values(words).forEach((lineages) =>
            lineages.forEach((lineage) => expect(offered.has(lineage)).toBe(true))
        );
        // each lineage is printed under its own word; mountain dwarves are shield, hill dwarves gold, gray dwarves duergar
        expect([words.shield, words.gold, words.wild]).toEqual([["shield-dwarf"], ["gold-dwarf"], ["wild-dwarf"]]);
        expect(words.mountain).toEqual(["shield-dwarf"]);
        expect(words.hill).toEqual(["gold-dwarf"]);
        expect(words.gray).toEqual(["duergar"]);
        // "dwarf" alone, and dwarves the app does not offer, tie a name to no particular lineage
        for (const word of ["dwarf", "arctic", "urdunnir", "albino"]) {
            expect(words[word], word).toEqual([]);
        }
    });

    it("counts the names the sources print for orcs or orogs as names of the one orc lineage", () => {
        const data = readLineageData("orc");
        const records = [...data.names, ...data.words];
        expect(records.every((r) => r.generic && !r.lineages.length)).toBe(true);
    });
});

describe("SEX_BY_STYLE", () => {
    it("maps each name style to the sex it implies", () => {
        expect(SEX_BY_STYLE).toEqual({
            feminine: "female",
            masculine: "male",
            unisex: "unisex",
            female: "female",
            male: "male"
        });
    });

    it("has no entry for a style that leaves the sex to the generator", () => {
        expect(SEX_BY_STYLE.random).toBeUndefined();
    });
});

describe("getStylesFor", () => {
    it("offers unisex only where names imply no gender: elves, duergar, goliaths, dragonborn of Bahamut and virtue names", () => {
        const lineages = Object.values(SPECIES).flatMap((species) => species.lineages.map((l) => l.value));
        const withUnisex = lineages.filter((lineage) => getStylesFor(lineage).includes("unisex"));
        expect(withUnisex.sort()).toEqual([
            "bahamut",
            "drow",
            "duergar",
            "goliath",
            "high-elf",
            "moon-elf",
            "sun-elf",
            "virtue",
            "wood-elf"
        ]);
    });

    it("offers female and male for every lineage but virtue names, which only come as unisex", () => {
        const lineages = Object.values(SPECIES).flatMap((species) => species.lineages.map((l) => l.value));
        const withoutBoth = lineages.filter(
            (lineage) => getStylesFor(lineage).slice(-2).join() !== ["feminine", "masculine"].join()
        );
        expect(withoutBoth).toEqual(["virtue"]);
        expect(getStylesFor("virtue")).toEqual(["unisex"]);
    });

    it("adds the style of a name shown that its lineage no longer offers, first as in the picker", () => {
        expect(getStylesFor("orc", "unisex")).toEqual(["unisex", "feminine", "masculine"]);
        expect(getStylesFor("orc", "masculine")).toEqual(["feminine", "masculine"]);
    });
});

describe("getStyleForSex", () => {
    it("gives the page's style for a result's sex, unisex for anything else", () => {
        expect(getStyleForSex("female")).toBe("feminine");
        expect(getStyleForSex("male")).toBe("masculine");
        expect(getStyleForSex("unisex")).toBe("unisex");
        expect(getStyleForSex(undefined)).toBe("unisex");
    });
});

describe("formatNameKind", () => {
    it("says gender, species and lineage in the picker's words and order", () => {
        expect(formatNameKind({ sex: "female", subrace: "sun-elf" })).toBe("female elf · sun lineage");
        expect(formatNameKind({ sex: "male", subrace: "drow" })).toBe("male elf · drow lineage");
        expect(formatNameKind({ sex: "unisex", subrace: "high-elf" })).toBe("unisex elf · any lineage");
        expect(formatNameKind({ sex: "female", subrace: "gold-dwarf" })).toBe("female dwarf · gold lineage");
    });

    it("says whose names a note speaks of: a lineage's, or one gender's for a species with one lineage", () => {
        expect(formatPluralKind({ sex: "male", subrace: "wild-dwarf" })).toBe("wild dwarves");
        expect(formatPluralKind({ sex: "female", subrace: "orc" })).toBe("female orcs");
    });

    it("names no lineage for a species that has only one", () => {
        expect(formatNameKind({ sex: "male", subrace: "orc" })).toBe("male orc");
        expect(formatNameKind({ sex: "unisex", subrace: "orc" })).toBe("unisex orc");
    });

    it("takes the lineage and species words from the species description", () => {
        const lineage = SPECIES.elf.lineages.find((l) => l.value === "moon-elf");
        expect(formatNameKind({ sex: "male", subrace: "moon-elf" })).toBe(
            `male ${SPECIES.elf.label} · ${lineage.label} lineage`
        );
    });

    it("leaves out what is unknown, with no blank separator", () => {
        expect(formatNameKind({ sex: "female", subrace: "rock-gnome" })).toBe("female");
        expect(formatNameKind({ sex: "other", subrace: "wood-elf" })).toBe("elf · wood lineage");
        expect(formatNameKind({ subrace: "wood-elf" })).toBe("elf · wood lineage");
        expect(formatNameKind({ sex: "male" })).toBe("male");
    });

    it("gives an empty line when nothing is known", () => {
        expect(formatNameKind({})).toBe("");
        expect(formatNameKind({ sex: 3, subrace: "undefined" })).toBe("");
    });
});

describe("formatNameWithKind", () => {
    it("puts what the name is in parentheses after it", () => {
        expect(formatNameWithKind("Aelar", { sex: "male", subrace: "moon-elf" })).toBe(
            "Aelar (male elf · moon lineage)"
        );
    });

    it("gives the bare name when nothing about it is known", () => {
        expect(formatNameWithKind("Legacy", {})).toBe("Legacy");
    });
});

describe("lineages saved by released versions", () => {
    // saved names and history store the lineage id; a saved name with an unknown one is taken to come from a newer
    // version, so an id may be added but never removed or renamed (only retired, like high-elf)
    const RELEASED = [
        "high-elf",
        "sun-elf",
        "moon-elf",
        "wood-elf",
        "drow",
        "shield-dwarf",
        "gold-dwarf",
        "wild-dwarf",
        "duergar"
    ];

    it.each(RELEASED)("still knows %s", (id) => {
        expect(getLineage(id)?.value).toBe(id);
    });
});

describe("lore sections", () => {
    it("anchors each species' lore by its plural, and words the link to it as the section's title with the species' adjective", () => {
        expect(Object.keys(SPECIES).map(getLoreId)).toEqual([
            "lore-dragonborn",
            "lore-dwarves",
            "lore-elves",
            "lore-gnomes",
            "lore-goliaths",
            "lore-half-elves",
            "lore-half-orcs",
            "lore-halflings",
            "lore-humans",
            "lore-orcs",
            "lore-tieflings"
        ]);
        expect(Object.keys(SPECIES).map(formatLoreLinkText)).toEqual([
            "Dragonborn Etymology & Realmslore",
            "Dwarven Etymology & Realmslore",
            "Elven Etymology & Realmslore",
            "Gnomish Etymology & Realmslore",
            "Goliath Etymology & Realmslore",
            "Half-Elven Etymology & Realmslore",
            "Half-Orcish Etymology & Realmslore",
            "Halfling Etymology & Realmslore",
            "Human Etymology & Realmslore",
            "Orcish Etymology & Realmslore",
            "Tiefling Etymology & Realmslore"
        ]);
    });
});
