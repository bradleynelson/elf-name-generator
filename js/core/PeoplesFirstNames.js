import { FirstNamePools } from "./FirstNamePools.js?v=4.7.0";
import { GIVEN_KEY, publishedGiven, PublishedFirstNames } from "./PublishedFirstNames.js?v=4.7.0";
import { isSmallPool } from "./nameRolls.js?v=4.7.0";
import { selectRandom, selectWeighted } from "./random.js?v=4.7.0";
import { SEX_BY_STYLE } from "./species.js?v=4.7.0";

/**
 * The first names of a lineage of several peoples, as PublishedFirstNames gives one people's. Every published name of
 * the lineage is drawn and offered; a built name joins components of one people's names only.
 */
export class PeoplesFirstNames {
    /**
     * @param {{ names: Object[], split: Object, sources: Object[] }} data - the lineage's first names, each text once
     * @param {{ peoples: string[][], spelling?: import("./spelling.js?v=4.7.0").SpellingRules, pairsWords?: boolean }}
     *   rules - `peoples`: the words of the peoples a built name may be made from, those in one list counting as one
     *   people; `spelling` and `pairsWords` as PublishedFirstNames takes them
     */
    constructor({ names, split, sources }, { peoples, spelling, pairsWords }) {
        this.pools = new FirstNamePools(names);
        this.texts = new Set(names.map((name) => name.text));
        this.groups = peoples.map((words) => {
            const own = names.filter((name) => name.peoples.some((people) => words.includes(people)));
            const firstNames = new PublishedFirstNames({ names: own, split, sources }, spelling, {
                pairsWords
            });
            return { words, texts: new Set(own.map((name) => name.text)), firstNames };
        });
        [{ firstNames: this.any }] = this.groups;
        this.keys = this.any.keys;
    }

    isBuiltKey = (key) => this.any.isBuiltKey(key);

    hasSmallPool(style) {
        return isSmallPool(this.pools.getNames(SEX_BY_STYLE[style]));
    }

    /** The peoples' words a first name's parts all belong to: its published name's, or those it was built from. */
    getPeoplesOf(given) {
        return this._groupsOf(given).flatMap((group) => group.words);
    }

    /** A rolled first name's parts, or null when the roll must be tried again (PublishedFirstNames.generate). */
    generate(sex, roll) {
        const { locks, random } = roll;
        if (locks[GIVEN_KEY]) return [locks[GIVEN_KEY]];
        if (!this.any.takesBuiltName(roll)) {
            const pool = this.pools.getNames(sex, { expanded: roll.expanded });
            return pool.length ? [publishedGiven(selectRandom(pool, random))] : null;
        }
        // Chosen: a built name's people is drawn by how many names each has
        const locked = Object.values(locks).filter((part) => this.isBuiltKey(part?.key));
        const able = this._groupsOf(locked).filter(({ firstNames }) => firstNames.canBuild(sex));
        const group = selectWeighted(able, ({ texts }) => texts.size, random);
        return group && group.firstNames.generateBuilt(sex, locks, random);
    }

    generateEdit(given, key, choice) {
        const edited = given.map((part) => (part.key === key ? choice : part));
        return this._firstMade(edited, (firstNames) => firstNames.generateEdit(given, key, choice));
    }

    generateOfKind(sex, choice, random) {
        return this._firstMade([choice], (firstNames) => firstNames.generateOfKind(sex, choice, random));
    }

    /** What the first of the parts' peoples able to make it gives, or null. */
    _firstMade(parts, make) {
        for (const { firstNames } of this._groupsOf(parts)) {
            const made = make(firstNames);
            if (made) return made;
        }
        return null;
    }

    getTabs(result, key, locked, { expanded, own }) {
        let options;
        const ownOnce = () => (options ??= own());
        const byGroup = this.groups
            .map(({ firstNames }) => firstNames.getTabs(result, key, locked, { expanded, own: ownOnce }))
            .filter((tabs) => tabs.length);
        if (!byGroup.length) return [];
        return byGroup[0].map((tab, index) => ({
            ...tab,
            options: uniqueTexts(byGroup.flatMap((t) => t[index].options))
        }));
    }

    /** The published names to pick from for the first name shown, as parts. */
    getPublishedChoices(result, options) {
        return this.pools.getChoices(result, GIVEN_KEY, options).map(publishedGiven);
    }

    /**
     * A built slot's candidates, from the peoples the name's other component belongs to. Peoples may share a text that
     * only one of them can join, so a text may stand here once for each (`uniqueTexts` keeps one that fits).
     */
    getSlotCandidates(result, key) {
        const others = result.parts.filter((part) => this.isBuiltKey(part.key) && part.key !== key);
        return this._groupsOf(others).flatMap(({ firstNames }) => firstNames.getSlotCandidates(result, key));
    }

    /** The first name's text and result fields; `published` when any people of the lineage has the name. */
    formatFirstName(given) {
        const formatted = this.groups.map(({ firstNames }) => firstNames.formatFirstName(given));
        return formatted.find(({ fields }) => fields.published) ?? formatted[0];
    }

    // the peoples all the parts belong to: a published name, or the names a component was cut from; a space to any. A
    // saved part may come from a name the data no longer has, which says nothing of its people
    _groupsOf(parts) {
        const from = parts.flatMap((part) => part.from ?? (part.key === GIVEN_KEY ? [part.text] : []));
        const used = from.filter((text) => this.texts.has(text));
        return this.groups.filter(({ texts }) => used.every((text) => texts.has(text)));
    }
}

/** The parts with each text once, the first that has it. */
export function uniqueTexts(parts) {
    const byText = new Map();
    for (const part of parts) if (!byText.has(part.text)) byText.set(part.text, part);
    return [...byText.values()];
}
