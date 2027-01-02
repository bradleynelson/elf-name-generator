import { selectWeighted } from "./random.js?v=4.13.0";
import { hasTripleLetter } from "./spelling.js?v=4.13.0";
import { SplitComponents } from "./splitComponents.js?v=4.13.0";
import { getSlotNumber, includesSlotKey, KIND, slotKey } from "./nameParts.js?v=4.13.0";

const SLOTS = [KIND.PREFIX, KIND.SUFFIX];
const FAMILY_NAME_WORDS = ["common-first", "common-second"];
// A space or hyphen is only how a book prints the name (High Roll, High-Roll).
export const asOneWord = (text) => text.toLowerCase().replace(/[\s-]/g, "");

/**
 * Rejoins the two words of published English names, a first word with a second (a SectionBuilder). Inferred from the
 * printed names (Appleblossom, Gemcutter), whose words swap freely; no source gives it as a rule.
 */
export class RejoinedWordsBuilder {
    needsWildMagic = true;

    /**
     * @param {{ words: Object[], published: Object[], sources: Object[] }} data - `published` are the only names whose
     *   words are used
     * @param {{ keyPrefix: string, section: string, rolePrefix: string }} place - as a SlotPlace
     * @param {{ weightOf?: function(Object): number, uses?: string[], keepsCase?: boolean }} [options] - how likely a roll
     *   takes a word of the data, what the data calls the first and the second words, and whether they stay as the data
     *   writes them, not in lower case
     */
    constructor(
        { words, published, sources },
        { keyPrefix, ...place },
        { weightOf = () => 1, uses = FAMILY_NAME_WORDS, keepsCase = false } = {}
    ) {
        this.keyPrefix = keyPrefix;
        this.published = new Set(published.map(({ text }) => asOneWord(text)));
        const bySlot = uses.map((use) => words.filter((w) => w.use === use));
        const spell = (text) => (keepsCase ? text : text.toLowerCase());
        const itemsFor = (own) => own.map(({ text, names }) => ({ text: spell(text), from: names }));
        const [openings, endings] = bySlot.map(itemsFor);
        const split = new SplitComponents({ openings, endings }, { names: published, sources });
        this.slots = SLOTS.map((slot, index) => split.getSlotParts(slotKey(keyPrefix, index), slot, undefined, place));
        this.weights = bySlot.map((own) => new Map(own.map((w) => [spell(w.text), weightOf(w)])));
    }

    isOwnKey = (key) => getSlotNumber(key, this.keyPrefix) !== undefined;

    hasKeyIn = (keys) => includesSlotKey(keys, this.keyPrefix);

    /** Without Wild Magic (`expanded`), a kept word takes only a word it is published with. */
    generate({ locks, random, expanded }) {
        const kept = this.slots.map((_, index) => locks[slotKey(this.keyPrefix, index)]);
        const pair = kept.map((part, index) => {
            if (part) return part;
            const choices = expanded ? this.slots[index] : this._publishedWith(kept, index);
            return selectWeighted(choices, ({ text }) => this.weights[index].get(text), random);
        });
        return pair.every(Boolean) ? validateWordPair(pair) : null;
    }

    generateChange = (parts, key, choice) => validateWordPair(parts.map((part) => (part.key === key ? choice : part)));

    /** Without Wild Magic: the words that make a published name with the other one, and the word shown. */
    getCandidates(parts, key, { expanded } = {}) {
        const index = getSlotNumber(key, this.keyPrefix);
        if (expanded) return this.wordsAt(index);
        const shown = parts[index].text;
        const published = new Set(this._publishedWith(parts, index));
        return this.slots[index].filter((part) => part.text === shown || published.has(part));
    }

    wordsAt = (index) => this.slots[index];

    getOpenings = () => this.wordsAt(0);

    _publishedWith(parts, index) {
        const joined = (part) => parts.map((own, i) => (i === index ? part : own).text);
        return this.slots[index].filter((part) => this.published.has(asOneWord(joined(part).join(""))));
    }
}

/** Chosen: the two words differ, and no letter comes three times in a row. Null when they break that. */
export function validateWordPair(parts) {
    const [first, second] = parts.map((part) => asOneWord(part.text));
    return first !== second && !hasTripleLetter(first + second) ? parts : null;
}
