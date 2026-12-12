// How every generator builds a name from components: one rule, so a species differs only in what it passes in (its
// shape, tables, split components, join rules and spelling).
import { canJoin, generateJoined, selectJoinable } from "./joiningLetters.js?v=4.6.1";
import { takesSplitComponent } from "./nameRolls.js?v=4.6.1";
import { generateWithRetries, shuffle } from "./random.js?v=4.6.1";
import { keepsEveryLength, validateBuiltName } from "./spelling.js?v=4.6.1";
import {
    getKindTabs,
    isStructurePart,
    PART_KIND,
    jointKey,
    slotKey,
    slotPart,
    structurePart
} from "./nameStructure.js?v=4.6.1";

/**
 * What a generator passes in to build one section of a name.
 * @typedef {Object} BuildPlan
 * @property {string[]} shape - slot kinds in order; an apostrophe or space in it is kept as it is
 * @property {Object} locks - parts kept, by key; a locked joining letter is kept while it fits
 * @property {import("./nameStructure.js?v=4.6.1").SlotPlace & { keyPrefix: string }} section - where the slots sit
 * @property {function(string): Object[]} splitsFor - the split components a slot may take (none without Wild Magic)
 * @property {function(string): boolean} hasTable - whether a slot has table entries to draw
 * @property {function({ key: string, slot: string }): Object} [drawTable] - a table component for the slot; needed only
 *   where hasTable can be true
 * @property {import("./joiningLetters.js?v=4.6.1").JoinRules} joinRules
 * @property {function(Object[]): (string|null)} spell - the section's text, or null when its spelling rules it out
 */

/**
 * A built section: slot by slot a locked part, else a split component among those that join their neighbours (with
 * the split share, or always when the slot has no table), else a table component; then joined and spelled.
 * @param {BuildPlan} plan
 * @returns {{ text: string, parts: Object[] } | null} null when a slot has nothing to draw or the joined name is ruled
 *   out; the caller tries the whole roll again
 */
export function generateBuiltName(plan, random) {
    const { shape, locks, section, joinRules } = plan;
    const lockAt = (index) => locks[slotKey(section.keyPrefix, index)];
    const components = [];
    shape.forEach((slot, index) => {
        const structure = structurePart(slot, index);
        if (structure) return components.push(structure);
        const key = slotKey(section.keyPrefix, index);
        if (locks[key]) return components.push(locks[key]);
        const before = components.at(-1);
        const neighbours = { before: before && !isStructurePart(before) ? before : null, after: lockAt(index + 1) };
        components.push(drawComponent(plan, { key, slot }, neighbours, random));
    });
    if (components.includes(null)) return null;
    const orderLetters = (letters, position) => {
        const kept = locks[jointKey(section.keyPrefix, position)]?.text;
        return letters.includes(kept) ? [kept] : shuffle(letters, random);
    };
    return generateJoined(components, joinRules, orderLetters, plan.spell);
}

// Chosen: with a table, the split share decides first, so a slot whose split components cannot join takes the table
function drawComponent(plan, place, neighbours, random) {
    const hasTable = plan.hasTable(place.slot);
    const splits = plan.splitsFor(place.slot);
    const takesSplit = splits.length && (!hasTable || takesSplitComponent(random));
    const split = takesSplit ? selectJoinable(splits, neighbours, plan.joinRules, random) : null;
    if (split) return slotPart(split, place.key, place.slot, plan.section);
    return hasTable ? plan.drawTable(place) : null;
}

/**
 * What a generator passes in to build a section for a part change: as a BuildPlan, but a free slot lists every
 * component it may take instead of drawing one, and spelling keeps every length.
 * @typedef {Object} CompletionPlan
 * @property {string[]} shape
 * @property {Object} locks - parts kept, by key
 * @property {import("./nameStructure.js?v=4.6.1").SlotPlace & { keyPrefix: string }} section
 * @property {function({ key: string, slot: string }): Object[]} candidatesFor - every component a free slot may take
 * @property {import("./joiningLetters.js?v=4.6.1").JoinRules} joinRules
 * @property {function(Object[]): (string|null)} spell
 */

const IN_ORDER = (letters) => letters;

// every candidate of each free slot and every fitting joining letter, in their order, until a completion spells; a
// pair that cannot join ends its branch
function generateCompletion({ shape, locks, section, candidatesFor, joinRules, spell }) {
    const choicesAt = shape.map((slot, index) => {
        const structure = structurePart(slot, index);
        if (structure) return [structure];
        const key = slotKey(section.keyPrefix, index);
        return locks[key] ? [locks[key]] : candidatesFor({ key, slot });
    });
    const joinsPrevious = (previous, part) =>
        !previous || isStructurePart(previous) || isStructurePart(part) || canJoin(previous.text, part.text, joinRules);
    const complete = (components) => {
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
 * Whether a part change, such as a picker's kind switch, can build a section, and the first one it finds: every
 * candidate of each free slot and every fitting joining letter are tried, with no length preference or draw, so a
 * picker lists exactly the choices a switch accepts, the same on every open. Each slot's candidates are listed once per
 * completer, as a picker asks about every opening.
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
 * A built first name's parts for some locks (createCompleter), spelled by the species' rules with every length kept,
 * or null.
 * @param {Omit<CompletionPlan, "locks" | "spell"> & { spelling: import("./spelling.js?v=4.6.1").SpellingRules }} plan
 */
export function createFirstNameCompleter({ shape, spelling, ...plan }) {
    const complete = createCompleter({
        ...plan,
        spell: (parts) => validateBuiltName(parts, spelling, keepsEveryLength)
    });
    return (locks) => complete({ shape, locks })?.parts ?? null;
}

/**
 * A first name published whole or built from slots, as picker tabs (generators.js PartTab); none for another part.
 * The other kind lists the openings `complete` can build from (createFirstNameCompleter).
 * @param {{ key: string, locked: Set<string>, wholeKey: string, builtKeys: string[] }} place - the part and the locks
 * @param {{ own: function(): Object[], published: function(): Object[], openings: function(): Object[],
 *   complete: function(Object): (Object[]|null) }} kinds - the part's options, the other kinds' choices, and a built
 *   first name's parts for some locks, or null
 */
export function getFirstNameTabs({ key, locked, wholeKey, builtKeys }, { own, published, openings, complete }) {
    const isBuilt = builtKeys.includes(key);
    if (!isBuilt && key !== wholeKey) return [];
    if (isBuilt) {
        const keepsLock = builtKeys.some((k) => locked.has(k));
        return getKindTabs(PART_KIND.CONSTRUCTED, own(), () => (keepsLock ? [] : published()));
    }
    const keepsLock = locked.has(wholeKey);
    const buildsFrom = (opening) => complete({ [opening.key]: opening }) !== null;
    return getKindTabs(PART_KIND.PUBLISHED, own(), () => (keepsLock ? [] : openings().filter(buildsFrom)));
}

/**
 * The first name's parts for a choice from its other tab: a published name, or one built from the opening chosen,
 * drawn as a roll draws (`draw`, with every length kept); `complete` finds one should every draw fail.
 */
export const generateFirstNameOfKind = (choice, wholeKey, { draw, complete }) => {
    if (choice.key === wholeKey) return [choice];
    const locks = { [choice.key]: choice };
    return generateWithRetries(() => draw(locks)) ?? complete(locks);
};
