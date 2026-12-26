import { KIND, getSlotNumber, givenPartsOf, isJointKey, isSamePart } from "./nameParts.js?v=4.7.1";
import { selectWeighted } from "./random.js?v=4.7.1";

const FIRST_WORD_SLOTS = 2;
const EXTRA_SUFFIX_SLOT = 2; // the third slot of the long shape, and the space of the two-word shape
const SECOND_WORD_FIRST_SLOT = 3;

// Keep these ids stable. A control's analytics value and button words come with it from getStructureControls.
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

/** @type {Readonly<Record<string, StructureWords>>} */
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
    if (!part || part.kind === KIND.JOINT) return null;
    return isSamePart(part, choice) ? result : rebuild(part);
}

/**
 * The shape for a roll, drawn by weight among the shapes in which every locked slot keeps its kind. The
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
 * if unavailable. Only move between the lineage's published shapes, only add slots at the end, and never delete a
 * locked one.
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

export const getKeptParts = (parts, keyPrefix) =>
    Object.fromEntries(
        parts
            .filter(({ key }) => {
                const slot = getSlotNumber(key, keyPrefix);
                return isJointKey(key, keyPrefix) || (slot !== undefined && slot < FIRST_WORD_SLOTS);
            })
            .map((part) => [part.key, part])
    );

/** Don't count joints: a joint alone gives a roll nothing to change. */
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
 * Offers only the controls whose change builds with every part kept, by trying `generator.generateStructureChange`.
 * `controls` maps each control to `{ isOn(result), words }` (StructureWords); each comes back as { control, on,
 * ...words }.
 * @param {Set<string>} locked - keys of the parts the visitor locked
 */
export const getAvailableControls = (controls, result, generator, locked, options) =>
    Object.entries(controls)
        .filter(([control]) => generator.generateStructureChange(result, control, { ...options, locked }))
        .map(([control, { isOn, words }]) => ({ control, on: isOn(result), ...words }));

/**
 * Every generator's getStructureControls (NameGenerator). Give it to the generator as a method: it reads
 * `this.structureControls`.
 */
export function getOfferedStructureControls(result, locked = new Set(), options = {}) {
    return getAvailableControls(this.structureControls, result, this, locked, options);
}
