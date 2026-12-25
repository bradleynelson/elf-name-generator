import { METHOD } from "./nameStructure.js?v=4.7.0";
import { SEX, UNISEX } from "./species.js?v=4.7.0";

/** Which published first names a roll or a picker takes for a sex. */
export class FirstNamePools {
    /** @param {{ text: string, sex?: string }[]} given - the first names; no `sex` where no source states one */
    constructor(given) {
        const recorded = (sex) => given.filter((n) => n.sex === sex || n.sex === UNISEX);
        this.unstated = given.filter((n) => !n.sex);
        // the neutral names serve the names saved when more lineages offered unisex
        this.stated = {
            [SEX.FEMALE]: recorded(SEX.FEMALE),
            [SEX.MALE]: recorded(SEX.MALE),
            [SEX.NEUTRAL]: given.filter((n) => !n.sex || n.sex === UNISEX)
        };
        // Chosen: with Wild Magic a name no source states a sex for serves both sexes, and never without it
        this.withUnstated = {
            [SEX.FEMALE]: [...this.stated[SEX.FEMALE], ...this.unstated],
            [SEX.MALE]: [...this.stated[SEX.MALE], ...this.unstated],
            [SEX.NEUTRAL]: this.stated[SEX.NEUTRAL]
        };
    }

    /** @param {{ expanded?: boolean }} [options] - whether Wild Magic is on */
    getNames(sex, { expanded = false } = {}) {
        return (expanded ? this.withUnstated : this.stated)[sex];
    }

    /** The names to pick from for the first name shown under `key`, which is always among them. */
    getChoices({ sex, parts }, key, { expanded = false } = {}) {
        const shown = parts.find((part) => part.key === key && part.method === METHOD.PUBLISHED);
        const isUnstated = this.unstated.some((n) => n.text === shown?.text);
        return this.getNames(sex, { expanded: expanded || isUnstated });
    }
}
