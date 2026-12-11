import { selectRandom } from "./random.js?v=4.6.0";
import { getPartOptions, LockedNameRolls } from "./nameRolls.js?v=4.6.0";
import { hasTripleLetter } from "./spelling.js?v=4.6.0";
import { SEX, UNISEX } from "./species.js?v=4.6.0";
import {
    capitalize,
    generateWithPart,
    getSlotNumber,
    KIND,
    SECTION,
    selectRollShape,
    slotKey,
    structurePart
} from "./nameStructure.js?v=4.6.0";

const SLOTS = "d";
const UX = "ux";
const UX_KEY = "ux";
// Sourced: many dragonborn of Bahamut add ux, "platinum" (Races of the Dragon pp18-19). Chosen:
// about 4 names in 5, the book's "many"
const UX_SHARE = 0.8;
// Inferred: the printed names take Word ux Word 3 times and Ux Word twice (Races of the Dragon, Rules Compendium p22)
const WORD_UX_WORD_SHARE = 0.6;
// Inferred: one name word of the printed names' 7 is two list words joined (Vythjhank: steel, hammer); the grammar
// joins words (Races of the Dragon p146)
const JOINED_SHARE = 1 / 7;
// Chosen: the words a list word may not join into, as for every built word (spelling.js). Sourced: no length limit,
// since the grammar joins words freely
const joinsCleanly = (a, b) => !hasTripleLetter(a + b);

// a name word is one list word, or two joined; either way its first word is lower case and capitalized where shown
const SINGLE = [KIND.PREFIX];
const JOINED = [KIND.PREFIX, KIND.SUFFIX];
const NAME_WORDS = [
    [SINGLE, 1 - JOINED_SHARE],
    [JOINED, JOINED_SHARE]
];
// every shape with its weight: Word ux Word, then Ux Word, then one word; each name word single or joined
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
const isWordSlot = (slot) => slot === KIND.PREFIX || slot === KIND.SUFFIX;
const PART_KEYS = new Set([
    UX_KEY,
    ...SHAPES.flatMap(({ shape }) => shape.flatMap((slot, index) => (isWordSlot(slot) ? [slotKey(SLOTS, index)] : [])))
]);

/**
 * Names of the dragonborn of Bahamut (a NameGenerator, generators.js): the new name taken at the Rite of Rebirth, a
 * Draconic word or phrase (Races of the Dragon p18), built here from the book's word list (p148). Each part is a list
 * word with its meaning.
 */
export class BahamutNameGenerator {
    // Chosen: every name is built from the word list, the few printed names too, so none is drawn whole
    isAlwaysBuilt = true;

    /** The list words a data file must give this generator (the data check reads it). */
    static neededWords = [UX];

    /** @param {import("./dragonbornLineages.js?v=4.6.0").DragonbornLineageRules} rules */
    constructor({ words }, rules) {
        this.rules = rules;
        const listed = words.filter((w) => w.use === "draconic");
        this.ux = listed.find((w) => w.text === UX);
        const nameWords = listed.filter((w) => w !== this.ux);
        // a word that names a sex suits only names of that sex, and so never a unisex one; one marked for both suits all
        this.words = Object.fromEntries(
            Object.values(SEX).map((sex) => [sex, nameWords.filter((w) => !w.sex || w.sex === sex || w.sex === UNISEX)])
        );
        this.rolls = new LockedNameRolls(PART_KEYS, {
            names: "Dragonborn of Bahamut names",
            what: "a dragonborn of Bahamut name"
        });
    }

    // a locked word is kept as it is, so a saved name keeps a word the list has since respelled or dropped
    generate({ style, reshape = false, locks = {}, random = Math.random } = {}) {
        const keepsShape = !reshape && Boolean(locks.shape) && [...PART_KEYS].some((key) => locks[key]);
        const candidates = keepsShape ? [{ shape: locks.shape, weight: 1 }] : SHAPES;
        const fitting = candidates.filter(({ shape }) => keepsUx(shape, locks[UX_KEY]));
        return this.rolls.generate(style, locks, (sex) => {
            const shape = selectRollShape(fitting, locks, SLOTS, random);
            const words = shape.map((slot, index) =>
                isWordSlot(slot) ? (locks[slotKey(SLOTS, index)] ?? selectRandom(this.words[sex], random)) : slot
            );
            return this._assemble(shape, words, sex);
        });
    }

    generatePartChange(result, key, choice) {
        return generateWithPart(result, key, choice, () => {
            const words = result.shape.map((slot, index) => {
                const slotOf = slotKey(SLOTS, index);
                if (!isWordSlot(slot)) return slot;
                return key === slotOf ? choice : result.parts.find((p) => p.key === slotOf);
            });
            return this._assemble(result.shape, words, result.sex);
        });
    }

    optionsFor = getPartOptions;

    getStructureControls() {
        return [];
    }

    generateStructureChange() {
        return null;
    }

    _candidatesFor(result, key) {
        if (key === UX_KEY) return this.ux ? [this._uxPart(result.shape)] : [];
        const index = getSlotNumber(key, SLOTS);
        if (index === undefined) return [];
        return this.words[result.sex].map((w) => wordPart(w, key, result.shape[index]));
    }

    // null when a word is missing (none for the sex, or no ux in the list) or a joined word would break the spelling
    // rule, so the roll is tried again
    _assemble(shape, words, sex) {
        const isMissing = shape.some((slot, index) => (slot === UX ? !this.ux : isWordSlot(slot) && !words[index]));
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
// a shape keeps a locked ux where ux reads as it was locked, so it keeps its place: first, or after the first word
const keepsUx = (shape, locked) => !locked || (shape.includes(UX) && formatUx(shape) === locked.text);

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
