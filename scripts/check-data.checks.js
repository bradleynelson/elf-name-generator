// Node's test runner (`npm run test:release`), not Vitest: these checks read the data files directly.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { SPECIES } from "../js/core/species.js";
import { SCHEMA } from "../js/core/speciesData.js";
import { NAME_DATA_FILES, validateNameData } from "./check-data.js";

const repositoryRoot = fileURLToPath(new URL("../", import.meta.url));
const ELF = "data/elfNames.json";

const load = (file) => JSON.parse(readFileSync(path.join(repositoryRoot, file), "utf8"));
const real = load(ELF);
const firstSource = Object.keys(real.sources)[0];
const translated = real.names.findIndex((n) => n.meaningSource);
const tied = real.names.findIndex((n) => n.lineages);
const family = real.names.findIndex((n) => n.type === "family");
const drowTable = real.tables.findIndex((t) => t.lineages?.includes("drow") && t.type === "given");
const record = (entry) => ` (record "${entry.text}")`;

test("every data file in the repository passes", () => {
    for (const file of NAME_DATA_FILES) assert.deepEqual(validateNameData(file, load(file)), [], file);
});

// Each case breaks a fresh copy of the real data in one way and names the message the validator must give.
const mistakes = [
    ["another schema (the old two-file shape)", (d) => (d.schema = 1), `${ELF}: schema: expected ${SCHEMA}`],
    ["a missing table list", (d) => delete d.tables[0].suffixes, `${ELF}: tables[0].suffixes: is missing`],
    ["an empty list", (d) => (d.tables[0].prefixes = []), `${ELF}: tables[0].prefixes: expected a non-empty list`],
    ["no sources", (d) => (d.sources = {}), `${ELF}: sources: expected at least one entry`],
    [
        "an empty meaning",
        (d) => (d.tables[0].prefixes[2].meaning = " "),
        `${ELF}: tables[0].prefixes[2].meaning: expected non-empty text${record(real.tables[0].prefixes[2])}`
    ],
    [
        "a spelling that is neither text nor a list of texts",
        (d) => (d.tables[0].suffixes[0].text = [""]),
        `${ELF}: tables[0].suffixes[0].text[0]: expected non-empty text`
    ],
    [
        "a drow table entry with no female form",
        (d) => (d.tables[drowTable].prefixes[5].female = ""),
        `${ELF}: tables[${drowTable}].prefixes[5].female: expected non-empty text`
    ],
    [
        "a name with no source",
        (d) => delete d.names[4].sources,
        `${ELF}: names[4].sources: is missing${record(real.names[4])}`
    ],
    [
        "a name citing a source the file does not list",
        (d) => (d.names[4].sources = ["no-such-book"]),
        `${ELF}: names[4].sources: "no-such-book" is not an id in sources${record(real.names[4])}`
    ],
    [
        "a translation citing a source the file does not list",
        (d) => (d.names[translated].meaningSource = "no-such-book"),
        `${ELF}: names[${translated}].meaningSource: "no-such-book" is not an id in sources${record(real.names[translated])}`
    ],
    [
        "a further meaning citing a source the file does not list",
        (d) => (d.names[translated].otherMeanings = [{ meaning: "storm skin", meaningSource: "no-such-book" }]),
        `${ELF}: names[${translated}].otherMeanings[0].meaningSource: "no-such-book" is not an id in sources${record(real.names[translated])}`
    ],
    [
        "a further meaning without its source",
        (d) => (d.names[translated].otherMeanings = [{ meaning: "storm skin" }]),
        `${ELF}: names[${translated}].otherMeanings[0].meaningSource: is missing${record(real.names[translated])}`
    ],
    [
        "a table citing a source the file does not list",
        (d) => (d.tables[0].sources = ["no-such-book"]),
        `${ELF}: tables[0].sources: "no-such-book" is not an id in sources`
    ],
    [
        "a source with no title",
        (d) => (d.sources[firstSource].title = ""),
        `${ELF}: sources.${firstSource}.title: expected non-empty text`
    ],
    [
        "a source with an unknown authority",
        (d) => (d.sources[firstSource].authority = "rumour"),
        `${ELF}: sources.${firstSource}.authority: expected one of "official", "creator", "licensed"`
    ],
    [
        "a source with an unknown setting",
        (d) => (d.sources[firstSource].setting = "elsewhere"),
        `${ELF}: sources.${firstSource}.setting: expected one of "neutral", "realms", "cosmology"`
    ],
    [
        "a name with an unknown sex",
        (d) => (d.names[0].sex = "other"),
        `${ELF}: names[0].sex: expected one of "female", "male", "unisex"${record(real.names[0])}`
    ],
    [
        "a name of an unknown type",
        (d) => (d.names[0].type = "clan"),
        `${ELF}: names[0].type: expected one of "given", "family", "house"${record(real.names[0])}`
    ],
    [
        "a name with an unknown form",
        (d) => (d.names[family].form = "dwarvish"),
        `${ELF}: names[${family}].form: expected one of "elvish", "common"${record(real.names[family])}`
    ],
    ["a name with no form", (d) => delete d.names[0].form, `${ELF}: names[0].form: is missing${record(real.names[0])}`],
    [
        "a lineage word the species description does not know",
        (d) => (d.names[tied].lineages = ["sea-elf"]),
        `${ELF}: names[${tied}].lineages[0]: expected one of ${Object.keys(SPECIES.elf.lineageWords)
            .map((w) => `"${w}"`)
            .join(", ")}${record(real.names[tied])}`
    ],
    [
        "a word of unknown use",
        (d) => (d.words[0].use = "riddle"),
        `${ELF}: words[0].use: expected one of "common-first", "common-second", "nickname-first", "nickname-second", "glossary", "forbidden", "qualifier", "place", "epithet", "draconic", "particle"${record(real.words[0])}`
    ],
    [
        "a Draconic word without its meaning",
        (d) => (d.words[0] = { text: "achthend", use: "draconic", sources: [firstSource] }),
        `${ELF}: words[0].meaning: is missing (record "achthend")`
    ],
    [
        "a Draconic word spelled with a letter that is neither a known vowel nor a consonant",
        (d) => (d.words[0] = { text: "achthønd", use: "draconic", meaning: "food", sources: [firstSource] }),
        `${ELF}: words[0].text: "ø" is not a known vowel or consonant (record "achthønd")`
    ],
    [
        "a particle without its meaning",
        (d) => (d.words[0] = { text: "yn", use: "particle", sources: [firstSource] }),
        `${ELF}: words[0].meaning: is missing (record "yn")`
    ],
    [
        "a particle without its source",
        (d) => (d.words[0] = { text: "yn", use: "particle", meaning: "son of" }),
        `${ELF}: words[0].sources: is missing (record "yn")`
    ],
    [
        "a place without a description",
        (d) => (d.words[0] = { text: "Glen", use: "place", descriptionSource: firstSource, sources: [firstSource] }),
        `${ELF}: words[0].description: is missing (record "Glen")`
    ],
    [
        "a place's description without its source",
        (d) => (d.words[0] = { text: "Glen", use: "place", description: "Dwarf village", sources: [firstSource] }),
        `${ELF}: words[0].descriptionSource: is missing (record "Glen")`
    ],
    [
        "a place's description citing a source the file does not list",
        (d) =>
            (d.words[0] = {
                text: "Glen",
                use: "place",
                description: "Dwarf village",
                descriptionSource: "no-such-book",
                sources: [firstSource]
            }),
        `${ELF}: words[0].descriptionSource: "no-such-book" is not an id in sources (record "Glen")`
    ],
    [
        "a pronunciation without its source",
        (d) => (d.names[0].pronunciation = "AY-lar"),
        `${ELF}: names[0].pronunciationSource: is missing${record(real.names[0])}`
    ],
    [
        "a pronunciation citing a source the file does not list",
        (d) => Object.assign(d.names[0], { pronunciation: "AY-lar", pronunciationSource: "no-such-book" }),
        `${ELF}: names[0].pronunciationSource: "no-such-book" is not an id in sources${record(real.names[0])}`
    ],
    [
        "a word with an unknown sex",
        (d) => (d.words[0].sex = "boy"),
        `${ELF}: words[0].sex: expected one of "female", "male", "unisex"${record(real.words[0])}`
    ],
    [
        "a name with a letter that is neither a known vowel nor a consonant",
        (d) => (d.names[0].text = "Aeløn"),
        `${ELF}: names[0].text: "ø" is not a known vowel or consonant (record "Aeløn")`
    ],
    [
        "a table spelling with a letter that is neither a known vowel nor a consonant",
        (d) => (d.tables[0].prefixes[0].text = "Øl"),
        `${ELF}: tables[0].prefixes[0].text: "ø" is not a known vowel or consonant${record({ text: "Øl" })}`
    ],
    [
        "a Common word without the family names it comes from",
        (d) => delete d.words[0].names,
        `${ELF}: words[0].names: is missing${record(real.words[0])}`
    ],
    [
        "a Common word crediting a name that is not a Common-form family name",
        (d) => (d.words[0].names = ["Starym"]),
        `${ELF}: words[0].names: "Starym" is not a Common-form family name${record(real.words[0])}`
    ]
];

for (const [name, breakIt, expected] of mistakes) {
    test(`${ELF} with ${name} fails naming the record and field`, () => {
        const data = load(ELF);
        breakIt(data);
        assert.deepEqual(validateNameData(ELF, data), [expected]);
    });
}

// Each case hides a path on the building computer (drive, user or home folder, network share, the builder's citation
// form) in a text the shape check accepts.
const localPaths = [
    ["a drive path", (d) => (d.sources[firstSource].title = "C:\\Corpus\\Cormanthyr"), "C:\\"],
    ["a drive path with forward slashes", (d) => (d.names[0].note = "see d:/scans/book"), "d:/"],
    ["a user folder", (d) => (d.names[1].meaning = "notes in /Users/someone/notes"), "/Users/"],
    ["a home folder", (d) => (d.tables[0].prefixes[0].meaning = "/home/someone/tables"), "/home/"],
    ["a network share", (d) => (d.sources[firstSource].title = "\\\\fileserver\\books\\Dragon"), "\\\\fileserver\\"],
    ["a review image path", (d) => (d.names[2].note = "v3/review/img/page.png"), "v3/review"],
    ["the dataset folder", (d) => (d.tables[0].prefixes[0].meaning = "v3\\dataset\\attestations.jsonl"), "v3\\dataset"]
];

for (const [name, breakIt, found] of localPaths) {
    test(`${ELF} with ${name} in a text fails naming the field and what was found`, () => {
        const data = load(ELF);
        breakIt(data);
        const problems = validateNameData(ELF, data);
        assert.equal(problems.length, 1, problems.join("\n"));
        assert.match(problems[0], new RegExp(`^${ELF}: \\S+: contains a local path`));
        assert.ok(problems[0].includes(`"${found}`), problems[0]);
    });
}

// A source says only its name: never how the copy was acquired, in its title or the id made from it,
// and no field beyond its title and authority (the old data's `file` named the PDF).
const acquisitionLabels = [
    ["an OCR label", (d) => (d.sources[firstSource].title = "Out of the Abyss (OCR)"), "OCR"],
    ["a scan label", (d) => (d.sources[firstSource].title = "Campaign Set, combined scan"), "scan"],
    ["a rip label", (d) => (d.sources[firstSource].title = "Xanathar's Guide (DDB Rip)"), "Rip"],
    ["a PDF file name", (d) => (d.sources[firstSource].title = "Cormanthyr.pdf"), "pdf"],
    ["a print label", (d) => (d.sources[firstSource].title = "Cormanthyr (print)"), "print"],
    ["a sanitized label", (d) => (d.sources[firstSource].title = "Guard Duty (Sanitized)"), "Sanitized"],
    [
        "bookmarked and cropped labels",
        (d) => (d.sources[firstSource].title = "Book (Bookmarked, Cropped)"),
        "Bookmarked"
    ],
    ["a file version tag", (d) => (d.sources[firstSource].title = "Once in Waterdeep v1.2a"), "v1.2a"],
    ["a file name's underscores", (d) => (d.sources[firstSource].title = "Old_Bones_and_Older_Tomes"), "_"]
];

for (const [name, breakIt, found] of acquisitionLabels) {
    test(`${ELF} with ${name} in a source fails naming the source and the label`, () => {
        const data = load(ELF);
        breakIt(data);
        assert.deepEqual(validateNameData(ELF, data), [
            `${ELF}: sources.${firstSource}.title: says how the copy was acquired ("${found}"); a source says only its name`
        ]);
    });
}

test("a source id that says how the copy was acquired fails", () => {
    const data = load(ELF);
    data.sources["out-of-the-abyss-ocr"] = { title: "Out of the Abyss (5e)", authority: "official" };
    assert.deepEqual(validateNameData(ELF, data), [
        `${ELF}: sources.out-of-the-abyss-ocr: says how the copy was acquired ("ocr"); a source says only its name`
    ]);
});

test("a source with a field beyond its name and authority fails", () => {
    const data = load(ELF);
    data.sources[firstSource].file = "Cormanthyr";
    assert.deepEqual(validateNameData(ELF, data), [
        `${ELF}: sources.${firstSource}.file: a source carries only its title, authority and setting`
    ]);
});

test("titles with words that only contain a label pass", () => {
    const data = load(ELF);
    const [first, second, third] = Object.keys(data.sources);
    data.sources[first].title = "Scandal in Ripley's Printworks";
    data.sources[second].title = "Volume IV: The Sea Devils";
    data.sources[third].title = "Encyclopedia Magica, Volume 1 (2e)";
    assert.deepEqual(validateNameData(ELF, data), []);
});

test("a local path is named by its place in the data", () => {
    const data = load(ELF);
    data.names[3].note = "C:\\x";
    assert.equal(
        validateNameData(ELF, data)[0],
        `${ELF}: names[3].note: contains a local path ("C:\\") (record "${data.names[3].text}")`
    );
});

test("names and titles that only look like paths pass", () => {
    const data = load(ELF);
    const [first, second] = Object.keys(data.sources);
    data.sources[first].title = "Volo's Guide: Part 3/4 (3.5e)";
    data.sources[second].title = "Users' Guide to the Home Realms";
    data.names[0].note = "as in the v3.5 rules"; // a version tag is refused only in a source
    assert.deepEqual(validateNameData(ELF, data), []);
});

test("every problem in a file is reported, not only the first", () => {
    const data = load(ELF);
    data.tables[0].prefixes[0].meaning = "";
    delete data.names[0].sources;
    assert.equal(validateNameData(ELF, data).length, 2);
});

const dropTable = (data, type, lineage) =>
    (data.tables = data.tables.filter((t) => !(t.type === type && t.lineages?.includes(lineage))));

test("a file with no drow house table fails naming the missing table and the lineages it breaks", () => {
    const data = load(ELF);
    dropTable(data, "house", "drow");
    assert.deepEqual(validateNameData(ELF, data), [`${ELF}: tables: lineages drow need a "house" table; found none`]);
});

test("a file with no given-name table for the surface lineages fails", () => {
    const data = load(ELF);
    data.tables = data.tables.filter((t) => t.type !== "given" || t.lineages?.includes("drow"));
    assert.deepEqual(
        validateNameData(ELF, data),
        ["high-elf", "sun-elf", "moon-elf", "wood-elf"].map(
            (lineage) => `${ELF}: tables: lineages ${lineage} need a "given" table; found none`
        )
    );
});

test("a second drow house table fails, since only one would be read", () => {
    const data = load(ELF);
    data.tables.push(structuredClone(data.tables.find((t) => t.type === "house" && t.lineages?.includes("drow"))));
    assert.deepEqual(validateNameData(ELF, data), [`${ELF}: tables: lineages drow need a "house" table; found 2`]);
});

test("each dwarf lineage but the wild dwarves, who build from splits, needs its given-name table", () => {
    const DWARF = "data/dwarfNames.json";
    const lineagesFailingWithout = (isDropped) => {
        const data = load(DWARF);
        data.tables = data.tables.filter((t) => !isDropped(t));
        return validateNameData(DWARF, data).map(
            (p) => p.match(/lineages (.*) need a "given" table; found none$/)?.[1]
        );
    };
    assert.deepEqual(
        lineagesFailingWithout((t) => !t.lineages),
        ["shield-dwarf", "gold-dwarf"]
    );
    assert.deepEqual(
        lineagesFailingWithout((t) => t.lineages),
        ["duergar"]
    );
});

test("a dragonborn file without ux fails, since dragonborn of Bahamut join their words with it", () => {
    const file = "data/dragonbornNames.json";
    const data = load(file);
    data.words = data.words.filter((w) => w.text !== "ux");
    assert.deepEqual(validateNameData(file, data), [`${file}: words: lineages bahamut need the word "ux"; found none`]);
});

test("a word a rule set needs must be there as the particle its generator reads", () => {
    const file = "data/dwarfNames.json";
    const problem = [`${file}: words: lineages duergar need the word "Than"; found none`];
    const missing = load(file);
    missing.words = missing.words.filter((w) => w.text !== "Than");
    assert.deepEqual(validateNameData(file, missing), problem);
    const mistagged = load(file);
    mistagged.words.find((w) => w.text === "Than").use = "glossary";
    assert.deepEqual(validateNameData(file, mistagged), problem);
});

test("a word of a nickname names published nicknames", () => {
    const file = "data/halflingNames.json";
    const data = load(file);
    const index = data.words.findIndex((w) => w.use === "nickname-first");
    data.words[index].names = ["the Bold", "Nobody"];
    const record = ` (record "${data.words[index].text}")`;
    assert.deepEqual(validateNameData(file, data), [
        `${file}: words[${index}].names: "Nobody" is not a published nickname${record}`
    ]);
});

test("a syllable that follows a consonant starts with a vowel, and a nickname set has both its words", () => {
    const file = "data/goliathNames.json";
    const data = load(file);
    const [syllables, nicknames] = ["syllable", "nickname"].map((type) =>
        data.tables.findIndex((t) => t.type === type)
    );
    const { text } = data.tables[syllables].syllables[3];
    data.tables[syllables].syllables[3].afterConsonant = "kath";
    delete data.tables[nicknames].sets[1].second;
    const problems = validateNameData(file, data);
    assert.deepEqual(problems, [
        `${file}: tables[${syllables}].syllables[3].afterConsonant: expected to start with a vowel (record "${text}")`,
        `${file}: tables[${nicknames}].sets[1].second: is missing`
    ]);
});

test("a species may have no name tables and no words, as tieflings have neither", () => {
    const data = load("data/tieflingNames.json");
    assert.deepEqual([data.tables, data.words], [[], []]);
    assert.deepEqual(validateNameData("data/tieflingNames.json", data), []);
});

// Sourced: the 5e Player's Handbook tiefling lists (p38), whose virtue names it gives no gender
const PHB_TIEFLING = {
    male: "Akmenos Amnon Barakas Damakos Ekemon Iados Kairon Leucis Melech Mordai Morthos Pelaios Skamos Therai",
    female: "Akta Anakis Bryseis Criella Damaia Ea Kallista Lerissa Makaria Nemeia Orianna Phelaia Rieta",
    virtue: "Art Carrion Chant Creed Despair Excellence Fear Glory Hope Ideal Music Nowhere Open Poetry Quest Random Reverence Sorrow Temerity Torment Weary"
};

test("every tiefling name of the 5e Player's Handbook ships in its own style, citing the book", () => {
    const data = load("data/tieflingNames.json");
    const phb = Object.keys(data.sources).find((id) => data.sources[id].title === "Player's Handbook (5e)");
    const shipped = (text, lineage, sex) =>
        data.names.some(
            (n) => n.text === text && n.lineages.join() === lineage && n.sex === sex && n.sources.includes(phb)
        );
    const missing = Object.entries(PHB_TIEFLING).flatMap(([kind, list]) =>
        list
            .split(" ")
            .filter((text) => (kind === "virtue" ? !shipped(text, kind, undefined) : !shipped(text, "infernal", kind)))
    );
    assert.deepEqual(missing, []);
});

// Sourced: the 5e Player's Handbook dragonborn lists (pp33-34). A page the reading pipeline missed once left nine of
// these clans out unnoticed, so the shipped file is checked against the book.
const PHB_DRAGONBORN = {
    male: "Arjhan Balasar Bharash Donaar Ghesh Heskan Kriv Medrash Mehen Nadarr Pandjed Patrin Rhogar Shamash Shedinn Tarhun Torinn",
    female: "Akra Biri Daar Farideh Harann Havilar Jheri Kava Korinn Mishann Nala Perra Raiann Sora Surina Thava Uadjit",
    clan: "Clethtinthiallor Daardendrian Delmirev Drachedandion Fenkenkabradon Kepeshkmolik Kerrhylon Kimbatuul Linxakasendalor Myastan Nemmonis Norixius Ophinshtalajiir Prexijandilin Shestendeliath Turnuroth Verthisathurgiesh Yarjerit"
};

test("every dragonborn name and clan of the 5e Player's Handbook ships, with its sex, citing the book", () => {
    const data = load("data/dragonbornNames.json");
    const phb = Object.keys(data.sources).find((id) => data.sources[id].title === "Player's Handbook (5e)");
    const shipped = (text, type, sex) =>
        data.names.some((n) => n.text === text && n.type === type && n.sex === sex && n.sources.includes(phb));
    const missing = Object.entries(PHB_DRAGONBORN).flatMap(([kind, list]) =>
        list
            .split(" ")
            .filter((text) => (kind === "clan" ? !shipped(text, "family", undefined) : !shipped(text, "given", kind)))
    );
    assert.deepEqual(missing, []);
});
