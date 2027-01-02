import { measureEnglishShare, takesPublishedFamily, weightByLineage } from "./nameRolls.js?v=4.13.0";
import { mainSpelling, readTable } from "./nameTables.js?v=4.13.0";
import { NAME_STRUCTURE_CONTROL, sameShape, STRUCTURE_CONTROLS } from "./nameEditing.js?v=4.13.0";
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
} from "./nameParts.js?v=4.13.0";
import { generateWithRetries, selectRandom, selectWeighted } from "./random.js?v=4.13.0";
import { RejoinedWordsBuilder } from "./RejoinedWordsBuilder.js?v=4.13.0";
import { SEX } from "./species.js?v=4.13.0";
import { NAME_TYPE } from "./speciesData.js?v=4.13.0";
import { hasTripleLetter, keepsEveryLength } from "./spelling.js?v=4.13.0";
import { TableSection } from "./TableSection.js?v=4.13.0";

const FAMILY = {
    section: SECTION.FAMILY,
    keyPrefix: "n",
    rolePrefix: "family ",
    shapeKey: "familyShape",
    splitsBySex: false // Chosen: the whole family bears a family name
};

const ENGLISH_WORDS = { keyPrefix: "w", section: SECTION.FAMILY, rolePrefix: "family " };

/** Not only table-built names: published family names and pairs of English words too. */
class TableSurname {
    constructor(data, rules) {
        const { familyNames, words, sources } = data;
        this.key = WHOLE_FAMILY.key;
        this.familyNames = familyNames;
        this.weightOf = weightByLineage(rules.lineage, rules.ownWeight);
        this.pairs = new RejoinedWordsBuilder({ words, published: familyNames, sources }, ENGLISH_WORDS, {
            weightOf: this.weightOf
        });
        // Chosen: table-built surnames take the first two shapes (a family name is one word).
        const shapes = rules.shapes.slice(0, 2);
        const long = shapes[1].shape;
        this.built = new TableSection(data, rules, FAMILY, { shapes, refusedNames: data.familyTexts });
        this.elvishNames = familyNames.filter((f) => f.form === "elvish");
        this.englishNames = familyNames.filter((f) => f.form === "common");
        this.englishShare = measureEnglishShare(namesOfLineage(familyNames, rules));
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
        if (this.pairs.hasKeyIn(Object.keys(locks))) return this._pair(locks, random, { expanded });
        return this.built.hasSlotIn(Object.keys(locks))
            ? this._buildTable(locks, random, { expanded, reshape })
            : this._build(expanded, random);
    }

    hasOptions(key) {
        return key === this.key || this.pairs.isOwnKey(key) || this.built.hasSlotIn([key]);
    }

    candidatesFor(part, family, { expanded } = {}) {
        if (part.key === this.key) return this._publishedParts();
        if (!this.pairs.isOwnKey(part.key)) return this.built.getOptions(part, SEX.UNISEX, { expanded });
        return this.pairs.getCandidates(family.parts, part.key, { expanded });
    }

    generatePartChange(family, key, choice) {
        if (key === this.key) return wholeSection(choice);
        return this.pairs.isOwnKey(key)
            ? pairSection(this.pairs.generateChange(family.parts, key, choice))
            : this.built.generateChange(family, key, choice);
    }

    getSwitchOptions(result, locked, options) {
        const isPublished = result.parts.some((part) => part.key === this.key);
        if (!isPublished) return [...locked].some((key) => this.hasOptions(key)) ? [] : this._publishedParts();
        return locked.has(this.key) ? [] : this.getOpenings(options);
    }

    getOpenings({ expanded }) {
        const place = { key: slotKey(FAMILY.keyPrefix, 0), slot: KIND.PREFIX, sex: SEX.UNISEX };
        const complete = this._completer(expanded);
        const words = expanded ? this.pairs.getOpenings() : [];
        const english = new Set(words.map(({ text }) => text));
        // An Elvish name can open with an English word (Mistrivvin); offer the word once.
        const prefixes = this.built
            .getCandidates(place, expanded)
            .filter((prefix) => !english.has(prefix.text) && complete(prefix) !== null);
        return [...prefixes, ...words];
    }

    _publishedParts() {
        return this.familyNames.map((f) => publishedFamilyPart(f));
    }

    getOpenChoices(family, key, { expanded, locked }) {
        const isOpening = key === slotKey(FAMILY.keyPrefix, 0) || this.pairs.isOwnKey(key);
        return isOpening && !locked.size
            ? this.getOpenings({ expanded })
            : this.built.getOpenChoices(family, key, SEX.UNISEX, { expanded, locked });
    }

    /** `family`: the surname now; a built one keeps what comes before the choice, and its shape when it can. */
    generateFrom(choice, family, { expanded, random, locked }) {
        const locks = { [choice.key]: choice };
        if (this.pairs.isOwnKey(choice.key)) return generateWithRetries(() => this._pair(locks, random, { expanded }));
        const changed =
            this.built.hasSlotIn([family.parts[0].key]) &&
            this.built.generateFrom(choice, family, SEX.UNISEX, { expanded, random, locked });
        if (changed) return changed;
        const mixes = expanded || choice.method === METHOD.SPLIT;
        // Draw first, so the answer varies: the search always finds the same one, so keep it for when every draw fails.
        const drawn = generateWithRetries(() =>
            this._buildTable(locks, random, { expanded: mixes, reshape: true, keepsLength: keepsEveryLength })
        );
        return drawn ?? this._completer(mixes)(choice);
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

    // Retry a failed surname here: it must not redraw English or Elvish, which would skew how common each is.
    _build(expanded, random) {
        if (random() < this.englishShare) {
            // Chosen: only Wild Magic pairs words, since no book gives the words as pieces
            return expanded
                ? generateWithRetries(() => this._pair({}, random, { expanded }))
                : wholeSection(publishedFamilyPart(selectWeighted(this.englishNames, this.weightOf, random)));
        }
        if (takesPublishedFamily(random)) {
            const house = selectWeighted(this.elvishNames, this.weightOf, random);
            return wholeSection(publishedFamilyPart(house));
        }
        return generateWithRetries(() => this._buildTable({}, random, { expanded }));
    }

    // Chosen: a surname uses the suffix forms both genders share, as the whole family bears it.
    _buildTable(locks, random, options) {
        return this.built.build(SEX.UNISEX, locks, random, options);
    }

    _pair(locks, random, { expanded }) {
        return pairSection(this.pairs.generate({ locks, random, expanded }));
    }
}

const pairSection = (parts) => parts && { text: formatSectionText(parts), parts };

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
        if (key === HOUSE_KEYS.prefix) return this.getOpenings();
        return this.suffixes.map((entry) => houseSuffix(entry));
    }

    generatePartChange(house, key, choice) {
        if (key === this.key) return wholeSection(choice);
        const [prefix, suffix] = house.parts.map((part) => (part.key === key ? choice : part));
        return joinHouse(prefix, suffix);
    }

    getSwitchOptions(result, locked) {
        if (result.parts.some((p) => p.key === this.key)) {
            return locked.has(this.key) ? [] : this.getOpenings();
        }
        const published = this.published.map((h) => publishedHouse(h));
        const hasLock = locked.has(HOUSE_KEYS.prefix) || locked.has(HOUSE_KEYS.suffix);
        return hasLock ? [] : published;
    }

    getOpenings = () => this.prefixes.map((entry) => housePrefix(entry));

    getOpenChoices = () => this.getOpenings();

    generateFrom(choice, _house, { random }) {
        return this._build({ [HOUSE_KEYS.prefix]: choice }, random);
    }

    _build(locks, random) {
        const lockedPrefix = locks[HOUSE_KEYS.prefix];
        const lockedSuffix = locks[HOUSE_KEYS.suffix];
        if (!lockedPrefix && !lockedSuffix && takesPublishedFamily(random) && this.published.length) {
            return wholeSection(publishedHouse(selectRandom(this.published, random)));
        }
        const prefixes = lockedSuffix
            ? this.prefixes.filter((entry) => joinsCleanly(mainSpelling(entry), lockedSuffix.text))
            : this.prefixes;
        const prefix = lockedPrefix || housePrefix(selectRandom(prefixes, random));
        const suffixes = this.suffixes.filter((entry) => joinsCleanly(prefix.text, mainSpelling(entry)));
        return joinHouse(prefix, lockedSuffix || houseSuffix(selectRandom(suffixes, random)));
    }
}

const joinsCleanly = (prefix, suffix) => !hasTripleLetter(prefix + suffix);

// A built house's meaning reads as one phrase, so carry it on the suffix (`wordMeaning`).
function joinHouse(prefix, suffix) {
    if (!joinsCleanly(prefix.text, suffix.text)) return null;
    const parts = [
        { ...prefix, wordMeaning: undefined },
        { ...suffix, wordMeaning: joinHouseMeaning(prefix.meaning, suffix.meaning) }
    ];
    return { text: formatSectionText(parts), parts };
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

const namesOfLineage = (familyNames, { lineage, standsForAny }) =>
    standsForAny ? familyNames : familyNames.filter((f) => f.lineages.includes(lineage));

const SURNAMES = { [NAME_TYPE.GIVEN]: TableSurname, [NAME_TYPE.HOUSE]: HouseSurname };

export const createSurname = (data, rules) => new SURNAMES[rules.surname.builtFrom](data, rules);
