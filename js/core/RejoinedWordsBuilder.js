import { selectWeighted } from "./random.js?v=4.12.1";
import { hasTripleLetter } from "./spelling.js?v=4.12.1";
import { SplitComponents } from "./splitComponents.js?v=4.12.1";
import { getSlotNumber, includesSlotKey, KIND, slotKey } from "./nameParts.js?v=4.12.1";

const SLOTS = [
    { slot: KIND.PREFIX, use: "common-first" },
    { slot: KIND.SUFFIX, use: "common-second" }
];

/**
 * Rejoins the two words of published English family names, a first word with a second (a SectionBuilder). Inferred from
 * the printed names (Appleblossom, Gemcutter), whose words swap freely; no source gives it as a rule.
 */
export class RejoinedWordsBuilder {
    needsWildMagic = true;

    /**
     * @param {{ words: Object[], families: Object[], sources: Object[] }} data - `families` are the only names whose
     *   words are used
     * @param {{ keyPrefix: string, section: string, rolePrefix: string }} place - as a SlotPlace
     * @param {function(Object): number} [weightOf] - how likely a roll takes a word of the data
     */
    constructor({ words, families, sources }, { keyPrefix, ...place }, weightOf = () => 1) {
        this.keyPrefix = keyPrefix;
        this.published = new Set(families.map(({ text }) => text.toLowerCase()));
        const bySlot = SLOTS.map(({ use }) => words.filter((w) => w.use === use));
        const itemsFor = (own) => own.map(({ text, names }) => ({ text: text.toLowerCase(), from: names }));
        const [openings, endings] = bySlot.map(itemsFor);
        const split = new SplitComponents({ openings, endings }, { names: families, sources });
        this.slots = SLOTS.map(({ slot }, index) =>
            split.getSlotParts(slotKey(keyPrefix, index), slot, undefined, place)
        );
        this.weights = bySlot.map((own) => new Map(own.map((w) => [w.text.toLowerCase(), weightOf(w)])));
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
        return pair.every(Boolean) ? validatePair(pair) : null;
    }

    generateChange = (parts, key, choice) => validatePair(parts.map((part) => (part.key === key ? choice : part)));

    /** Without Wild Magic: the words that make a published name with the other one, and the word shown. */
    getCandidates(parts, key, { expanded } = {}) {
        const index = getSlotNumber(key, this.keyPrefix);
        if (expanded) return this.slots[index];
        const shown = parts[index].text;
        const published = new Set(this._publishedWith(parts, index));
        return this.slots[index].filter((part) => part.text === shown || published.has(part));
    }

    getOpenings = () => this.slots[0];

    _publishedWith(parts, index) {
        const joined = (part) => parts.map((own, i) => (i === index ? part : own).text);
        return this.slots[index].filter((part) => this.published.has(joined(part).join("")));
    }
}

// Chosen: the two words differ, and no letter comes three times in a row
function validatePair(parts) {
    const [first, second] = parts.map((part) => part.text);
    return first !== second && !hasTripleLetter(first + second) ? parts : null;
}
