import { createCompleter, generateBuiltName, keepsLengthUnderLocks } from "./builtNames.js?v=4.13.0";
import { EVERY_CLUSTER, generateComponentChange } from "./joiningLetters.js?v=4.13.0";
import { filterEntriesFor, formsFor, hasSameForms, mainSpelling } from "./nameTables.js?v=4.13.0";
import { selectRollShape } from "./nameEditing.js?v=4.13.0";
import {
    formatSectionText,
    getSlotNumber,
    includesSlotKey,
    isSlotComponent,
    isStructurePart,
    KIND,
    METHOD,
    slotPart,
    tablePart,
    wordsOf
} from "./nameParts.js?v=4.13.0";
import { generateWithRetries, selectRandom } from "./random.js?v=4.13.0";
import { SEX } from "./species.js?v=4.13.0";
import { hasRoomFor, hasTripleLetter, isLongWord, keepsEveryLength, validateSpelling } from "./spelling.js?v=4.13.0";
import { VOWELS } from "./splitComponents.js?v=4.13.0";

const TABLE_OF = { [KIND.PREFIX]: "prefixes", [KIND.SUFFIX]: "suffixes" };
// Chosen: more than three vowels in a row at a join reads as a typo.
const VOWEL_PILE = new RegExp(`[${VOWELS}]{4}`);
// Inferred: only two published surface-elf first names have "yy" (Goronyyv, Gyynyth), so a join such as -cy + yth
// that would make one is rebuilt.
const DOUBLED_Y = /yy/i;
const LETTER_JOIN = {
    clustersOf: (split) => split.clusters,
    isAwkward: (text) => VOWEL_PILE.test(text) || DOUBLED_Y.test(text)
};
const PLAIN_JOIN = { clustersOf: () => EVERY_CLUSTER };

/** Compare forbidden and glossary words in this form. */
export const plainWord = (text) => text.toLowerCase().replace(/'/g, "");
const hasTwoApostrophes = (word) => word.split("'").length > 2;

/**
 * One section of an elf name (the first name or the surname) as built from the first-name table. Give each section its
 * own, so neither reaches into the other.
 */
export class TableSection {
    /**
     * @param {{ tables: Object, splits: Object, forbidden: string[], glossary: Set<string> }} data - as the generator
     *   reads it
     * @param {import("./elfLineages.js?v=4.13.0").ElfLineageRules} rules
     * @param {{ section: string, keyPrefix: string, rolePrefix: string, shapeKey: string, splitsBySex: boolean }} section
     * @param {{ shapes?: Object[], refusedNames?: Set<string> }} [options] - `shapes`: those a roll draws from;
     *   `refusedNames`: finished names it must not make, in lower case
     */
    constructor({ tables, splits, forbidden, glossary }, rules, section, options = {}) {
        const { shapes = rules.shapes, refusedNames = new Set() } = options;
        this.tables = tables;
        this.split = splits[section.section];
        this.forbidden = forbidden;
        this.glossary = glossary;
        this.rules = rules;
        this.section = section;
        this.shapes = shapes;
        this.refusedNames = refusedNames;
        this.join = rules.joins ? LETTER_JOIN : PLAIN_JOIN;
        this.joinRules = {
            ...rules.joins,
            clusters: this.join.clustersOf(this.split),
            keyPrefix: section.keyPrefix,
            section: section.section
        };
    }

    hasSlotIn(keys) {
        return includesSlotKey(keys, this.section.keyPrefix);
    }

    /** List every published spelling as an option, so the one shown is always there. */
    getOptions(part, sex, { expanded = false } = {}) {
        const place = { key: part.key, slot: part.kind, sex };
        const isOpening = getSlotNumber(part.key, this.section.keyPrefix) === 0;
        return this.getCandidates(place, part.method === METHOD.SPLIT || (isOpening && expanded));
    }

    /** @param {{ key: string, slot: string, sex: string }} place - where the component goes */
    _tableOptions(place) {
        const { entries, slotRules } = this._tableOf(place.slot);
        if (!slotRules.sexed) return entries.map((entry) => this._tablePart(place, entry));
        return filterEntriesFor(entries, place.sex).flatMap((entry) =>
            this._spellingsFor(entry, place.sex, slotRules).map((text) => this._tablePart(place, entry, text))
        );
    }

    // List every spelling a roll can give: a female name's may take the male form (`femaleUsesMaleForm`).
    _spellingsFor(entry, sex, { drawsSpelling }) {
        const takesMale = sex === SEX.FEMALE && this.rules.femaleUsesMaleForm !== undefined;
        const lists = takesMale ? [entry.female, entry.male] : [formsFor(entry, sex)];
        return [...new Set(lists.flatMap((list) => (drawsSpelling ? list : list.slice(0, 1))))];
    }

    _drawComponent(place, random) {
        const { entries, slotRules } = this._tableOf(place.slot);
        if (!slotRules.sexed) return this._tablePart(place, selectRandom(entries, random));
        const takesMale = place.sex === SEX.FEMALE && this._takesMaleForm(random);
        const entry = selectRandom(filterEntriesFor(entries, place.sex), random);
        const forms = takesMale ? entry.male : formsFor(entry, place.sex);
        const text = slotRules.drawsSpelling ? selectRandom(forms, random) : forms[0];
        return this._tablePart(place, entry, text);
    }

    _tableOf(slot) {
        return { entries: this.tables[TABLE_OF[slot]], slotRules: this.rules.slots[slot] };
    }

    _tablePart({ key, slot, sex }, entry, text = mainSpelling(entry)) {
        const part = tablePart(entry, text, key, slot, this.section);
        return this.rules.slots[slot].splitsPairedMeaning ? { ...part, meaning: genderedMeaning(entry, sex) } : part;
    }

    _takesMaleForm(random) {
        const share = this.rules.femaleUsesMaleForm;
        return share !== undefined && random() < share;
    }

    _keepsLengthOnRoll({ shape, locks, sex }, random) {
        const { spelling } = this.rules;
        const rules = { ...spelling, longKeep: spelling.longKeep[sex] };
        return keepsLengthUnderLocks({ shape, locks, keyPrefix: this.section.keyPrefix }, rules, random);
    }

    _splitComponents(slot, sex) {
        return this.split.componentsFor(slot, this.section.splitsBySex ? sex : null);
    }

    _splitOptions({ key, slot, sex }) {
        return this._splitComponents(slot, sex).map((component) => slotPart(component, key, slot, this.section));
    }

    /**
     * The section built around the locked parts, or null when the draw cannot join or spell.
     * @param {{ shape?: string[], keepsLength?: function(string): boolean, expanded?: boolean, reshape?: boolean }} options -
     *   `shape`: the shape to build, else the locked parts' own (unless `reshape`) or a drawn one
     */
    build(sex, locks, random, { shape: wanted, keepsLength: wantedLength, expanded, reshape } = {}) {
        const { section } = this;
        const shape = wanted ?? this._shapeFor(locks, reshape, random);
        const keepsLength = wantedLength ?? this._keepsLengthOnRoll({ shape, locks, sex }, random);
        const mixes = this._mixesSplits(expanded);
        const built = generateBuiltName(
            {
                shape,
                locks,
                section,
                splitsFor: (slot) => (mixes ? this._splitComponents(slot, sex) : []),
                hasTable: () => true,
                drawTable: (place) => this._drawComponent({ ...place, sex }, random),
                joinRules: this.joinRules,
                spell: (parts) => this._spell(parts, keepsLength)
            },
            random
        );
        return built && { ...built, shape };
    }

    _shapeFor(locks, reshape, random) {
        const keepsShape = this.hasSlotIn(Object.keys(locks)) && !reshape;
        return keepsShape
            ? locks[this.section.shapeKey]
            : selectRollShape(this.shapes, locks, this.section.keyPrefix, random);
    }

    _mixesSplits(expanded) {
        return expanded && this.split.isAvailable;
    }

    completerFor(sex, expanded) {
        const { section, joinRules } = this;
        const candidatesFor = (place) => this.getCandidates({ ...place, sex }, expanded);
        const spell = (parts) => this._spell(parts, keepsEveryLength);
        return createCompleter({ section, candidatesFor, joinRules, spell, canStart: this._canStart });
    }

    // Stop at a word already awkward or too long, or a picker tries every suffix after it.
    _canStart = (components, textsLeft) => {
        // Only what follows an apostrophe is judged, so what comes before one may be any length.
        if (textsLeft.some((text) => text?.includes("'"))) return true;
        if (this.join.isAwkward?.(components.map((part) => part.text).join(""))) return false;
        const { spelling } = this.rules;
        const limits = { ...spelling, minLetters: 0, minSyllables: 0 };
        const words = this._judgedWords(wordsOf(components));
        const leftInWord = textsLeft.slice(0, [...textsLeft, " "].indexOf(" "));
        return hasRoomFor(words.at(-1), leftInWord, spelling) && words.every((word) => validateSpelling(word, limits));
    };

    /** Every component that works at `key` with the ones before it, in a name of this shape or a shorter one. */
    getOpenChoices({ parts, shape }, key, sex, { expanded, locked }) {
        const complete = this.completerFor(sex, expanded);
        const { kind } = parts.find((part) => part.key === key);
        const place = this._placeFor({ parts, shape }, key, locked);
        return this.getCandidates({ key, slot: kind, sex }, expanded).filter(
            (choice) => complete({ shape: place.shape, locks: { ...place.kept, [key]: choice } }) !== null
        );
    }

    /** The section with another component, and what follows it drawn to fit. */
    generateFrom(choice, { parts, shape }, sex, { expanded, random, locked }) {
        const mixes = expanded || choice.method === METHOD.SPLIT;
        const place = this._placeFor({ parts, shape }, choice.key, locked);
        const locks = { ...place.kept, [choice.key]: choice };
        // Draw first: the search always finds the same one.
        const drawn = this.drawInShape(sex, locks, shape, { expanded: mixes, random });
        if (drawn) return drawn;
        const found = this.completerFor(sex, mixes)({ shape: place.shape, locks });
        return found && { ...found, shape: place.shape };
    }

    // Free only the next unlocked component of the same word: no other word helps a choice fit, and freeing more would
    // have a search try every combination. One word with two free suffixes is searched as if it had one.
    _placeFor({ parts, shape }, key, locked) {
        const at = parts.findIndex((part) => part.key === key);
        if (at === 0 && !locked.size && !parts.some(isStructurePart))
            return { kept: {}, shape: this.rules.shapes[0].shape };
        const rest = parts.slice(at + 1);
        const wordEnd = rest.findIndex(({ text }) => text === " ");
        const inWord = rest.slice(0, wordEnd < 0 ? undefined : wordEnd).filter(isSlotComponent);
        const freed = inWord.find((part) => !locked.has(part.key));
        const kept = parts.filter((part) => part !== freed);
        return { kept: Object.fromEntries(kept.map((part) => [part.key, part])), shape };
    }

    /** A change, not a roll, so every length is kept. */
    drawInShape(sex, locks, shape, { expanded, random }) {
        return generateWithRetries(() =>
            this.build(sex, locks, random, { shape, expanded, keepsLength: keepsEveryLength })
        );
    }

    getCandidates(place, expanded) {
        return [...this._tableOptions(place), ...(this._mixesSplits(expanded) ? this._splitOptions(place) : [])];
    }

    generateChange(own, key, choice) {
        const spell = (parts) => this._spell(parts, keepsEveryLength);
        const built = generateComponentChange(own.parts, key, choice, this.joinRules, spell);
        return built && { ...built, shape: own.shape };
    }

    _spell(parts, keepsLength) {
        const joined = parts.map((p) => p.text).join("");
        if (this.join.isAwkward?.(joined) || hasTripleLetter(joined)) return null;
        const words = wordsOf(parts);
        if (!words.every((word) => this.isAllowedWord(word))) return null;
        const isAcceptable = (word) => validateSpelling(word, this.rules.spelling) && keepsLength(word);
        if (!this._judgedWords(words).every(isAcceptable)) return null;
        const text = formatSectionText(parts);
        return this.refusedNames.has(text.toLowerCase()) ? null : text;
    }

    /** Some components carry their own apostrophe, so a joined word can end up with two. */
    isAllowedWord(word) {
        const bare = plainWord(word);
        return (
            !hasTwoApostrophes(word) &&
            !this.glossary.has(bare) &&
            !this.forbidden.some((forbidden) => bare.includes(forbidden))
        );
    }

    // Chosen: in the apostrophe shape the length rules apply to the part after the apostrophe (the part before is a
    // single suffix), so the shape keeps the share chosen for it
    _judgedWords(words) {
        const { spelling, judgesWholeName } = this.rules;
        if (judgesWholeName) return words.filter((word) => isLongWord(word, spelling)).slice(0, 1);
        return words.map((word) => word.split("'").at(-1));
    }
}

/** "Lord/Lady" reads "Lord" on a male name and "Lady" on a female one (paired suffixes only). */
function genderedMeaning(entry, sex) {
    if (hasSameForms(entry)) return entry.meaning;
    const side = sex === SEX.FEMALE ? 1 : 0;
    return entry.meaning
        .split(", ")
        .map((item) => (item.includes("/") ? item.split("/")[side] : item))
        .join(", ");
}
