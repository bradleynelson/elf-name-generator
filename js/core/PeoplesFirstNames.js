import { FirstNamePools } from "./FirstNamePools.js?v=4.13.0";
import { GIVEN_KEY, publishedGiven, FirstNames } from "./FirstNames.js?v=4.13.0";
import { createPublishedLookup, isSmallPool } from "./nameRolls.js?v=4.13.0";
import { METHOD } from "./nameParts.js?v=4.13.0";
import { selectRandom, selectWeighted } from "./random.js?v=4.13.0";
import { SEX_BY_STYLE } from "./species.js?v=4.13.0";

/**
 * The first names of a lineage of several peoples, used just as FirstNames is for one. Draw and offer every published
 * name of the lineage, but never mix peoples in a built one.
 */
export class PeoplesFirstNames {
    /**
     * @param {{ names: Object[], split: Object, sources: Object[] }} data - the lineage's first names, each text once
     * @param {{ peoples: string[][], spelling?: import("./spelling.js?v=4.13.0").SpellingRules, pairsWords?: boolean }}
     *   rules - `peoples`: the words of the peoples a built name may be made from, those in one list counting as one
     *   people; `spelling` and `pairsWords` as FirstNames takes them
     */
    constructor({ names, split, sources }, { peoples, spelling, pairsWords }) {
        this.pools = new FirstNamePools(names);
        this.findPublished = createPublishedLookup(names);
        this.texts = new Set(names.map((name) => name.text));
        this.groups = peoples.map((words) => {
            const own = names.filter((name) => name.peoples.some((people) => words.includes(people)));
            const firstNames = new FirstNames({ names: own, split, sources }, { spelling, pairsWords });
            return { words, texts: new Set(own.map((name) => name.text)), firstNames };
        });
        [{ firstNames: this.any }] = this.groups;
        this.keys = this.any.keys;
    }

    isBuiltKey = (key) => this.any.isBuiltKey(key);

    hasSmallPool(style) {
        return isSmallPool(this.pools.getNames(SEX_BY_STYLE[style]));
    }

    getPeoplesOf(given) {
        return this._groupsOf(given).flatMap((group) => group.words);
    }

    generate(sex, roll) {
        const { locks, random } = roll;
        if (locks[GIVEN_KEY]) return [locks[GIVEN_KEY]];
        if (!this.any.takesBuiltName(roll)) {
            const pool = this.pools.getNames(sex, { expanded: roll.expanded });
            return pool.length ? [publishedGiven(selectRandom(pool, random))] : null;
        }
        // Chosen: a built name's people is drawn by how many names each has
        const locked = Object.values(locks).filter((part) => this.isBuiltKey(part.key));
        const able = this._groupsOf(locked).filter(({ firstNames }) => firstNames.canBuild(sex));
        const group = selectWeighted(able, ({ texts }) => texts.size, random);
        return group && group.firstNames.generateBuilt(sex, roll);
    }

    generateChange(given, key, choice) {
        if (key === GIVEN_KEY) return [choice];
        const edited = given.map((part) => (part.key === key ? choice : part));
        return this._firstMade(edited, (firstNames) => firstNames.generateChange(given, key, choice));
    }

    generateOfKind(sex, choice, options) {
        return this._firstMade([choice], (firstNames) => firstNames.generateOfKind(sex, choice, options));
    }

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

    getOpenings(sex, options) {
        return uniqueTexts(this.groups.flatMap(({ firstNames }) => firstNames.getOpenings(sex, options)));
    }

    getPublishedChoices(result, options) {
        return this.pools.getChoices(result, GIVEN_KEY, options).map(publishedGiven);
    }

    /**
     * Take candidates only from the peoples the name's other component belongs to. Peoples may share a text that only
     * one of them can join, so keep one for each here (`uniqueTexts` keeps one that fits).
     */
    getSlotCandidates(result, key, options) {
        const others = result.parts.filter((part) => this.isBuiltKey(part.key) && part.key !== key);
        return this._groupsOf(others).flatMap(({ firstNames }) => firstNames.getSlotCandidates(result, key, options));
    }

    formatFirstName(given) {
        const { text, fields } = this.any.formatFirstName(given);
        const isPublished = given[0].method === METHOD.PUBLISHED;
        return { text, fields: isPublished ? fields : { ...fields, ...this.findPublished(text) } };
    }

    // Skip a text the data no longer has: a saved part may come from one, and it says nothing of its people. A space
    // belongs to any.
    _groupsOf(parts) {
        const from = parts.flatMap((part) => part.from ?? [part.text]);
        const used = from.filter((text) => this.texts.has(text));
        return this.groups.filter(({ texts }) => used.every((text) => texts.has(text)));
    }
}

export function uniqueTexts(parts) {
    const byText = new Map();
    for (const part of parts) if (!byText.has(part.text)) byText.set(part.text, part);
    return [...byText.values()];
}
