import { isSamePart, isSlotComponent, METHOD } from "./nameParts.js?v=4.13.0";

/**
 * A part's picker: its kinds as tabs, or one list when it has one kind.
 * @typedef {Object} PickerTab
 * @property {string} [kind] - with `label`, as in PartTab (generators.js); none on a lone list
 * @property {string} [label]
 * @property {Part[]} options - everything that works with the components before it
 * @property {Set<Part>} unavailable - the options that a locked later component rules out
 * @property {boolean} redrawsLater - whether choosing one may redraw later components: there is one, and it is unlocked
 * @property {boolean} [isCurrent] - the part's own kind
 * @property {function(Part): (NameResult|null)} change - the name with one of `options` chosen; null for an
 *   unavailable one
 */

/**
 * @param {import("./generators.js?v=4.13.0").NameGenerator} generator
 * @param {NameResult} result
 * @param {string} key - the part's
 * @param {Set<string>} locked - keys of the locked parts
 * @param {{ expanded?: boolean, random?: function(): number }} options
 * @returns {PickerTab[]}
 */
export function getPickerTabs(generator, result, key, locked, options) {
    const part = result.parts.find((p) => p.key === key);
    const components = result.parts.filter((p) => p.section === part.section && isSlotComponent(p));
    const index = components.indexOf(part);
    const later = index < 0 ? [] : components.slice(index + 1);
    const tabs = index > 0 ? [] : (generator.getPartTabs?.(result, key, locked, options) ?? []);
    const shown = tabs.length ? tabs : [{ options: generator.optionsFor(result, key, options), isCurrent: true }];
    return shown.map((tab) => {
        if (!tab.isCurrent) {
            const changeKind = (choice) => generator.generateKindChange(result, key, choice, options);
            return { ...tab, unavailable: new Set(), redrawsLater: false, change: changeKind };
        }
        return { ...tab, ...getOwnChoices({ generator, result, part, later, locked, options }, tab.options) };
    });
}

/** The choices of the part's own kind: those that fit the name as it is, then those that change what follows. */
function getOwnChoices({ generator, result, part, later, locked, options }, fitting) {
    const keepRest = (choice) => generator.generatePartChange(result, part.key, choice);
    if (!later.length) return { options: fitting, unavailable: new Set(), redrawsLater: false, change: keepRest };
    // A name made with Wild Magic keeps its choices after it is turned off.
    const expanded = options.expanded || part.method === METHOD.SPLIT;
    const isIn = createLookup(fitting);
    // Another key would drop this part's lock.
    const keepsLock = (choice) => choice.key === part.key || !locked.has(part.key);
    const getMisfits = (lockedLater) =>
        generator
            .getOpenChoices(result, part.key, { expanded, locked: lockedLater })
            .filter((choice) => !isIn(choice) && keepsLock(choice));
    const misfits = getMisfits(new Set());
    const lockedLater = new Set(later.map(({ key }) => key).filter((key) => locked.has(key)));
    const canChangeRest = lockedLater.size < later.length;
    const getRuledOut = () => {
        if (!canChangeRest) return misfits;
        const isReachable = createLookup(getMisfits(lockedLater));
        return misfits.filter((choice) => !isReachable(choice));
    };
    const unavailable = new Set(lockedLater.size ? getRuledOut() : []);
    const changing = new Set(misfits);
    return {
        options: [...fitting, ...misfits],
        unavailable,
        redrawsLater: canChangeRest,
        change: (choice) => {
            if (unavailable.has(choice)) return null;
            if (!changing.has(choice)) return keepRest(choice);
            return generator.generateKindChange(result, part.key, choice, { ...options, locked: lockedLater });
        }
    };
}

// Look up by text first: an elf list has thousands.
function createLookup(parts) {
    const byText = new Map(parts.map(({ text }) => [text, new Set()]));
    parts.forEach((part) => byText.get(part.text).add(part));
    return (choice) => byText.has(choice.text) && [...byText.get(choice.text)].some((part) => isSamePart(part, choice));
}
