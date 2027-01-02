// Fill in what older versions left out, or kept differently, only here.
import {
    groupWords,
    isNickname,
    isStructurePart,
    joinSections,
    KIND,
    METHOD,
    PHRASE_WORD_ROLE,
    phraseWordKey,
    SECTION
} from "./core/nameParts.js?v=4.13.0";
import { getLineage, SEX } from "./core/species.js?v=4.13.0";

export const isText = (value) => typeof value === "string" && value !== "";

const isCount = (value) => value === undefined || (Number.isInteger(value) && value >= 0);
const isTextList = (items) => Array.isArray(items) && items.every(isText);
const isSourceList = (sources) => Array.isArray(sources) && sources.every((source) => isText(source?.title));
const isCitedIn = (sources) => isSourceList(sources) && sources.length > 0;
const hasEvidence = (word) => isTextList(word.names) && isSourceList(word.sources);
const hasNoEvidence = (word) => word.names === undefined && word.sources === undefined;

const PART_CHECKS = {
    // A total without its names can't be drawn: the page compares it with the names it lists.
    split: (part) =>
        (part.from === undefined ? part.fromTotal === undefined : isTextList(part.from)) &&
        isCount(part.fromTotal) &&
        isCount(part.sourcesTotal),
    published: (part) =>
        isCitedIn(part.sources) &&
        hasCitedMeanings(part.otherMeanings) &&
        hasTextPronunciation(part) &&
        hasCitedDescription(part),
    derived: (part) => isText(part.from) && isText(part.rule) && isText(part.basis) && isCitedIn(part.sources),
    table: (part) => isCitedIn(part.sources),
    composed: ({ words }) =>
        Array.isArray(words) &&
        words.length === 2 &&
        words.every((word) => isText(word?.text)) &&
        (words.every(hasEvidence) || words.every(hasNoEvidence))
};
const isOptionalText = (value) => value === undefined || isText(value);
const hasTextPronunciation = ({ pronunciation, pronunciationSource }) =>
    isOptionalText(pronunciation) && isOptionalText(pronunciationSource);
const hasCitedDescription = ({ description, descriptionSource }) =>
    description === undefined || (isText(description) && isText(descriptionSource));
// The sources panel draws each further meaning with its source, so both must be there.
const hasCitedMeanings = (meanings) =>
    meanings === undefined ||
    (Array.isArray(meanings) &&
        meanings.length > 0 &&
        meanings.every((other) => isText(other?.meaning) && isText(other.meaningSource)));
// A component must have a meaning. Any other part's may be missing, but must be text (the card glosses list words).
const hasTextMeaning = (part) =>
    typeof part.meaning === "string" ||
    (part.meaning === undefined && part.kind !== KIND.PREFIX && part.kind !== KIND.SUFFIX);

const isPlaced = (part) => Object.values(SECTION).includes(part.section) && Object.values(KIND).includes(part.kind);
const canRenderPart = (part) =>
    isPlaced(part) &&
    (part.sources === undefined || isSourceList(part.sources)) &&
    (PART_CHECKS[part.method] ?? hasTextMeaning)(part);

// 4.7.0 and earlier stored a unisex name's sex as "neutral".
export const readStoredSex = (sex) => (sex === "neutral" ? SEX.UNISEX : sex);

/** Null for a result this version can't draw and build on, however it's damaged. Older ones are filled in. */
export function validateResult(result) {
    try {
        const isUsable =
            isText(result?.name) &&
            Boolean(getLineage(result.subrace)) &&
            Array.isArray(result.parts) &&
            result.parts.length > 0 &&
            result.parts.every((part) => isText(part?.key) && isText(part.role) && typeof part.text === "string");
        if (!isUsable) return null;
        const placed = result.parts.every((part) => part.section && part.kind) ? result : fillStoredResult(result);
        const filled = withNicknameInPlace({
            ...placed,
            sex: readStoredSex(placed.sex),
            parts: withWordKeys(placed.parts.map(toWordRecords))
        });
        const isDrawable =
            (filled.published?.sources === undefined || isCitedIn(filled.published.sources)) &&
            hasTextPronunciation(filled.published ?? {}) &&
            filled.parts.every(canRenderPart) &&
            groupWords(filled.parts).every((word) => word.length > 0);
        return isDrawable ? filled : null;
    } catch {
        return null;
    }
}

// What 4.1.5 and earlier did not store: parts' section and kind, and `sources` in place of `source`, `books` or one
// `tables` line. Their only creator sources were Ed Greenwood's forum answers, which take today's credit line.
const FORUM_ANSWER = "Forum answer by Ed Greenwood (Realms creator)";
function fillStoredResult(result) {
    const sourceOf = ({ title, creator }) =>
        creator ? { title: FORUM_ANSWER, authority: "creator" } : { title, authority: "official" };
    const sourcesOf = ({ source, books, meaning, method }) => {
        if (source) return [sourceOf(source)];
        if (books) return books.map((title) => ({ title }));
        if (meaning && !method) return getStoredTableSources(result.tables);
    };
    const parts = result.parts.map(({ source, books, ...part }) => {
        const sources = sourcesOf({ source, books, ...part });
        return { ...part, ...(sources ? { sources } : {}), ...getStoredPlace(part) };
    });
    const published = result.published?.source ? { published: { sources: [sourceOf(result.published.source)] } } : {};
    return { ...result, ...published, parts };
}

// 4.2.0 kept a composed name's words, names and books as three lists; 4.1.5 kept only the words.
const hasWordList = (part) => part.method === METHOD.COMPOSED && isTextList(part.words);
function toWordRecords(part) {
    if (!hasWordList(part)) return part;
    const { wordNames, wordSources, ...rest } = part;
    const evidence = (n) => (wordNames === undefined ? {} : { names: wordNames[n], sources: wordSources?.[n] });
    return { ...rest, words: part.words.map((text, n) => ({ text, ...evidence(n) })) };
}

const STORED_FAMILY_KEYS = new Set(["family", "house"]);

// 4.1.5 and earlier read a part's section and kind from its key and role.
function getStoredPlace({ key, role }) {
    const section = key.startsWith("n") || STORED_FAMILY_KEYS.has(key) ? SECTION.FAMILY : SECTION.GIVEN;
    const slot = [KIND.PREFIX, KIND.SUFFIX].find((kind) => role.endsWith(kind));
    const kind = isStructurePart({ role }) || role === "joining letter" ? KIND.JOINT : slot || KIND.WHOLE;
    return { section, kind };
}

// 4.6.1 and earlier gave every phrase word a phraseJointKey, so give one that brings in a part that part's
// phraseWordKey. The word before a family name ("el") brings in no phrase.
const withWordKeys = (parts) =>
    parts.map((part, index) => {
        const next = parts[index + 2];
        const bringsIn = part.role === PHRASE_WORD_ROLE && next && next.kind !== KIND.JOINT && next.key !== "family";
        return bringsIn ? { ...part, key: phraseWordKey(next.key) } : part;
    });

const NICKNAME_ORDER = [SECTION.GIVEN, SECTION.PHRASE, SECTION.FAMILY];

// 4.12.3 and earlier wrote a nickname without quotation marks, and a halfling's after the family name.
function withNicknameInPlace(result) {
    const sections = NICKNAME_ORDER.map((section) =>
        result.parts.filter((part) => part.section === section && !isStructurePart(part))
    );
    return isNickname(sections[1]) ? { ...result, ...joinSections(sections) } : result;
}

// The books these tables are from are all for no particular world.
const neutralBook = (title) => ({ title, authority: "official", setting: "neutral" });
const STORED_TABLE_CREDITS = {
    'Races of the Wild (3.5e), first published in Dragon #251 (1998), "By Any Other Name"': [
        neutralBook("Races of the Wild (3.5e)"),
        neutralBook("Dragon #251")
    ],
    "By Any Other Name: The Drow (Dragon #267)": [neutralBook("Dragon #267")]
};
const getStoredTableSources = (storedTablesLine) => STORED_TABLE_CREDITS[storedTablesLine];

// A name and parts as every version stores them, under a lineage this version does not know: no lineage is ever
// removed (a retired one stays known, tests/core/species.test.js), so it comes from a newer version.
export const isFromNewerVersion = (result) =>
    isText(result?.name) &&
    Array.isArray(result.parts) &&
    result.parts.length > 0 &&
    isText(result.subrace) &&
    !getLineage(result.subrace);
