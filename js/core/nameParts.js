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
    DERIVED: "derived",
    TABLE: "table"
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
 *   prefix, "j" and its position ("tj1"), a word of a paired English surname "w0" or "w1" (dwarf "c0", "c1"), a whole
 *   name "family" or "house", a phrase's word phraseWordKey's
 * @property {string} role - "prefix", "family suffix", "house prefix", "joining letter", "family name"...
 * @property {string} section - a SECTION
 * @property {string} kind - a KIND: a table or split component fills a prefix or suffix slot, a published or
 *   Common-form name is whole, a joint is a joining letter, apostrophe or space
 * @property {string} text
 * @property {{ title: string, authority: string, setting?: "neutral" | "realms" | "cosmology" }[]} [sources] - in the order they are shown
 * @property {string} [meaning]
 * @property {string} [meaningSource] - the title of the source that published a whole name's meaning
 * @property {{ meaning: string, meaningSource: string }[]} [otherMeanings] - further meanings other sources give it
 * @property {string} [pronunciation] - as a source prints it; `pronunciationSource` is that source's title
 * @property {string} [description] - what a place is; `descriptionSource` is the title of the source that says so
 * @property {string} [method] - a METHOD: split from a published name, published whole, composed of Common words, or
 *   derived from a published name by a rule, or an entry of a printed table that gives no meanings; none on an entry
 *   of a table that does
 * @property {boolean} [needsWildMagic] - true on a published first name standard rolls don't offer for the result's sex
 * @property {{ text: string, names?: string[], sources?: Object[] }[]} [words] - a composed name's words and evidence
 * @property {string} [from] - a derived name's published name; `rule` says the change, `basis` the source of the rule
 */

export const slotKey = (keyPrefix, index) => `${keyPrefix}${index}`;
export const jointKey = (keyPrefix, index) => `${keyPrefix}j${index}`;
export const isJointKey = (key, keyPrefix) => key.startsWith(`${keyPrefix}j`);

/** Undefined when the key isn't a slot's. Slot 0 is falsy, so compare with undefined. */
export function getSlotNumber(key, keyPrefix) {
    if (!key.startsWith(keyPrefix)) return undefined;
    const digits = key.slice(keyPrefix.length);
    return /^\d+$/.test(digits) ? Number(digits) : undefined;
}

export const includesSlotKey = (keys, keyPrefix) =>
    [...keys].some((key) => getSlotNumber(key, keyPrefix) !== undefined);

const STRUCTURE = { "'": "apostrophe", " ": "space" };
const STRUCTURE_ROLES = new Set(Object.values(STRUCTURE));

/** Null for a component slot. */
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

export const slotPart = (component, key, slot, { section, rolePrefix, roles }) => ({
    ...component,
    key,
    role: roles?.[slot] ?? `${rolePrefix}${slot}`,
    section,
    kind: slot
});

export const PHRASE_WORD_ROLE = "phrase word";
const WORD_KEY_SUFFIX = "_word";

/** Built from the part's own key, so a lock on the word lasts from roll to roll. */
export const phraseWordKey = (key) => `${key}${WORD_KEY_SUFFIX}`;
/** For a phrase's joint with no lock: a comma, or a word before the family name. */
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

export const isLockableWord = (part) => part.key.endsWith(WORD_KEY_SUFFIX);

export const isPhraseLocked = (locked, key) => locked.has(key) || locked.has(phraseWordKey(key));

export const tablePart = (entry, text, key, slot, place) =>
    slotPart({ text, meaning: entry.meaning, sources: entry.sources }, key, slot, place);

export const publishedPart = (entry, key, role, section) => ({
    key,
    role,
    text: entry.text,
    method: METHOD.PUBLISHED,
    sources: entry.sources,
    section,
    kind: KIND.WHOLE
});

export const publishedDescription = ({ description, descriptionSource }) =>
    description ? { description, descriptionSource } : {};

export const publishedPronunciation = ({ pronunciation, pronunciationSource }) =>
    pronunciation ? { pronunciation, pronunciationSource } : {};

export const publishedNamePart = (entry, key, role, section) => ({
    ...publishedPart(entry, key, role, section),
    form: entry.form,
    ...(entry.needsWildMagic ? { needsWildMagic: true } : {}),
    ...publishedGloss(entry),
    ...publishedPronunciation(entry)
});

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

// Don't change a stored role, as saved names carry it. Change what people read here instead.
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

export const formatPartLabel = (part) => ROLE_LABELS[part.role] ?? part.role;

export const isComponentSlot = (slot) => slot === KIND.PREFIX || slot === KIND.SUFFIX;

export const getComponentKeys = (shape, keyPrefix) =>
    [...shape.keys()].filter((index) => isComponentSlot(shape[index])).map((index) => slotKey(keyPrefix, index));

export const isSlotComponent = (part) => isComponentSlot(part.kind);

/** No `method` means it came from a table or a word list with its meaning. */
export const hasListMeaning = (part) => !part.method && part.kind !== KIND.JOINT && Boolean(part.meaning);

export const hasKnownMeaning = (part) =>
    hasListMeaning(part) || Boolean(part.meaningSource || part.wordMeaning) || part.method === METHOD.COMPOSED;

export const isSamePart = (a, b) => a.text === b.text && a.method === b.method && a.meaning === b.meaning;

/** -1 when there is no surname. */
export const surnameStart = (parts) => parts.findIndex(isSurnamePart);

/**
 * The part indexes of each displayed word. Don't start the surname's word twice when a space just opened it: 4.1.5
 * saved a space before every family name. A word is empty when a space ends the name or follows another space; no
 * generator makes one.
 */
export function groupWords(parts) {
    const words = [];
    const start = surnameStart(parts);
    parts.forEach((part, index) => {
        const startsWord = !words.length || (index === start && words.at(-1).length > 0);
        if (part.role === "space" || startsWord) words.push([]);
        if (part.role !== "space") words.at(-1).push(index);
    });
    return words;
}

export const wordsOf = (parts) =>
    parts
        .map((p) => p.text)
        .join("")
        .split(" ");
// Published names keep lower case after an apostrophe (Berg'inyon), so only the first letter is capitalized
export const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
export const wholeSection = (part) => part && { text: part.text, parts: [part] };

/** Leave a whole part (always alone in its section) as published; capitalize only built words. */
export const formatSectionText = (parts) =>
    parts[0].kind === KIND.WHOLE ? parts[0].text : wordsOf(parts).map(capitalize).join(" ");

/** "the Wary" and "of the Discerning Eye" describe the bearer; any other nickname stands for the name. */
export const isEpithet = (text) => /^(the|of) /i.test(text);

export const isNickname = ([first]) =>
    first?.section === SECTION.PHRASE && first.role.startsWith("nickname") && !isEpithet(first.text);

const NICKNAME_QUOTES = ["“", "”"];
/** Puts what `isNickname` accepts between quotation marks. */
export const quoteNickname = (parts, items, toItem = (mark) => mark) => {
    if (!isNickname(parts)) return items;
    const [open, close] = NICKNAME_QUOTES.map(toItem);
    return [open, ...items, close];
};

/** The name that sections in name order make, with its parts. A section that was left out is empty. */
export function joinSections(sections) {
    const shown = sections.filter((own) => own.length);
    const parts = [];
    for (const own of shown) {
        if (parts.length) parts.push(structurePart(" ", parts.length));
        parts.push(...own);
    }
    const name = shown.map((own) => quoteNickname(own, [formatSectionText(own)]).join("")).join(" ");
    return { name, parts };
}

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

/** Keep the space inside a two-word first name, but none around it. */
export function givenPartsOf({ parts }) {
    const isGiven = (p) => p.section === SECTION.GIVEN && p.role !== "space";
    return parts.slice(parts.findIndex(isGiven), parts.findLastIndex(isGiven) + 1);
}

/** In lower case, for comparing two names. */
export const formatFirstName = (result) =>
    givenPartsOf(result)
        .map((part) => part.text)
        .join("")
        .toLowerCase();
