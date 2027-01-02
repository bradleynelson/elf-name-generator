import { selectRandom } from "./random.js?v=4.13.0";
import { getPartOptions, LockedNameRolls } from "./nameRolls.js?v=4.13.0";
import { hasTripleLetter } from "./spelling.js?v=4.13.0";
import { SEX } from "./species.js?v=4.13.0";
import { generateWithPart, selectRollShape } from "./nameEditing.js?v=4.13.0";
import {
    capitalize,
    getComponentKeys,
    getSlotNumber,
    isComponentSlot,
    KIND,
    SECTION,
    slotKey,
    structurePart
} from "./nameParts.js?v=4.13.0";

const SLOTS = "d";
const UX = "ux";
const UX_KEY = "ux";
// Sourced: many dragonborn of Bahamut add ux, "platinum" (Races of the Dragon pp18-19). Chosen: about 4 names in 5, for
// the book's "many"
const UX_SHARE = 0.8;
// Inferred: the printed names take Word ux Word 3 times and Ux Word twice (Races of the Dragon, Rules Compendium p22)
const WORD_UX_WORD_SHARE = 0.6;
// Inferred: one name word of the printed names' 7 is two list words joined (Vythjhank: steel, hammer); the grammar
// joins words (Races of the Dragon p146)
const JOINED_SHARE = 1 / 7;
// Chosen: don't join two words into a triple letter, as for every built word (spelling.js). Sourced: no length limit,
// since the grammar joins words freely
const joinsCleanly = (a, b) => !hasTripleLetter(a + b);

const SINGLE = [KIND.PREFIX];
const JOINED = [KIND.PREFIX, KIND.SUFFIX];
const NAME_WORDS = [
    [SINGLE, 1 - JOINED_SHARE],
    [JOINED, JOINED_SHARE]
];
const SHAPES = [
    ...NAME_WORDS.flatMap(([first, a]) =>
        NAME_WORDS.map(([second, b]) => ({
            shape: [...first, " ", UX, " ", ...second],
            weight: UX_SHARE * WORD_UX_WORD_SHARE * a * b
        }))
    ),
    ...NAME_WORDS.map(([word, a]) => ({ shape: [UX, " ", ...word], weight: UX_SHARE * (1 - WORD_UX_WORD_SHARE) * a })),
    ...NAME_WORDS.map(([word, a]) => ({ shape: word, weight: (1 - UX_SHARE) * a }))
];
const ROLE = "Draconic word";
const PART_KEYS = new Set([UX_KEY, ...SHAPES.flatMap(({ shape }) => getComponentKeys(shape, SLOTS))]);

/**
 * Names of the dragonborn of Bahamut (a NameGenerator, generators.js). Sourced: a new name taken at the Rite of
 * Rebirth, a Draconic word or phrase (Races of the Dragon p18). We build it from the book's word list (p148).
 */
export class BahamutNameGenerator {
    /** The data check reads this: a data file must give these list words. */
    static neededWords = [UX];

    /** @param {import("./dragonbornLineages.js?v=4.13.0").DragonbornLineageRules} rules */
    constructor({ words }, rules) {
        this.rules = rules;
        this.ux = words.find((w) => w.text === UX);
        const nameWords = words.filter((w) => w !== this.ux);
        // Keep a word that names a sex out of every other name, unisex ones too. One marked for both suits all.
        this.words = Object.fromEntries(
            Object.values(SEX).map((sex) => [
                sex,
                nameWords.filter((w) => !w.sex || w.sex === sex || w.sex === SEX.UNISEX)
            ])
        );
        this.rolls = new LockedNameRolls(PART_KEYS, {
            names: "Dragonborn of Bahamut names",
            what: "a dragonborn of Bahamut name",
            sexes: Object.values(SEX)
        });
    }

    // Keep a locked word as it is, or a saved name loses a word the list has since respelled or dropped.
    generate({ style, reshape = false, locks = {}, random = Math.random } = {}) {
        const keepsShape = !reshape && Boolean(locks.shape) && [...PART_KEYS].some((key) => locks[key]);
        const candidates = keepsShape ? [{ shape: locks.shape, weight: 1 }] : SHAPES;
        const fitting = candidates.filter(({ shape }) => keepsUx(shape, locks[UX_KEY]));
        return this.rolls.generate(style, locks, (sex) => {
            const shape = selectRollShape(fitting, locks, SLOTS, random);
            const words = shape.map((slot, index) =>
                isComponentSlot(slot) ? (locks[slotKey(SLOTS, index)] ?? selectRandom(this.words[sex], random)) : slot
            );
            return this._assemble(shape, words, sex);
        });
    }

    generatePartChange(result, key, choice) {
        return generateWithPart(result, key, choice, () => {
            const words = result.shape.map((_slot, index) => {
                const slotOf = slotKey(SLOTS, index);
                return key === slotOf ? choice : result.parts.find((p) => p.key === slotOf);
            });
            return this._assemble(result.shape, words, result.sex);
        });
    }

    optionsFor = getPartOptions;

    getOpenChoices(result, key, { locked }) {
        const endings = this._endingsAfter(result, key, locked);
        return this._candidatesFor(result, key).filter(({ text }) =>
            endings.some((end) => joinsCleanly(text, end.text))
        );
    }

    // Only the word joined to this one can refuse it, so draw that one and keep the rest.
    generateKindChange(result, key, choice, { random = Math.random, locked = new Set() } = {}) {
        const endings = this._endingsAfter(result, key, locked).filter((end) => joinsCleanly(choice.text, end.text));
        const joined = keyAfter(key);
        const words = result.shape.map((_slot, index) => {
            const slotOf = slotKey(SLOTS, index);
            if (slotOf === key) return choice;
            return slotOf === joined ? selectRandom(endings, random) : result.parts.find((p) => p.key === slotOf);
        });
        return this._assemble(result.shape, words, result.sex);
    }

    _endingsAfter(result, key, locked) {
        const joined = keyAfter(key);
        return locked.has(joined) ? result.parts.filter((p) => p.key === joined) : this.words[result.sex];
    }

    getStructureControls() {
        return [];
    }

    generateStructureChange() {
        return null;
    }

    _candidatesFor(result, key) {
        if (key === UX_KEY) return [this._uxPart(result.shape)];
        const kind = result.shape[getSlotNumber(key, SLOTS)];
        return this.words[result.sex].map((w) => wordPart(w, key, kind));
    }

    // Null has the roll tried again: a word is missing (none for the sex, or no ux in the list), or a joined word
    // breaks the spelling rule.
    _assemble(shape, words, sex) {
        const isMissing = shape.some((slot, index) =>
            slot === UX ? !this.ux : isComponentSlot(slot) && !words[index]
        );
        if (isMissing) return null;
        const parts = shape.map((slot, index) => {
            if (slot === " ") return structurePart(" ", index);
            if (slot === UX) return this._uxPart(shape);
            return wordPart(words[index], slotKey(SLOTS, index), slot);
        });
        const joinsAll = parts.every(
            (part, index) => part.kind !== KIND.SUFFIX || joinsCleanly(parts[index - 1].text, part.text)
        );
        if (!joinsAll) return null;
        return { name: formatName(parts), sex, subrace: this.rules.lineage, shape, parts };
    }

    _uxPart(shape) {
        return { ...wordPart(this.ux, UX_KEY, KIND.WHOLE), text: formatUx(shape) };
    }
}

// Sourced: ux is written in lower case after a name word (Benesvelk ux Thurirl), capitalized when it opens the name
// (Ux Caex), Races of the Dragon pp4-14
const formatUx = (shape) => (shape[0] === UX ? capitalize(UX) : UX);
// Only keep a shape where a locked ux still reads the same, so ux stays put: first, or after the first word.
const keepsUx = (shape, locked) => !locked || (shape.includes(UX) && formatUx(shape) === locked.text);

const keyAfter = (key) => slotKey(SLOTS, getSlotNumber(key, SLOTS) + 1);

const wordPart = (word, key, kind) => ({
    key,
    role: ROLE,
    text: word.text,
    meaning: word.meaning,
    sources: word.sources,
    section: SECTION.GIVEN,
    kind
});

const formatName = (parts) => parts.map((p) => (p.kind === KIND.PREFIX ? capitalize(p.text) : p.text)).join("");
