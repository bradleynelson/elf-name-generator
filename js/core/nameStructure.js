import { selectWeighted } from "./random.js?v=4.7.0";

const FIRST_WORD_SLOTS = 2;
const EXTRA_SUFFIX_SLOT = 2; // the third slot of the long shape, and the space of the two-word shape
const SECOND_WORD_FIRST_SLOT = 3;

// Stable ids. A control's analytics value and button words come with it from getStructureControls.
export const NAME_STRUCTURE_CONTROL = Object.freeze({
    FIRST_NAME: "given",
    COMPOUND_NAME: "compound",
    SURNAME: "surname",
    OPTIONAL_PART: "optional",
    OPTIONAL_PART_BEFORE_FAMILY: "optional_before_family"
});

/**
 * A structure control's analytics value and what its + and - buttons say to screen readers.
 * @typedef {{ analytics: string, addLabel: string, removeLabel: string }} StructureWords
 */

/**
 * The words of the controls that change a name's shape (getChangedShape).
 * @type {Readonly<Record<string, StructureWords>>}
 */
export const STRUCTURE_CONTROLS = Object.freeze({
    [NAME_STRUCTURE_CONTROL.FIRST_NAME]: {
        analytics: "first_name_length",
        addLabel: "Add a suffix to the first name",
        removeLabel: "Remove the last suffix of the first name"
    },
    [NAME_STRUCTURE_CONTROL.COMPOUND_NAME]: {
        analytics: "compound_name",
        addLabel: "Add a compound name",
        removeLabel: "Remove the compound name"
    },
    [NAME_STRUCTURE_CONTROL.SURNAME]: {
        analytics: "surname_length",
        addLabel: "Add a suffix to the surname",
        removeLabel: "Remove the last suffix of the surname"
    }
});

export const sameShape = (shapeA, shapeB) => shapeA?.join() === shapeB.join();

// Stored with every part and sent as controlled analytics values, so keep them stable.
export const SECTION = Object.freeze({ GIVEN: "given", FAMILY: "family", PHRASE: "phrase" });
export const SECTION_ANALYTICS = Object.freeze({
    [SECTION.GIVEN]: "first_name",
    [SECTION.FAMILY]: "family_name",
    [SECTION.PHRASE]: "name_phrase"
});
export const KIND = Object.freeze({ PREFIX: "prefix", SUFFIX: "suffix", WHOLE: "whole", JOINT: "joint" });
export const METHOD = Object.freeze({
    PUBLISHED: "published",
    SPLIT: "split",
    COMPOSED: "composed",
    DERIVED: "derived"
});

/**
 * A name as every lineage's generator returns it and saved names and history store it.
 * @typedef {Object} NameResult
 * @property {string} name
 * @property {string} sex - a SEX (species.js)
 * @property {string} subrace - the lineage; stored records keep the old field name
 * @property {Part[]} parts - in name order
 * @property {string[]} [shape] - the first name's shape, so locks keep their places; `familyShape` a built surname's
 * @property {{ sources: Object[], pronunciation?: string, pronunciationSource?: string }} [published] - when the first
 *   name is itself a published name
 */

/**
 * @typedef {Object} Part
 * @property {string} key - stored with saved names, history and locks, so its format is fixed: a slot is its section's
 *   key prefix and position ("t0", "n1", drow "f2"), an apostrophe or space "s" and its position, a joining letter the
 *   prefix, "j" and its position ("tj1"), a whole name "family" or "house", a phrase's word phraseWordKey's
 * @property {string} role - "prefix", "family suffix", "house prefix", "joining letter", "family name"...
 * @property {string} section - a SECTION
 * @property {string} kind - a KIND: a table or split component fills a prefix or suffix slot, a published or
 *   Common-form name is whole, a joint is a joining letter, apostrophe or space
 * @property {string} text
 * @property {{ title: string, authority: string }[]} [sources] - in the order they are shown
 * @property {string} [meaning]
 * @property {string} [meaningSource] - the title of the source that published a whole name's meaning
 * @property {{ meaning: string, meaningSource: string }[]} [otherMeanings] - further meanings other sources give it
 * @property {string} [pronunciation] - as a source prints it; `pronunciationSource` is that source's title
 * @property {string} [method] - a METHOD: split from a published name, published whole, composed of Common words, or
 *   derived from a published name by a rule
 * @property {{ text: string, names?: string[], sources?: Object[] }[]} [words] - a composed name's words and evidence
 * @property {string} [from] - a derived name's published name; `rule` says the change, `basis` the source of the rule
 */

export const slotKey = (keyPrefix, index) => `${keyPrefix}${index}`;
export const jointKey = (keyPrefix, index) => `${keyPrefix}j${index}`;
const isJointKey = (key, keyPrefix) => key.startsWith(`${keyPrefix}j`);

/** The position in the shape of a slot's key ("t2" with prefix "t" is 2), or undefined if the key is not a slot. */
export function getSlotNumber(key, keyPrefix) {
    const digits = key.match(new RegExp(`^${keyPrefix}(\\d+)$`))?.[1];
    return digits === undefined ? undefined : Number(digits);
}

export const includesSlotKey = (keys, keyPrefix) =>
    [...keys].some((key) => getSlotNumber(key, keyPrefix) !== undefined);

const STRUCTURE = { "'": "apostrophe", " ": "space" };
const STRUCTURE_ROLES = new Set(Object.values(STRUCTURE));

/** The part for an apostrophe or space in a shape, keyed by position; null for a component slot. */
export const structurePart = (mark, index) =>
    mark in STRUCTURE
        ? { key: `s${index}`, role: STRUCTURE[mark], text: mark, section: SECTION.GIVEN, kind: KIND.JOINT }
        : null;
export const isStructurePart = (part) => STRUCTURE_ROLES.has(part.role);

export const joiningLetter = (keyPrefix, index, text, section) => ({
    key: jointKey(keyPrefix, index),
    role: "joining letter",
    text,
    section,
    kind: KIND.JOINT
});

/**
 * Where a slot sits: its section, and the words its role puts before the slot's kind ("family " makes "family prefix").
 * `roles` names the parts itself, by kind, where a slot holds something else than a prefix or suffix.
 * @typedef {{ section: string, rolePrefix: string, roles?: Object<string, string> }} SlotPlace
 */
export const GIVEN_SLOT = Object.freeze({ section: SECTION.GIVEN, rolePrefix: "" });

/** A component in a prefix or suffix slot, keeping its own fields (a split component's `method` and `from`). */
export const slotPart = (component, key, slot, { section, rolePrefix, roles }) => ({
    ...component,
    key,
    role: roles?.[slot] ?? `${rolePrefix}${slot}`,
    section,
    kind: slot
});

const PHRASE_WORD_ROLE = "phrase word";
const WORD_KEY_SUFFIX = "_word";

/** The key of the word that brings in the part `key` ("son of" before a parent's name): it lasts from roll to roll. */
export const phraseWordKey = (key) => `${key}${WORD_KEY_SUFFIX}`;
/** The key of a joint of a phrase that has no lock: a comma, or a word before the family name. */
export const phraseJointKey = (index) => `p${index}`;

/**
 * A word or comma that ties a phrase to the name ("son of", "yn"), as a joint: it has no picker, and a lock only when
 * its key is a phraseWordKey. A particle of the names' own language carries its `meaning` and `sources`.
 */
export const phraseWord = (text, key, gloss = {}) => ({
    key,
    role: PHRASE_WORD_ROLE,
    text,
    ...gloss,
    section: SECTION.PHRASE,
    kind: KIND.JOINT
});

export const isLockableWord = (part) => part.role === PHRASE_WORD_ROLE && part.key.endsWith(WORD_KEY_SUFFIX);

/** Whether a phrase must stay in the name: its part, or the word that brings it in, is among the locked keys. */
export const isPhraseLocked = (locked, key) => locked.has(key) || locked.has(phraseWordKey(key));

/** One spelling of a table entry in a slot, with the entry's meaning and sources. */
export const tablePart = (entry, text, key, slot, place) =>
    slotPart({ text, meaning: entry.meaning, sources: entry.sources }, key, slot, place);

/** A published name as one whole part; a species adds what else it shows (form, meaning). */
export const publishedPart = (entry, key, role, section) => ({
    key,
    role,
    text: entry.text,
    method: METHOD.PUBLISHED,
    sources: entry.sources,
    section,
    kind: KIND.WHOLE
});

/** How a source prints a published name's pronunciation, with the source's title. */
export const publishedPronunciation = ({ pronunciation, pronunciationSource }) =>
    pronunciation ? { pronunciation, pronunciationSource } : {};

/** A published name as a whole part, with its form and what sources say about it and how it sounds. */
export const publishedNamePart = (entry, key, role, section) => ({
    ...publishedPart(entry, key, role, section),
    form: entry.form,
    ...publishedGloss(entry),
    ...publishedPronunciation(entry)
});

/** What sources say about a published name: its meanings, each with its source's title, and a note about it. */
const publishedGloss = (entry) => ({
    ...(entry.meaning
        ? {
              meaning: entry.meaning,
              meaningSource: entry.meaningSource,
              ...(entry.otherMeanings ? { otherMeanings: entry.otherMeanings } : {})
          }
        : {}),
    ...(entry.note ? { note: entry.note } : {})
});

export const isSurnamePart = (part) => part.section === SECTION.FAMILY;

// roles keep the short words they were stored with (saved names carry them); a label says the whole name
const ROLE_LABELS = {
    "family prefix": "family name prefix",
    "family suffix": "family name suffix",
    house: "house name",
    "house prefix": "house name prefix",
    "house suffix": "house name suffix",
    "parent's name": "parent’s name",
    "ancestor's name": "ancestor’s name",
    "phrase word": "particle"
};

/** What a part is called on the page ("family name prefix"). */
export const formatPartLabel = (part) => ROLE_LABELS[part.role] ?? part.role;

export const isSlotComponent = (part) => part.kind === KIND.PREFIX || part.kind === KIND.SUFFIX;

/** A table component or a word from a word list: a part that comes with its meaning, not cut from a name or published. */
export const hasListMeaning = (part) => !part.method && part.kind !== KIND.JOINT && Boolean(part.meaning);

/** A table component or list word, a published translation, a built house's phrase or a Common-form compound. */
export const hasKnownMeaning = (part) =>
    hasListMeaning(part) || Boolean(part.meaningSource || part.wordMeaning) || part.method === METHOD.COMPOSED;

export const isSamePart = (a, b) => a.text === b.text && a.method === b.method && a.meaning === b.meaning;

// Chosen: a name section either published whole or constructed from components offers both kinds as picker tabs
export const PART_KIND = Object.freeze({ PUBLISHED: "published", CONSTRUCTED: "constructed" });
const KIND_TABS = [
    { kind: PART_KIND.PUBLISHED, label: "Published" },
    { kind: PART_KIND.CONSTRUCTED, label: "Constructed" }
];

/**
 * A section's Published and Constructed tabs, in that order (generators.js PartTab).
 * @param {string} current - the part's own kind (PART_KIND)
 * @param {Part[]} own - the part's own options
 * @param {function(): Part[]} other - the other kind's choices; none when switching would drop a locked part
 */
export const getKindTabs = (current, own, other) =>
    KIND_TABS.map((tab) =>
        tab.kind === current ? { ...tab, options: own, isCurrent: true } : { ...tab, options: other() }
    );

export function generateWithPart(result, key, choice, rebuild) {
    const part = result.parts.find((p) => p.key === key);
    if (!part) return null;
    return isSamePart(part, choice) ? result : rebuild(part);
}

const STORED_FAMILY_KEYS = new Set(["family", "house"]);

/** The section and kind of a part saved by 4.1.5 or earlier, read from its key and role as that version did. */
export function getStoredPlace({ key, role }) {
    const section = key.startsWith("n") || STORED_FAMILY_KEYS.has(key) ? SECTION.FAMILY : SECTION.GIVEN;
    const slot = [KIND.PREFIX, KIND.SUFFIX].find((kind) => role.endsWith(kind));
    const kind = isStructurePart({ role }) || role === "joining letter" ? KIND.JOINT : slot || KIND.WHOLE;
    return { section, kind };
}

/**
 * The parts of a name saved by 4.6.1 or earlier, which gave every phrase word a phraseJointKey: one just before a part
 * it brings in takes that part's phraseWordKey. The word before a family name ("el") brings in no phrase.
 */
export const withWordKeys = (parts) =>
    parts.map((part, index) => {
        const next = parts[index + 2];
        const bringsIn = part.role === PHRASE_WORD_ROLE && next && next.kind !== KIND.JOINT && next.key !== "family";
        return bringsIn ? { ...part, key: phraseWordKey(next.key) } : part;
    });

const official = (title) => ({ title, authority: "official" });
const STORED_TABLE_CREDITS = {
    'Races of the Wild (3.5e), first published in Dragon #251 (1998), "By Any Other Name"': [
        official("Races of the Wild (3.5e)"),
        official("Dragon #251")
    ],
    "By Any Other Name: The Drow (Dragon #267)": [official("Dragon #267")]
};
export const getStoredTableSources = (storedTablesLine) => STORED_TABLE_CREDITS[storedTablesLine];

/** The index of the surname's first part (a joining letter inside the surname comes later), or -1 if there is none. */
export const surnameStart = (parts) => parts.findIndex(isSurnamePart);

/**
 * The part indexes of each displayed word: a space ends a word, and the surname starts one at its first component (a
 * joining letter inside it does not), unless a space just opened it (4.1.5 saved one before every family name). A
 * word is empty when a space ends the name or follows another space; no generator makes one.
 */
export function groupWords(parts) {
    const words = [];
    const start = surnameStart(parts);
    parts.forEach((part, index) => {
        if (part.role === "space") return words.push([]);
        if (!words.length || (index === start && words.at(-1).length > 0)) words.push([]);
        words.at(-1).push(index);
    });
    return words;
}

/** The text of joined parts, as words split at each space (still in lower case). */
export const wordsOf = (parts) =>
    parts
        .map((p) => p.text)
        .join("")
        .split(" ");
// Published names keep lower case after an apostrophe (Berg'inyon), so only the first letter is capitalized
export const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
/** A section ({ text, parts }) made of one whole part: a published or Common-form family name, or a published house. */
export const wholeSection = (part) => part && { text: part.text, parts: [part] };

/** A section's text: a whole part (always alone in its section) as published, else its words capitalized. */
export const formatSectionText = (parts) =>
    parts[0].kind === KIND.WHOLE ? parts[0].text : wordsOf(parts).map(capitalize).join(" ");

/** A first name and surname result as its two sections, split where the surname starts, each with its shape. */
export function sectionsOf(result) {
    const start = surnameStart(result.parts);
    // 4.1.5 and earlier saved a space part before the surname; the space between the sections is not a part
    const givenEnd = result.parts[start - 1]?.role === "space" ? start - 1 : start;
    const section = (parts, shape) => ({ text: formatSectionText(parts), parts, shape });
    return {
        given: section(result.parts.slice(0, givenEnd), result.shape),
        family: section(result.parts.slice(start), result.familyShape)
    };
}

/** The first name's parts in a result, with the space inside a two-word first name but none around it. */
export function givenPartsOf({ parts }) {
    const isGiven = (p) => p.section === SECTION.GIVEN && p.role !== "space";
    return parts.slice(parts.findIndex(isGiven), parts.findLastIndex(isGiven) + 1);
}

/** A result's first name as it is written in the name, in lower case, to compare two names by. */
export const formatFirstName = (result) =>
    givenPartsOf(result)
        .map((part) => part.text)
        .join("")
        .toLowerCase();

/**
 * The shape for a roll, drawn by weight among the shapes in which every locked slot keeps its kind. Chosen: the
 * remaining shapes keep their relative weights.
 * @param {{ shape: string[], weight: number }[]} shapes
 * @param {Object} locks - locked parts by key; those whose key is `keyPrefix` and a number are slots
 */
export function selectRollShape(shapes, locks, keyPrefix, random) {
    const lockedSlots = Object.entries(locks).filter(([key]) => getSlotNumber(key, keyPrefix) !== undefined);
    const fits = shapes.filter(({ shape }) =>
        lockedSlots.every(([key, part]) => part.kind === shape[getSlotNumber(key, keyPrefix)])
    );
    if (!fits.length) throw new Error("No name shape keeps the locked parts where they are. Try unlocking a part.");
    return selectWeighted(fits, (candidate) => candidate.weight, random).shape;
}

/**
 * The shape a control ("given" or "surname" for short or long, "compound" for the second given name) moves to, or null
 * if unavailable. Chosen: every target is one of the lineage's published shapes, a slot keeps its position, growth only
 * appends, and a change that would delete a locked slot is unavailable.
 * @param {Set<string>} locked - keys of the parts the visitor locked
 * @param {{ short: string[], long: string[], compound: string[] }} nameShapes - the species' short, long and two-word shapes
 */
export function getChangedShape(control, shape, locked, keyPrefix, { short, long, compound }) {
    const isLocked = (slot) => locked.has(`${keyPrefix}${slot}`);
    const is = (target) => sameShape(shape, target);
    if (control === NAME_STRUCTURE_CONTROL.COMPOUND_NAME) {
        const isSecondWordLocked = compound.some((_, slot) => slot >= SECOND_WORD_FIRST_SLOT && isLocked(slot));
        if (is(compound)) return isSecondWordLocked ? null : short;
        return is(short) || (is(long) && !isLocked(EXTRA_SUFFIX_SLOT)) ? compound : null;
    }
    if (is(short)) return long;
    return is(long) && !isLocked(EXTRA_SUFFIX_SLOT) ? short : null;
}

/** The parts every change keeps, by key: the first word's prefix and suffix, and any joining letters between them. */
export const getKeptParts = (parts, keyPrefix) =>
    Object.fromEntries(
        parts
            .filter((part) => {
                // a key that is not a slot has no number, and `undefined < FIRST_WORD_SLOTS` is false
                return isJointKey(part.key, keyPrefix) || getSlotNumber(part.key, keyPrefix) < FIRST_WORD_SLOTS;
            })
            .map((part) => [part.key, part])
    );

/** Whether the visitor locked every part of a name, so a roll has nothing to change; a joint alone changes nothing. */
const isEveryOneLocked = (parts, keys) => parts.every((p) => p.kind === KIND.JOINT || keys.has(p.key));
export const isEveryPartLocked = (result, keys) => Boolean(result) && isEveryOneLocked(result.parts, keys);
export const isFirstNameLocked = (result, keys) => Boolean(result) && isEveryOneLocked(givenPartsOf(result), keys);

/**
 * The locks for generating from a result: the locked parts by key, plus the shapes and sex they came in.
 * @param {Set<string>} keys - keys of the locked parts
 */
export function getLocks(result, keys) {
    if (!result || !keys.size) return {};
    const locks = Object.fromEntries(result.parts.filter((p) => keys.has(p.key)).map((p) => [p.key, p]));
    return {
        ...locks,
        ...(result.shape ? { shape: result.shape, sex: result.sex } : {}),
        ...(result.familyShape ? { familyShape: result.familyShape } : {})
    };
}

/**
 * The controls to offer on a result, as { control, on, ...words }: those whose change builds with every part kept, found by trying
 * `generator.generateStructureChange`. `controls` maps each control to `{ isOn(result), words }` (StructureWords).
 * @param {Set<string>} locked - keys of the parts the visitor locked
 */
export const getAvailableControls = (controls, result, generator, locked, options) =>
    Object.entries(controls)
        .filter(([control]) => generator.generateStructureChange(result, control, { ...options, locked }))
        .map(([control, { isOn, words }]) => ({ control, on: isOn(result), ...words }));

/**
 * Every generator's getStructureControls (NameGenerator), written once: its own `structureControls` that
 * getAvailableControls finds. A generator takes it as a method, so `this` is the generator.
 */
export function getOfferedStructureControls(result, locked = new Set(), options = {}) {
    return getAvailableControls(this.structureControls, result, this, locked, options);
}
