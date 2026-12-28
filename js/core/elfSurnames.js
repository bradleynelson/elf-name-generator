import { takesPublishedFamily, weightByLineage } from "./nameRolls.js?v=4.11.1";
import { mainSpelling, readTable } from "./nameTables.js?v=4.11.1";
import { NAME_STRUCTURE_CONTROL, sameShape, STRUCTURE_CONTROLS } from "./nameEditing.js?v=4.11.1";
import {
    formatSectionText,
    KIND,
    METHOD,
    publishedNamePart,
    publishedPart,
    SECTION,
    slotKey,
    tablePart,
    wholeSection
} from "./nameParts.js?v=4.11.1";
import { generateWithRetries, selectRandom, selectWeighted } from "./random.js?v=4.11.1";
import { SEX } from "./species.js?v=4.11.1";
import { NAME_TYPE } from "./speciesData.js?v=4.11.1";
import { keepsEveryLength } from "./spelling.js?v=4.11.1";
import { sourcesInOrder } from "./splitComponents.js?v=4.11.1";
import { TableSection } from "./TableSection.js?v=4.11.1";

const FAMILY = {
    section: SECTION.FAMILY,
    keyPrefix: "n",
    rolePrefix: "family ",
    shapeKey: "familyShape",
    splitsBySex: false // Chosen: the whole family bears a family name
};

/** Not only table-built names: published and Common-form family names too. */
class TableSurname {
    constructor(data, rules) {
        const { familyNames, commonWords, sourceOrder } = data;
        this.key = WHOLE_FAMILY.key;
        this.familyNames = familyNames;
        this.commonWords = commonWords;
        this.sourceOrder = sourceOrder;
        this.weightOf = weightByLineage(rules.lineage, rules.ownWeight);
        // Chosen: table-built surnames take the first two shapes (a family name is one word).
        const shapes = rules.shapes.slice(0, 2);
        const long = shapes[1].shape;
        this.built = new TableSection(data, rules, FAMILY, { shapes, refusedNames: data.familyTexts });
        this.elvishNames = familyNames.filter((f) => f.form === "elvish");
        this.commonFormShare = measureCommonFormShare(familyNames, rules);
        // A structure change isn't a roll, so don't apply the length preference.
        const rebuild = (_sex, kept, shape, { expanded, random }) =>
            this._buildTable(kept, random, { shape, expanded, keepsLength: keepsEveryLength });
        this.structureControls = {
            [NAME_STRUCTURE_CONTROL.SURNAME]: {
                section: FAMILY,
                words: STRUCTURE_CONTROLS[NAME_STRUCTURE_CONTROL.SURNAME],
                rebuild,
                isOn: (r) => sameShape(r.familyShape, long)
            }
        };
    }

    generate(locks, random, { expanded, reshape }) {
        return this.built.hasSlotIn(Object.keys(locks))
            ? this._buildTable(locks, random, { expanded, reshape })
            : this._build(expanded, random);
    }

    hasOptions(key) {
        return key === this.key || this.built.hasSlotIn([key]);
    }

    candidatesFor(part) {
        return part.key === this.key ? this._publishedParts() : this.built.getOptions(part, SEX.UNISEX);
    }

    generatePartChange(family, key, choice) {
        return key === this.key ? wholeSection(choice) : this.built.generateChange(family, key, choice);
    }

    getSwitchOptions(result, locked, options) {
        if (result.familyShape) return this.built.hasSlotIn(locked) ? [] : this._publishedParts();
        if (locked.has(this.key)) return [];
        const place = { key: slotKey(FAMILY.keyPrefix, 0), slot: KIND.PREFIX, sex: SEX.UNISEX };
        const complete = this._completer(options.expanded);
        return this.built.getCandidates(place, options.expanded).filter((prefix) => complete(prefix) !== null);
    }

    _publishedParts() {
        return this.familyNames.map((f) => publishedFamilyPart(f));
    }

    // Draw first, so the answer varies: the search always finds the same one, so keep it for when every draw fails.
    generateFromPrefix(choice, { expanded = false, random = Math.random }) {
        const locks = { [choice.key]: choice };
        const keepsLength = keepsEveryLength;
        const drawn = generateWithRetries(() =>
            this._buildTable(locks, random, { expanded, reshape: true, keepsLength })
        );
        return drawn ?? this._completer(expanded)(choice);
    }

    // Ask whether any surname shape builds from the prefix, or the picker offers a switch that then fails.
    _completer(expanded) {
        const complete = this.built.completerFor(SEX.UNISEX, expanded);
        return (prefix) => {
            const locks = { [prefix.key]: prefix };
            for (const { shape } of this.built.shapes) {
                const built = complete({ shape, locks });
                if (built) return { ...built, shape };
            }
            return null;
        };
    }

    _build(expanded, random) {
        if (random() < this.commonFormShare) return wholeSection(this._buildCommon(random));
        if (takesPublishedFamily(random)) {
            const house = selectWeighted(this.elvishNames, this.weightOf, random);
            return wholeSection(publishedFamilyPart(house));
        }
        return this._buildTable({}, random, { expanded });
    }

    // Chosen: a surname uses the suffix forms both genders share, as the whole family bears it.
    _buildTable(locks, random, options) {
        return this.built.build(SEX.UNISEX, locks, random, options);
    }

    // Sourced words: each is the first or last word of the published family names the data lists for it.
    _buildCommon(random) {
        const { familyNames, commonWords, sourceOrder, weightOf } = this;
        const a = selectWeighted(commonWords.first, weightOf, random);
        const b = selectWeighted(commonWords.second, weightOf, random);
        if (!a || !b || a.text.toLowerCase() === b.text.toLowerCase()) return null;
        const text = a.text + b.text;
        const published = familyNames.find((f) => f.text.toLowerCase() === text.toLowerCase());
        if (published) return publishedFamilyPart(published);
        const evidence = ({ text, names }) => ({
            text,
            names: names.map((f) => f.text),
            sources: sourcesInOrder(names, sourceOrder)
        });
        return { ...WHOLE_FAMILY, text, method: METHOD.COMPOSED, words: [evidence(a), evidence(b)] };
    }
}

const HOUSE_KEYS = { prefix: slotKey(FAMILY.keyPrefix, 0), suffix: slotKey(FAMILY.keyPrefix, 1) };
const HOUSE_SLOT = { section: SECTION.FAMILY, rolePrefix: "house " };

class HouseSurname {
    constructor({ houseTable, houses }, { surname: { refusedPrefixStart } }) {
        this.key = "house";
        const read = readTable(houseTable);
        this.prefixes = read.prefixes.filter((entry) => !refusedPrefixStart.test(mainSpelling(entry)));
        this.suffixes = read.suffixes;
        this.published = houses;
        // No length control: a house is always a prefix and a suffix.
        this.structureControls = {};
    }

    generate(locks, random) {
        return this._build(locks, random);
    }

    hasOptions(key) {
        return [this.key, HOUSE_KEYS.prefix, HOUSE_KEYS.suffix].includes(key);
    }

    candidatesFor({ key }) {
        if (key === this.key) return this.published.map((h) => publishedHouse(h));
        if (key === HOUSE_KEYS.prefix) return this.prefixes.map((entry) => housePrefix(entry));
        return this.suffixes.map((entry) => houseSuffix(entry));
    }

    generatePartChange(house, key, choice) {
        if (key === this.key) return wholeSection(choice);
        return this._build({ ...Object.fromEntries(house.parts.map((p) => [p.key, p])), [key]: choice });
    }

    getSwitchOptions(result, locked) {
        if (result.parts.some((p) => p.key === this.key)) {
            const prefixes = this.prefixes.map((entry) => housePrefix(entry));
            return locked.has(this.key) ? [] : prefixes;
        }
        const published = this.published.map((h) => publishedHouse(h));
        const hasLock = locked.has(HOUSE_KEYS.prefix) || locked.has(HOUSE_KEYS.suffix);
        return hasLock ? [] : published;
    }

    generateFromPrefix(choice, { random = Math.random }) {
        return this._build({ [HOUSE_KEYS.prefix]: choice }, random);
    }

    // A built house's meaning reads as one phrase, so carry it on the suffix (`wordMeaning`).
    _build(locks, random) {
        const lockedPrefix = locks[HOUSE_KEYS.prefix];
        const lockedSuffix = locks[HOUSE_KEYS.suffix];
        if (!lockedPrefix && !lockedSuffix && takesPublishedFamily(random) && this.published.length) {
            return wholeSection(publishedHouse(selectRandom(this.published, random)));
        }
        const prefix = lockedPrefix || housePrefix(selectRandom(this.prefixes, random));
        const suffix = lockedSuffix || houseSuffix(selectRandom(this.suffixes, random));
        const parts = [
            { ...prefix, wordMeaning: undefined },
            { ...suffix, wordMeaning: joinHouseMeaning(prefix.meaning, suffix.meaning) }
        ];
        return { text: formatSectionText(parts), parts };
    }
}

const houseComponent = (key, kind, entry) => tablePart(entry, mainSpelling(entry), key, kind, HOUSE_SLOT);
const housePrefix = (entry) => houseComponent(HOUSE_KEYS.prefix, KIND.PREFIX, entry);
const houseSuffix = (entry) => houseComponent(HOUSE_KEYS.suffix, KIND.SUFFIX, entry);
const publishedHouse = (h) => publishedPart(h, "house", "house", SECTION.FAMILY);
// "Blood of the" + "The forgotten ways" reads "Blood of the forgotten ways"
const joinHouseMeaning = (prefix, suffix) => {
    const rest = /\bthe$/i.test(prefix) ? suffix.replace(/^the\s+/i, "") : suffix;
    return `${prefix} ${rest.charAt(0).toLowerCase()}${rest.slice(1)}`;
};

const WHOLE_FAMILY = { key: "family", role: "family name", section: SECTION.FAMILY, kind: KIND.WHOLE };
const publishedFamilyPart = (f) =>
    // form: "elvish" or "common" (already English, like Morninglight). Sourced: a translation published with the name
    // (PHB: Galanodel = Moonwhisper); other names have none
    f && publishedNamePart(f, WHOLE_FAMILY.key, WHOLE_FAMILY.role, SECTION.FAMILY);

// Inferred from the published family names: the lineage's share of Common-form names (all of them for any surface elf).
// Chosen: a lineage no family name is tied to gets none.
function measureCommonFormShare(familyNames, { lineage, standsForAny }) {
    const names = standsForAny ? familyNames : familyNames.filter((f) => f.lineages.includes(lineage));
    return names.length ? Math.round((names.filter((f) => f.form === "common").length / names.length) * 100) / 100 : 0;
}

const SURNAMES = { [NAME_TYPE.GIVEN]: TableSurname, [NAME_TYPE.HOUSE]: HouseSurname };

export const createSurname = (data, rules) => new SURNAMES[rules.surname.builtFrom](data, rules);
