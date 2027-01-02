// Every generator builds names through here. Put what differs between species in what it passes in (shape, tables,
// split components, join rules, spelling), not in here.
import { canJoin, generateJoined, selectJoinable } from "./joiningLetters.js?v=4.13.0";
import { takesSplitComponent } from "./nameRolls.js?v=4.13.0";
import { generateWithRetries, shuffle } from "./random.js?v=4.13.0";
import { keepsEveryLength, keepsLengthOnRoll, validateBuiltName } from "./spelling.js?v=4.13.0";
import { getKindTabs, PART_KIND } from "./nameEditing.js?v=4.13.0";
import { getComponentKeys, isStructurePart, jointKey, slotKey, slotPart, structurePart } from "./nameParts.js?v=4.13.0";

/**
 * What a generator passes in to build one section of a name.
 * @typedef {Object} BuildPlan
 * @property {string[]} shape - slot kinds in order; an apostrophe or space in it is kept as it is
 * @property {Object} locks - parts kept, by key; a locked joining letter is kept while it fits
 * @property {import("./nameParts.js?v=4.13.0").SlotPlace & { keyPrefix: string }} section - where the slots sit
 * @property {function(string): Object[]} splitsFor - the split components a slot may take (none without Wild Magic)
 * @property {function(string): boolean} hasTable - whether a slot has table entries to draw
 * @property {function({ key: string, slot: string }): Object} [drawTable] - a table component for the slot; needed only
 *   where hasTable can be true
 * @property {import("./joiningLetters.js?v=4.13.0").JoinRules} joinRules
 * @property {function(Object[]): (string|null)} spell - the section's text, or null when its spelling rules it out
 */

/**
 * Builds a section. A free slot draws a split component at the split share, or always when it has no table.
 * @param {BuildPlan} plan
 * @returns {{ text: string, parts: Object[] } | null} null when a slot has nothing to draw or the joined name is ruled
 *   out; try the whole roll again
 */
export function generateBuiltName(plan, random) {
    const { shape, locks, section, joinRules } = plan;
    const lockAt = (index) => locks[slotKey(section.keyPrefix, index)];
    const components = [];
    shape.forEach((slot, index) => {
        const key = slotKey(section.keyPrefix, index);
        const before = components.at(-1);
        const neighbors = { before: before && !isStructurePart(before) ? before : null, after: lockAt(index + 1) };
        const component =
            structurePart(slot, index) || locks[key] || drawComponent(plan, { key, slot }, neighbors, random);
        components.push(component);
    });
    if (components.includes(null)) return null;
    const orderLetters = (letters, position) => {
        const kept = locks[jointKey(section.keyPrefix, position)]?.text;
        return letters.includes(kept) ? [kept] : shuffle(letters, random);
    };
    return generateJoined(components, joinRules, orderLetters, plan.spell);
}

/**
 * The roll's length preference for a section. With every component locked the roll chooses no word, so don't hold a long
 * one against it: the retries could run out on a name the visitor fixed.
 * @param {{ shape: string[], locks: Object, keyPrefix: string }} section
 * @param {import("./spelling.js?v=4.13.0").SpellingRules} rules
 */
export const keepsLengthUnderLocks = ({ shape, locks, keyPrefix }, rules, random) =>
    getComponentKeys(shape, keyPrefix).every((key) => locks[key]) ? keepsEveryLength : keepsLengthOnRoll(rules, random);

// If no split component joins, fall back to the table rather than fail the roll.
function drawComponent(plan, place, neighbors, random) {
    const hasTable = plan.hasTable(place.slot);
    const splits = plan.splitsFor(place.slot);
    const takesSplit = splits.length && (!hasTable || takesSplitComponent(random));
    const split = takesSplit ? selectJoinable(splits, neighbors, plan.joinRules, random) : null;
    if (split) return slotPart(split, place.key, place.slot, plan.section);
    return hasTable ? plan.drawTable(place) : null;
}

/**
 * What a generator passes in to build a section for a part change: as a BuildPlan, but a free slot lists every
 * component it may take instead of drawing one, and spelling keeps every length.
 * @typedef {Object} CompletionPlan
 * @property {string[]} shape
 * @property {Object} locks - parts kept, by key
 * @property {import("./nameParts.js?v=4.13.0").SlotPlace & { keyPrefix: string }} section
 * @property {function({ key: string, slot: string }): Object[]} candidatesFor - every component a free slot may take
 * @property {import("./joiningLetters.js?v=4.13.0").JoinRules} joinRules
 * @property {function(Object[]): (string|null)} spell
 * @property {function(Object[], (string|undefined)[]): boolean} [canStart] - false for components already ruled out,
 *   whatever fills the slots left: the second argument, each one's text, or undefined when it is free
 */

const IN_ORDER = (letters) => letters;

// Stop a branch at the first pair that can't join, or this tries every combination.
function generateCompletion({ shape, locks, section, candidatesFor, joinRules, spell, canStart = () => true }) {
    const choicesAt = shape.map((slot, index) => {
        const structure = structurePart(slot, index);
        if (structure) return [structure];
        const key = slotKey(section.keyPrefix, index);
        return locks[key] ? [locks[key]] : candidatesFor({ key, slot });
    });
    const textsKept = shape.map(
        (slot, index) => structurePart(slot, index)?.text ?? locks[slotKey(section.keyPrefix, index)]?.text
    );
    const joinsPrevious = (previous, part) =>
        !previous || isStructurePart(previous) || isStructurePart(part) || canJoin(previous.text, part.text, joinRules);
    const complete = (components) => {
        if (!canStart(components, textsKept.slice(components.length))) return null;
        if (components.length === shape.length) return generateJoined(components, joinRules, IN_ORDER, spell);
        for (const component of choicesAt[components.length]) {
            if (!joinsPrevious(components.at(-1), component)) continue;
            const found = complete([...components, component]);
            if (found) return found;
        }
        return null;
    };
    return complete([]);
}

/**
 * Finds a way to build a section around some locks, or null. Try every candidate and joining letter in order, with no
 * random draw or length preference: a picker must list exactly the choices a switch accepts, the same on every open.
 * List each slot's candidates once per completer, as a picker asks about every opening.
 * @param {Omit<CompletionPlan, "shape" | "locks">} plan
 * @returns {function({ shape: string[], locks: Object }): ({ text: string, parts: Object[] } | null)}
 */
export function createCompleter(plan) {
    const lists = new Map();
    const candidatesFor = (place) => {
        const id = `${place.key} ${place.slot}`;
        if (!lists.has(id)) lists.set(id, plan.candidatesFor(place));
        return lists.get(id);
    };
    return ({ shape, locks }) => generateCompletion({ ...plan, candidatesFor, shape, locks });
}

/**
 * createCompleter for a built first name, spelled by the species' rules with every length kept.
 * @param {Omit<CompletionPlan, "locks" | "spell"> & { spelling: import("./spelling.js?v=4.13.0").SpellingRules }} plan
 */
export function createFirstNameCompleter({ shape, spelling, ...plan }) {
    const complete = createCompleter({
        ...plan,
        spell: (parts) => validateBuiltName(parts, spelling, keepsEveryLength)
    });
    return (locks) => complete({ shape, locks })?.parts ?? null;
}

export const filterOpenings = (openings, complete) =>
    openings.filter((opening) => complete({ [opening.key]: opening }) !== null);

/**
 * The first name's picker tabs (generators.js PartTab); none for another part.
 * @param {{ key: string, locked: Set<string>, wholeKey: string, builtKeys: string[] }} place - the part and the locks
 * @param {{ own: function(): Object[], published: function(): Object[], openings: function(): Object[] }} kinds - the
 *   part's options and the other kinds' choices
 */
export function getFirstNameTabs({ key, locked, wholeKey, builtKeys }, { own, published, openings }) {
    const isBuilt = builtKeys.includes(key);
    if (!isBuilt && key !== wholeKey) return [];
    if (isBuilt) {
        const keepsLock = builtKeys.some((k) => locked.has(k));
        return getKindTabs(PART_KIND.CONSTRUCTED, own(), () => (keepsLock ? [] : published()));
    }
    const keepsLock = locked.has(wholeKey);
    return getKindTabs(PART_KIND.PUBLISHED, own(), () => (keepsLock ? [] : openings()));
}

/**
 * The first name's parts for a choice from its other tab. Draw as a roll does, with every length kept, and fall back on
 * `complete` only when every draw fails.
 */
export const generateFirstNameOfKind = (choice, wholeKey, { draw, complete }) => {
    if (choice.key === wholeKey) return [choice];
    const locks = { [choice.key]: choice };
    return generateWithRetries(() => draw(locks)) ?? complete(locks);
};
