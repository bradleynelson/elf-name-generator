// Joining letters, shared by every generator that builds names from components: a roll and a picker edit join by the
// same rule, so an edit makes only names a roll would make.
import { isStructurePart, joiningLetter, KIND } from "./nameStructure.js?v=4.5.0";
import { keepsEveryLength, validateBuiltName } from "./spelling.js?v=4.5.0";
import { selectRandom } from "./random.js?v=4.5.0";
import { joinsCleanly } from "./splitComponents.js?v=4.5.0";

/**
 * @typedef {Object} JoinRules
 * @property {string[]} letters - the letters the source allows at an awkward join
 * @property {string} basis - that source, shown with the letter
 * @property {{ has: function(string): boolean }} clusters - consonant runs found inside the pool's published names
 *   (a Set; they join cleanly), or EVERY_CLUSTER
 * @property {string} keyPrefix - the section's slot key prefix, for the letter's key
 * @property {string} section - the section the letter sits in
 */

/** The clusters of a lineage without joining rules: it takes its components as they meet. */
export const EVERY_CLUSTER = Object.freeze({ has: () => true });

/** The rules' letters, in their order, that meet both `left` and `right` cleanly. */
const fittingLetters = (left, right, { letters, clusters }) =>
    letters.filter((l) => joinsCleanly(left, l, clusters) && joinsCleanly(left + l, right, clusters));

// Chosen: most components join, so a few draws checked one at a time find one far sooner than checking a slot's
// thousands; only when they all miss is every option checked
const QUICK_DRAWS = 8;

/** Whether `right` can follow `left`: cleanly, or through one of the rules' letters. */
export const canJoin = (left, right, rules) =>
    joinsCleanly(left, right, rules.clusters) || fittingLetters(left, right, rules).length > 0;

// whether an option can join the components on either side of it (missing on a side with none)
const joinerOf =
    ({ before, after }, rules) =>
    (o) =>
        (!before || canJoin(before.text, o.text, rules)) && (!after || canJoin(o.text, after.text, rules));

/**
 * One of a slot's options that can join its neighbours, each equally likely, or null when none can. A roll draws this
 * way, as a picker offers only these, instead of drawing blind and failing at the join.
 * @param {Object[]} options - components for the slot
 * @param {{ before?: Object, after?: Object }} neighbours
 * @param {JoinRules} rules
 */
export function selectJoinable(options, neighbours, rules, random) {
    const joins = joinerOf(neighbours, rules);
    for (let draw = 0; draw < QUICK_DRAWS && options.length; draw++) {
        const option = selectRandom(options, random);
        if (joins(option)) return option;
    }
    return selectRandom(joinableOf(options, neighbours, rules), random);
}

// Chosen: remembered per list, rules and neighbours, as a roll that cannot join asks again on each of its retries
const joinable = new WeakMap();
function joinableOf(options, neighbours, rules) {
    if (!joinable.has(options)) joinable.set(options, new WeakMap());
    const byRules = joinable.get(options);
    if (!byRules.has(rules)) byRules.set(rules, new Map());
    const byNeighbours = byRules.get(rules);
    const key = `${neighbours.before?.text ?? ""}|${neighbours.after?.text ?? ""}`;
    if (!byNeighbours.has(key)) byNeighbours.set(key, options.filter(joinerOf(neighbours, rules)));
    return byNeighbours.get(key);
}

/**
 * The components joined: where two meet uncleanly, one of the rules' letters that meets both cleanly, tried in the
 * order `orderLetters(letters, position, next)` gives; the first completion `spell` accepts wins.
 * @param {Object[]} components - parts in order; a space or apostrophe joins plainly
 * @param {JoinRules} rules
 * @param {function(string[], number, Object): string[]} orderLetters - the letters that fit, the letter's position
 *   among the parts and the component after it; returns the letters to try, in order
 * @param {function(Object[]): (string|null)} spell - the section's text, or null when its spelling rules it out
 * @returns {{ text: string, parts: Object[] } | null}
 */
export function generateJoined(components, rules, orderLetters, spell) {
    const { basis, clusters, keyPrefix, section } = rules;
    const complete = (index, out) => {
        if (index === components.length) {
            const text = spell(out);
            return text && { text, parts: out };
        }
        const part = components[index];
        const previous = out.at(-1);
        const isPlain =
            !previous ||
            isStructurePart(previous) ||
            isStructurePart(part) ||
            joinsCleanly(previous.text, part.text, clusters);
        if (isPlain) return complete(index + 1, [...out, part]);
        for (const letter of orderLetters(fittingLetters(previous.text, part.text, rules), out.length, part)) {
            const joint = { ...joiningLetter(keyPrefix, out.length, letter, section), basis };
            const found = complete(index + 1, [...out, joint, part]);
            if (found) return found;
        }
        return null;
    };
    return complete(0, []);
}

/**
 * `parts` with `choice` in the place of the component keyed `key`, joined again. An edit draws nothing: a joining
 * letter still needed is kept while it fits, else the first in the rules' order that completes a name.
 * @returns {{ text: string, parts: Object[] } | null}
 */
export function generateComponentChange(parts, key, choice, rules, spell) {
    const keptLetters = new Map();
    parts.forEach((p, i) => {
        if (isJoiningLetter(p)) keptLetters.set(parts[i + 1].key, p.text);
    });
    const components = parts.filter((p) => !isJoiningLetter(p)).map((p) => (p.key === key ? choice : p));
    const keptFirst = (letters, _position, next) => {
        const kept = keptLetters.get(next.key);
        return letters.includes(kept) ? [kept, ...letters.filter((l) => l !== kept)] : letters;
    };
    return generateJoined(components, rules, keptFirst, spell);
}

/**
 * A built name's parts with `choice` in the place of the component keyed `key`, joined again (generateComponentChange)
 * and spelled as an edit: within the lineage's limits, every length kept.
 * @param {import("./spelling.js?v=4.5.0").SpellingRules} spelling
 * @returns {Object[] | null}
 */
export function generateEditedName(parts, key, choice, rules, spelling) {
    const spell = (out) => validateBuiltName(out, spelling, keepsEveryLength);
    return generateComponentChange(parts, key, choice, rules, spell)?.parts ?? null;
}

const isJoiningLetter = (part) => part.kind === KIND.JOINT && !isStructurePart(part);
