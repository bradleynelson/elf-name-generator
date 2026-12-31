import { METHOD } from "./nameParts.js?v=4.12.2";
import { SEX } from "./species.js?v=4.12.2";

export class FirstNamePools {
    /** @param {{ text: string, sex?: string }[]} given - the first names; no `sex` where no source states one */
    constructor(given) {
        const recorded = (sex) => given.filter((n) => n.sex === sex || n.sex === SEX.UNISEX);
        this.unstated = given.filter((n) => !n.sex);
        // Keep the unisex names: they serve names saved when more lineages offered them.
        this.stated = {
            [SEX.FEMALE]: recorded(SEX.FEMALE),
            [SEX.MALE]: recorded(SEX.MALE),
            [SEX.UNISEX]: given.filter((n) => !n.sex || n.sex === SEX.UNISEX)
        };
        // Chosen: with Wild Magic a name no source states a sex for serves both sexes, and never without it
        const onlyWithIt = this.unstated.map((n) => ({ ...n, needsWildMagic: true }));
        this.withUnstated = {
            [SEX.FEMALE]: [...this.stated[SEX.FEMALE], ...onlyWithIt],
            [SEX.MALE]: [...this.stated[SEX.MALE], ...onlyWithIt],
            [SEX.UNISEX]: this.stated[SEX.UNISEX]
        };
    }

    /** @param {{ expanded?: boolean }} [options] - whether Wild Magic is on */
    getNames(sex, { expanded = false } = {}) {
        return (expanded ? this.withUnstated : this.stated)[sex];
    }

    /** Always includes the name shown, even one only Wild Magic offers when that is now off. */
    getChoices({ sex, parts }, key, { expanded = false } = {}) {
        const shown = parts.find((part) => part.key === key && part.method === METHOD.PUBLISHED);
        const isUnstated = this.unstated.some((n) => n.text === shown?.text);
        return this.getNames(sex, { expanded: expanded || isUnstated });
    }
}
