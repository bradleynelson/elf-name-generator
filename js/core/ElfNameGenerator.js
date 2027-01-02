import { createSurname } from "./elfSurnames.js?v=4.13.0";
import { createPublishedLookup, filterPartOptions, generateName } from "./nameRolls.js?v=4.13.0";
import { readTable, tableTextsOf } from "./nameTables.js?v=4.13.0";
import {
    generateWithPart,
    getChangedShape,
    getKeptParts,
    getKindTabs,
    getOfferedStructureControls,
    NAME_STRUCTURE_CONTROL,
    PART_KIND,
    sameShape,
    STRUCTURE_CONTROLS
} from "./nameEditing.js?v=4.13.0";
import { KIND, SECTION, sectionsOf, wholeSection } from "./nameParts.js?v=4.13.0";
import { generateWithRetries, RecentNames } from "./random.js?v=4.13.0";
import { SEX_BY_STYLE } from "./species.js?v=4.13.0";
import { NAME_TYPE } from "./speciesData.js?v=4.13.0";
import { keepsEveryLength } from "./spelling.js?v=4.13.0";
import { SplitComponents } from "./splitComponents.js?v=4.13.0";
import { plainWord, TableSection } from "./TableSection.js?v=4.13.0";

const PERSONAL = { section: SECTION.GIVEN, rolePrefix: "", shapeKey: "shape", splitsBySex: true };
// The surface lineages read the same copy of the data (generators.js), so build what comes from it once and share it.
const NAMES_READ = new WeakMap();
const readNamesOnce = (data) => {
    if (!NAMES_READ.has(data)) NAMES_READ.set(data, readNames(data));
    return NAMES_READ.get(data);
};

function readNames({ names, tables, words, split, sources }) {
    const table = tables.find((t) => t.type === NAME_TYPE.GIVEN);
    if (!table?.prefixes?.length || !table.suffixes?.length) {
        throw new Error("Elf name data is missing the name tables");
    }
    const read = readTable(table);
    const publishedNames = names.filter((n) => n.type === NAME_TYPE.GIVEN);
    const familyNames = names.filter((n) => n.type === NAME_TYPE.FAMILY);
    const tableTexts = tableTextsOf(read);
    const textsOf = (use) => words.filter((w) => w.use === use).map((w) => w.text);
    return {
        tables: read,
        familyNames,
        splits: {
            [SECTION.GIVEN]: new SplitComponents(split.given, { names: publishedNames, tableTexts, sources }),
            [SECTION.FAMILY]: new SplitComponents(split.family, { names: familyNames, tableTexts, sources })
        },
        words,
        sources,
        // Sourced (FOR2 p97-98): no deity-like name or common word as a first name, for the lineages the data lists
        // them for. Chosen: apostrophes ignored
        forbidden: textsOf("forbidden"),
        glossary: new Set(textsOf("glossary").map(plainWord)),
        findPublished: createPublishedLookup(publishedNames),
        familyTexts: new Set(familyNames.map((f) => f.text.toLowerCase())),
        houseTable: tables.find((t) => t.type === NAME_TYPE.HOUSE),
        houses: names.filter((n) => n.type === NAME_TYPE.HOUSE)
    };
}

/**
 * Elf names (a NameGenerator, generators.js), one generator per lineage. Take meanings only from the lineage's own name
 * tables (its rule set's share of the data).
 */
export class ElfNameGenerator {
    /**
     * @param {Object} data - the lineage's share of the species data (generators.js)
     * @param {import("./elfLineages.js?v=4.13.0").ElfLineageRules} rules
     */
    constructor(data, rules) {
        const read = readNamesOnce(data);
        this.rules = rules;
        this.findPublished = read.findPublished;
        this.firstName = new TableSection(read, rules, { ...PERSONAL, keyPrefix: rules.givenKeys });
        this.surname = createSurname(read, rules);
        this.names = namesFor(rules.shapes, rules.compoundShape);
        // The controls are shown in this key order.
        this.structureControls = {
            ...firstNameControlsOf(this.firstName, this.names),
            ...this.surname.structureControls
        };
        this.recent = new RecentNames();
    }

    generate({ style = "unisex", expanded = false, reshape = false, locks = {}, random = Math.random } = {}) {
        const { key } = this.surname;
        const sex = SEX_BY_STYLE[style];
        if (!sex) throw new Error(`Could not make ${this.rules.nameLabel} without a gender. Choose one.`);
        return generateName(
            () => {
                const personal = this.firstName.build(sex, locks, random, { expanded, reshape });
                const family = locks[key]
                    ? wholeSection(locks[key])
                    : this.surname.generate(locks, random, { expanded, reshape });
                return personal && family ? this._assemble(personal, family, sex) : null;
            },
            this.recent,
            this.rules.nameLabel
        );
    }

    optionsFor(result, key, options = {}) {
        const part = result.parts.find((p) => p.key === key);
        const hasOptions = this.firstName.hasSlotIn([key]) || this.surname.hasOptions(key);
        return part && hasOptions
            ? filterPartOptions(this, result, key, this._candidatesFor(part, result, options))
            : [];
    }

    generatePartChange(result, key, choice) {
        return generateWithPart(result, key, choice, () => {
            const { given, family } = sectionsOf(result);
            if (!this.firstName.hasSlotIn([key])) {
                const changed = this.surname.generatePartChange(family, key, choice);
                return changed && this._assemble(given, changed, result.sex);
            }
            const changed = this.firstName.generateChange(given, key, choice);
            return changed && this._assemble(changed, family, result.sex);
        });
    }

    getStructureControls = getOfferedStructureControls;

    generateStructureChange(result, control, options = {}) {
        const { locked = new Set(), expanded = false, random = Math.random } = options;
        const spec = this.structureControls[control];
        if (!spec) return null;
        const { section } = spec;
        const shape = getChangedShape(control, result[section.shapeKey], locked, section.keyPrefix, this.names);
        if (!shape) return null;
        const kept = getKeptParts(result.parts, section.keyPrefix);
        const built = generateWithRetries(() => spec.rebuild(result.sex, kept, shape, { expanded, random }));
        if (!built) return null;
        const sections = { ...sectionsOf(result), [section.section]: { text: built.text, parts: built.parts, shape } };
        return this._assemble(sections.given, sections.family, result.sex);
    }

    getPartTabs(result, key, locked = new Set(), options = {}) {
        const part = result.parts.find((p) => p.key === key);
        if (part?.section !== SECTION.FAMILY) return [];
        const own = this.optionsFor(result, key, options);
        const current = part.kind === KIND.WHOLE ? PART_KIND.PUBLISHED : PART_KIND.CONSTRUCTED;
        return getKindTabs(current, own, () => this.surname.getSwitchOptions(result, locked, options));
    }

    getOpenChoices(result, key, options) {
        const { given, family } = sectionsOf(result);
        return this.firstName.hasSlotIn([key])
            ? this.firstName.getOpenChoices(given, key, result.sex, options)
            : this.surname.getOpenChoices(family, key, options);
    }

    generateKindChange(result, key, choice, options = {}) {
        const { expanded = false, random = Math.random, locked = new Set() } = options;
        const { given, family } = sectionsOf(result);
        const { sex } = result;
        if (this.firstName.hasSlotIn([key])) {
            const changed = this.firstName.generateFrom(choice, given, sex, { expanded, random, locked });
            return changed && this._assemble(changed, family, sex);
        }
        const changed =
            choice.key === this.surname.key
                ? wholeSection(choice)
                : this.surname.generateFrom(choice, family, { expanded, random, locked });
        return changed && this._assemble(given, changed, sex);
    }

    _candidatesFor(part, result, options) {
        return this.firstName.hasSlotIn([part.key])
            ? this.firstName.getOptions(part, result.sex, options)
            : this.surname.candidatesFor(part, sectionsOf(result).family, options);
    }

    _assemble(personal, family, sex) {
        const parts = [...personal.parts, ...family.parts];
        return {
            name: `${personal.text} ${family.text}`,
            sex,
            subrace: this.rules.lineage,
            ...(personal.shape ? { shape: personal.shape } : {}),
            ...(family.shape ? { familyShape: family.shape } : {}),
            parts,
            ...this.findPublished(personal.text)
        };
    }
}

const namesFor = (shapes, compound) => ({
    short: shapes[0].shape,
    long: shapes[1].shape,
    compound: shapes[compound].shape
});
// A structure change isn't a roll, so don't apply the length preference.
const firstNameControlsOf = (firstName, names) => {
    const { section } = firstName;
    const rebuild = (sex, kept, shape, { expanded, random }) =>
        firstName.build(sex, kept, random, { shape, expanded, keepsLength: keepsEveryLength });
    return {
        [NAME_STRUCTURE_CONTROL.FIRST_NAME]: {
            section,
            words: STRUCTURE_CONTROLS[NAME_STRUCTURE_CONTROL.FIRST_NAME],
            rebuild,
            isOn: (r) => sameShape(r.shape, names.long)
        },
        [NAME_STRUCTURE_CONTROL.COMPOUND_NAME]: {
            section,
            words: STRUCTURE_CONTROLS[NAME_STRUCTURE_CONTROL.COMPOUND_NAME],
            rebuild,
            isOn: (r) => sameShape(r.shape, names.compound)
        }
    };
};
