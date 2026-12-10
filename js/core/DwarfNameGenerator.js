import {
    createFirstNameCompleter,
    generateBuiltName,
    generateFirstNameOfKind,
    getFirstNameTabs
} from "./builtNames.js?v=4.5.1";
import { generateEditedName } from "./joiningLetters.js?v=4.5.1";
import { RecentNames, selectRandom, selectWeighted } from "./random.js?v=4.5.1";
import {
    createPublishedLookup,
    getPartOptions,
    generateName,
    isSmallPool,
    weightByLineage
} from "./nameRolls.js?v=4.5.1";
import { keepsEveryLength, keepsLengthOnRoll, validateBuiltName } from "./spelling.js?v=4.5.1";
import { SplitComponents } from "./splitComponents.js?v=4.5.1";
import { SEX, SEX_BY_STYLE, UNISEX } from "./species.js?v=4.5.1";
import { NAME_TYPE } from "./speciesData.js?v=4.5.1";
import { filterEntriesFor, formsFor, readTable, tableTextsOf } from "./nameTables.js?v=4.5.1";
import {
    formatSectionText,
    generateWithPart,
    getOfferedStructureControls,
    GIVEN_SLOT,
    KIND,
    METHOD,
    NAME_STRUCTURE_CONTROL,
    publishedPart,
    SECTION,
    slotKey,
    slotPart,
    structurePart,
    tablePart
} from "./nameStructure.js?v=4.5.1";

const GIVEN_KEY = "given";
const CLAN_KEY = "clan";
const SLOTS = "g";
const PREFIX_KEY = slotKey(SLOTS, 0);
const SUFFIX_KEY = slotKey(SLOTS, 1);
// Sourced: one prefix plus one suffix (Races of Stone pp26-27; Dragon #281 p46)
const BUILT_SHAPE = [KIND.PREFIX, KIND.SUFFIX];
const BUILT_SECTION = { ...GIVEN_SLOT, keyPrefix: SLOTS };
// Sourced: an awkward join takes one of these letters (Races of Stone p26; PHBR6 lists the consonants only).
// Chosen: only where the consonants never meet inside a published name of the lineage's pool.
const JOINING_LETTERS = ["a", "b", "d", "f", "g", "i", "k", "m", "t", "v", "z"];
const JOINING_LETTER_BASIS = "Races of Stone (3.5e)";
// Chosen: where the setting allows built names, the share of rolls that build a new first name; the rest stay published (dwarves reuse names, 5e PHB p16).
const BUILT_NAME_SHARE = 0.5;
// Chosen: the share of rolls with a name phrase, as drow's two-part personal names (10 of 100).
const PHRASE_SHARE = 0.1;
// Chosen: when a lineage may carry more than one phrase form, the chance of each further one.
const EXTRA_PHRASE_SHARE = 0.5;

// Sourced forms (FR11 p2; Dragon #281 p46): `connector`, the words before the part; `use`, the kind of word the part is
// (none: a first name of the lineage). Chosen: `tab`, one word naming the form in the part picker.
const PHRASE_FORMS = {
    // Sourced: "Than" and the father's name (Dragon #281 p46). Chosen: `parentSex` rules out only names recorded with
    // the other sex, so a unisex name or one with no recorded sex may be a father's
    than: { key: "parent", role: "parent's name", tab: "Than", connector: () => ["Than"], parentSex: SEX.MALE },
    qualifier: { key: "qualifier", role: "personal qualifier", tab: "Epithet", connector: () => [], use: "qualifier" },
    parentage: {
        key: "parent",
        role: "parent's name",
        tab: "Parent",
        // Sourced: females usually say "daul of" (daughter of; FR11 p2)
        connector: (sex) => [",", sex === SEX.FEMALE ? "daul of" : "son of"]
    },
    blood: { key: "ancestor", role: "ancestor's name", tab: "Ancestor", connector: () => [",", "blood of"] },
    // Sourced: "of" a place or kingdom, last of the forms (FR11 p2: "of the Firecaverns of the Deep Realm")
    place: { key: "place", role: "place", tab: "Place", connector: () => [",", "of"], use: "place" }
};
// a qualifier and "Than" come before the clan, the rest after it (FR11 p2's example)
const BEFORE_CLAN = ["than", "qualifier"];
const AFTER_CLAN = ["parentage", "blood", "place"];
const ALL_FORMS = [...BEFORE_CLAN, ...AFTER_CLAN];
// one + / - on each side of the clan, so a phrase is added where it stays
const STRUCTURE_CONTROLS = {
    [NAME_STRUCTURE_CONTROL.OPTIONAL_PART_BEFORE_FAMILY]: {
        forms: BEFORE_CLAN,
        isOn: (r) => r.parts.some((p) => BEFORE_CLAN.includes(p.phrase)),
        words: {
            analytics: "name_phrase_before_clan",
            addLabel: "Add a name phrase before the clan",
            removeLabel: "Remove the name phrase before the clan"
        }
    },
    [NAME_STRUCTURE_CONTROL.OPTIONAL_PART]: {
        forms: AFTER_CLAN,
        isOn: (r) => r.parts.some((p) => AFTER_CLAN.includes(p.phrase)),
        words: {
            analytics: "name_phrase",
            addLabel: "Add a name phrase after the clan",
            removeLabel: "Remove the name phrase after the clan"
        }
    }
};

/**
 * Dwarf names (a NameGenerator, generators.js) for one lineage. Everything that differs between lineages comes from
 * `rules` (dwarfLineages.js) and the data the rule set reads; this class never asks which lineage it serves.
 * A name is one first name, a clan unless the lineage has none, and sometimes a name phrase.
 */
export class DwarfNameGenerator {
    /** @param {import("./dwarfLineages.js?v=4.5.1").LineageRules} rules */
    constructor({ names, tables, words, split, sources }, rules) {
        if (!rules) throw new Error("A dwarf generator needs its lineage description");
        this.rules = rules;
        this.given = names.filter((n) => n.type === NAME_TYPE.GIVEN);
        this.clans = names.filter((n) => n.type === NAME_TYPE.FAMILY);
        const table = tables.find((t) => t.type === NAME_TYPE.GIVEN);
        this.table = table ? readTable(table) : { prefixes: [], suffixes: [] };
        // Sourced: the suffix gives the sex (Races of Stone Tables 1-2, 1-3); the gray dwarf table prints none, so every
        // suffix serves both (Dragon #281 p46)
        this.entries = Object.fromEntries(
            rules.sexes.map((sex) => [
                sex,
                {
                    [KIND.PREFIX]: filterEntriesFor(this.table.prefixes, sex),
                    [KIND.SUFFIX]: filterEntriesFor(this.table.suffixes, sex)
                }
            ])
        );
        this.words = words;
        const tableTexts = tableTextsOf(this.table);
        this.split = new SplitComponents(split.given, { names: this.given, tableTexts, sources });
        this.joinRules = {
            letters: JOINING_LETTERS,
            basis: JOINING_LETTER_BASIS,
            clusters: this.split.clusters,
            keyPrefix: SLOTS,
            section: SECTION.GIVEN
        };
        this.findPublished = createPublishedLookup(this.given);
        this.weightOf = weightByLineage(rules.lineage, rules.ownWeight);
        this.structureControls = STRUCTURE_CONTROLS;
        this.recent = new RecentNames();
    }

    /** Whether the published names for this style are few enough that they repeat often. */
    hasSmallPool(style) {
        return isSmallPool(this._givenPool(SEX_BY_STYLE[style]));
    }

    generate({ style, expanded = false, locks = {}, random = Math.random } = {}) {
        const sex = SEX_BY_STYLE[style];
        this._checkLocks(sex, locks);
        return generateName(
            () => {
                const given = this._rollGiven(sex, locks, expanded, random);
                if (!given) return null;
                const clan = this.rules.hasFamily ? locks[CLAN_KEY] || this._clanPart(random) : null;
                const phrases = this._rollPhrases(locks, random);
                return phrases && this._assemble({ given, clan, phrases, sex });
            },
            this.recent,
            "a dwarf name"
        );
    }

    generatePartChange(result, key, choice) {
        return generateWithPart(result, key, choice, () => {
            const sections = dwarfPartsOf(result);
            if (key === CLAN_KEY) return sections.clan ? this._assemble({ ...sections, clan: choice }) : null;
            if (key === GIVEN_KEY) return this._assemble({ ...sections, given: [choice] });
            if (key === PREFIX_KEY || key === SUFFIX_KEY) {
                const built = generateEditedName(sections.given, key, choice, this.joinRules, this.rules.spelling);
                return built && this._assemble({ ...sections, given: built });
            }
            const phrases = sections.phrases.map((p) => (p.key === key ? { ...choice, phrase: p.phrase } : p));
            return this._assemble({ ...sections, phrases });
        });
    }

    optionsFor = getPartOptions;

    getPartTabs(result, key, locked = new Set(), options = {}) {
        const part = result.parts.find((p) => p.key === key);
        return part?.phrase
            ? this._phraseTabs(result, part, locked)
            : this._firstNameTabs(result, key, locked, options);
    }

    // a phrase or a first name of the other kind fills the part's place; the other parts stay
    generateKindChange(result, key, choice, { expanded, random = Math.random } = {}) {
        const sections = dwarfPartsOf(result);
        if (choice.phrase) {
            return this._assemble({ ...sections, phrases: sections.phrases.map((p) => (p.key === key ? choice : p)) });
        }
        const draw = (locks) => this._build(result.sex, locks, expanded, random, keepsEveryLength);
        const given = generateFirstNameOfKind(choice, GIVEN_KEY, { draw, complete: this._completer(result.sex) });
        return given && this._assemble({ ...sections, given });
    }

    // where the setting allows built names, a first name is published or built; the other kind offers nothing when
    // switching drops a lock
    _firstNameTabs(result, key, locked, options) {
        if (!options.expanded) return [];
        return getFirstNameTabs(
            { key, locked, wholeKey: GIVEN_KEY, builtKeys: [PREFIX_KEY, SUFFIX_KEY] },
            {
                own: () => this.optionsFor(result, key),
                published: () => this._givenPool(result.sex).map(publishedGiven),
                openings: () => this._openings(result.sex),
                complete: this._completer(result.sex)
            }
        );
    }

    // a phrase's tabs: its own form, and the forms on its side of the clan (a switch never moves it across) that its
    // lineage allows and no phrase of the name holds; a locked phrase keeps its own
    _phraseTabs(result, part, locked) {
        const { key } = part;
        const taken = new Set(result.parts.filter((p) => p.phrase).map((p) => PHRASE_FORMS[p.phrase].key));
        const allowed = new Set(this.rules.phrases.map((p) => p.form));
        const side = BEFORE_CLAN.includes(part.phrase) ? BEFORE_CLAN : AFTER_CLAN;
        const forms = side.filter(
            (form) => form === part.phrase || (allowed.has(form) && !taken.has(PHRASE_FORMS[form].key))
        );
        if (forms.length < 2) return [];
        return forms.map((form) => {
            const tab = { kind: form, label: PHRASE_FORMS[form].tab };
            if (form === part.phrase) return { ...tab, options: this.optionsFor(result, key), isCurrent: true };
            return { ...tab, options: locked.has(key) ? [] : this._phraseOptions(form) };
        });
    }

    getStructureControls = getOfferedStructureControls;

    // a side's control takes its phrases away (unless one is locked), or adds one of its forms while the name has room
    generateStructureChange(result, control, { locked = new Set(), random = Math.random } = {}) {
        const forms = STRUCTURE_CONTROLS[control]?.forms;
        if (!forms) return null;
        const sections = dwarfPartsOf(result);
        const onSide = sections.phrases.filter((p) => forms.includes(p.phrase));
        if (onSide.length) {
            if (onSide.some((p) => locked.has(p.key))) return null;
            return this._assemble({ ...sections, phrases: sections.phrases.filter((p) => !onSide.includes(p)) });
        }
        if (sections.phrases.length >= this.rules.phraseCount) return null;
        const free = this._freeForms(forms, sections.phrases);
        if (!free.length) return null;
        return this._assemble({ ...sections, phrases: [...sections.phrases, this._drawPhrase(free, random)] });
    }

    _checkLocks(sex, locks) {
        if (!this.rules.sexes.includes(sex)) {
            throw new Error("No published names of this lineage fit that gender. Choose female or male.");
        }
        if (locks[CLAN_KEY] && !this.rules.hasFamily)
            throw new Error("This lineage has no clan names. Unlock the clan.");
        const forms = new Set(this.rules.phrases.map((p) => p.form));
        if (lockedPhrases(locks).some((part) => !forms.has(part.phrase)))
            throw new Error("This lineage does not use that name phrase. Unlock it.");
        const slot = [locks[PREFIX_KEY], locks[SUFFIX_KEY]].find((p) => p && !p.method && !this.table.prefixes.length);
        if (slot) throw new Error("This lineage has no name table. Unlock the part.");
    }

    _rollGiven(sex, locks, expanded, random) {
        if (locks[GIVEN_KEY]) return [locks[GIVEN_KEY]];
        // a refused build (null) has the whole roll tried again, as every generator does
        if (locks[PREFIX_KEY] || locks[SUFFIX_KEY] || (expanded && random() < BUILT_NAME_SHARE)) {
            return this._build(sex, locks, expanded, random);
        }
        const pool = this._givenPool(sex);
        return pool.length ? [publishedGiven(selectWeighted(pool, this.weightOf, random))] : null;
    }

    // Chosen: a female or male name draws names recorded with that sex or with both.
    _givenPool(sex) {
        return this.given.filter((n) => n.sex === sex || n.sex === UNISEX);
    }

    _clanPart(random) {
        return this.clans.length ? publishedClan(selectWeighted(this.clans, this.weightOf, random)) : null;
    }

    _build(sex, locks, expanded, random, keepsLength = keepsLengthOnRoll(this.rules.spelling, random)) {
        const { spelling } = this.rules;
        const built = generateBuiltName(
            {
                shape: BUILT_SHAPE,
                locks,
                section: BUILT_SECTION,
                splitsFor: (slot) => (expanded && this.split.isAvailable ? this._splitFor(slot, sex) : []),
                hasTable: (slot) => this._entriesFor(slot, sex).length > 0,
                drawTable: ({ key, slot }) => {
                    const entry = selectRandom(this._entriesFor(slot, sex), random);
                    // Sourced: alternate spellings in one row are the same part (Races of Stone pp26-27); one is picked at random
                    return tablePart(entry, selectRandom(formsFor(entry, sex), random), key, slot, GIVEN_SLOT);
                },
                joinRules: this.joinRules,
                spell: (parts) => validateBuiltName(parts, spelling, keepsLength)
            },
            random
        );
        return built && built.parts;
    }

    // a part change builds from every component a roll could draw for a free slot, and keeps every length
    _completer(sex) {
        return createFirstNameCompleter({
            shape: BUILT_SHAPE,
            section: BUILT_SECTION,
            candidatesFor: (place) => [...this._tableParts(place, sex), ...this._splitParts(place, sex)],
            joinRules: this.joinRules,
            spelling: this.rules.spelling
        });
    }

    // the prefixes a built name may open with: the table's, and the split openings where the setting allows them
    _openings(sex) {
        const place = { key: PREFIX_KEY, slot: KIND.PREFIX };
        return [...this._tableParts(place, sex), ...(this.split.isAvailable ? this._splitParts(place, sex) : [])];
    }

    _tableParts({ key, slot }, sex) {
        return this._entriesFor(slot, sex).flatMap((entry) =>
            formsFor(entry, sex).map((form) => tablePart(entry, form, key, slot, GIVEN_SLOT))
        );
    }

    _splitParts({ key, slot }, sex) {
        return this._splitFor(slot, sex).map((c) => slotPart(c, key, slot, GIVEN_SLOT));
    }

    _splitFor(slot, sex) {
        return this.split.hasComponentsFor(slot, sex) ? this.split.componentsFor(slot, sex) : [];
    }

    _entriesFor(slot, sex) {
        return this.entries[sex][slot];
    }

    _rollPhrases(locks, random) {
        const kept = lockedPhrases(locks);
        if (kept.length) return kept;
        if (random() >= PHRASE_SHARE) return [];
        return this._drawPhrases(random);
    }

    _drawPhrases(random) {
        const drawn = [];
        while (drawn.length < this.rules.phraseCount) {
            const free = this._freeForms(ALL_FORMS, drawn);
            if (!free.length || (drawn.length && random() >= EXTRA_PHRASE_SHARE)) break;
            drawn.push(this._drawPhrase(free, random));
        }
        return drawn;
    }

    // the lineage's forms among `forms` that have words to carry and whose part no phrase `held` already fills (a form
    // shares its own key, so this also leaves out the forms held)
    _freeForms(forms, held) {
        const heldKeys = new Set(held.map((p) => PHRASE_FORMS[p.phrase].key));
        return this.rules.phrases.filter(
            ({ form }) =>
                forms.includes(form) && !heldKeys.has(PHRASE_FORMS[form].key) && this._phraseOptions(form).length
        );
    }

    _drawPhrase(free, random) {
        const { form } = selectWeighted(free, (p) => p.weight, random);
        return selectRandom(this._phraseOptions(form), random);
    }

    // the whole parts a phrase form can carry: words of its use, or for a parent or ancestor a first name of the
    // lineage. Chosen: the parent may bear the bearer's own name, as dwarves reuse names (5e PHB p16).
    _phraseOptions(form) {
        const spec = PHRASE_FORMS[form];
        const entries = spec.use
            ? this.words.filter((w) => w.use === spec.use)
            : this.given.filter((n) => !spec.parentSex || !n.sex || n.sex === UNISEX || n.sex === spec.parentSex);
        return entries.map((entry) => ({ ...phrasePart(entry, spec), phrase: form }));
    }

    _candidatesFor(result, key) {
        if (key === GIVEN_KEY) return this._givenPool(result.sex).map(publishedGiven);
        if (key === CLAN_KEY) return this.clans.map(publishedClan);
        const part = result.parts.find((p) => p.key === key);
        if (part?.phrase) return this._phraseOptions(part.phrase);
        if (part?.kind !== KIND.PREFIX && part?.kind !== KIND.SUFFIX) return [];
        const place = { key, slot: part.kind };
        const options = this._tableParts(place, result.sex);
        return part.method === METHOD.SPLIT ? [...options, ...this._splitParts(place, result.sex)] : options;
    }

    // first name, "Than" and a qualifier, clan, then the phrases after the clan (FR11 p2's order)
    _assemble({ given, clan, phrases, sex }) {
        const phraseOf = (forms) => forms.flatMap((form) => phrases.filter((p) => p.phrase === form));
        const parts = [...given];
        // punctuation sticks to the word before it; every other word, and the part, follows a space
        const add = (part, connector) => {
            for (const word of connector) {
                if (/\w/.test(word)) parts.push(structurePart(" ", parts.length));
                parts.push(connectorPart(word, parts.length));
            }
            parts.push(structurePart(" ", parts.length), part);
        };
        for (const part of phraseOf(BEFORE_CLAN)) add(part, PHRASE_FORMS[part.phrase].connector(sex));
        if (clan) parts.push(structurePart(" ", parts.length), clan);
        for (const part of phraseOf(AFTER_CLAN)) add(part, PHRASE_FORMS[part.phrase].connector(sex));
        const givenText = formatSectionText(given);
        const isBuilt = given[0].key !== GIVEN_KEY;
        const name =
            givenText +
            parts
                .slice(given.length)
                .map((p) => p.text)
                .join("");
        return {
            name,
            sex,
            subrace: this.rules.lineage,
            ...(isBuilt ? { shape: BUILT_SHAPE } : {}),
            parts,
            ...(isBuilt ? this.findPublished(givenText) : {})
        };
    }
}

// the locks also carry the result's `shape` and `sex`, which are not parts and have no phrase
const lockedPhrases = (locks) => Object.values(locks).filter((part) => part.phrase);

function dwarfPartsOf(result) {
    const given = result.parts.filter((p) => p.section === SECTION.GIVEN && p.role !== "space");
    const clan = result.parts.find((p) => p.key === CLAN_KEY) || null;
    const phrases = result.parts.filter((p) => p.phrase);
    return { given, clan, phrases, sex: result.sex };
}

const publishedGiven = (n) => ({ ...publishedPart(n, GIVEN_KEY, "first name", SECTION.GIVEN), form: n.form });
const publishedClan = (c) => ({ ...publishedPart(c, CLAN_KEY, "clan name", SECTION.FAMILY), form: c.form });
// a qualifier is English ("the Grim") and a place is named, not translated, so both are in the Common form
const phrasePart = (entry, spec) => ({
    ...publishedPart(entry, spec.key, spec.role, SECTION.PHRASE),
    ...(spec.use ? { form: "common" } : {})
});
// the wording joining a phrase to the name, as a joint (it has no lock and no picker)
const connectorPart = (text, index) => ({
    key: `p${index}`,
    role: "phrase word",
    text,
    section: SECTION.PHRASE,
    kind: KIND.JOINT
});
