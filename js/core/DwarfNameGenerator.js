import {
    createFirstNameCompleter,
    generateBuiltName,
    generateFirstNameOfKind,
    getFirstNameTabs
} from "./builtNames.js?v=4.7.0";
import { generateEditedName } from "./joiningLetters.js?v=4.7.0";
import { FirstNamePools } from "./FirstNamePools.js?v=4.7.0";
import { RecentNames, selectRandom, selectWeighted } from "./random.js?v=4.7.0";
import {
    createPublishedLookup,
    getPartOptions,
    generateName,
    isSmallPool,
    weightByLineage
} from "./nameRolls.js?v=4.7.0";
import { keepsEveryLength, keepsLengthOnRoll, validateBuiltName } from "./spelling.js?v=4.7.0";
import { SplitComponents } from "./splitComponents.js?v=4.7.0";
import { SEX, SEX_BY_STYLE, UNISEX } from "./species.js?v=4.7.0";
import { NAME_TYPE } from "./speciesData.js?v=4.7.0";
import { filterEntriesFor, formsFor, readTable, tableTextsOf } from "./nameTables.js?v=4.7.0";
import {
    formatSectionText,
    generateWithPart,
    getOfferedStructureControls,
    GIVEN_SLOT,
    givenPartsOf,
    isPhraseLocked,
    KIND,
    METHOD,
    NAME_STRUCTURE_CONTROL,
    phraseJointKey,
    phraseWord,
    phraseWordKey,
    publishedNamePart,
    publishedPart,
    SECTION,
    slotKey,
    structurePart,
    tablePart
} from "./nameStructure.js?v=4.7.0";

const GIVEN_KEY = "given";
const CLAN_KEY = "clan";
const PARENT_SURNAME_KEY = "parent_surname";
const SURNAME_KEYS = [CLAN_KEY, PARENT_SURNAME_KEY];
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

const PARENT_PHRASE_KEY = "parent";
// Sourced forms (FR11 p2; Dragon #281 p46): `connector`, the words before the part; `use`, the kind of word the part is
// (none: a first name of the lineage). Chosen: `tab`, one word naming the form in the part picker.
const PHRASE_FORMS = {
    // Sourced: "Than" and the father's name (Dragon #281 p46). Chosen: `parentSex` rules out only names recorded with
    // the other sex, so a unisex name or one with no recorded sex may be a father's
    than: {
        key: PARENT_PHRASE_KEY,
        role: "parent's name",
        tab: "Than",
        connector: () => ["Than"],
        parentSex: SEX.MALE
    },
    qualifier: { key: "qualifier", role: "personal qualifier", tab: "Epithet", connector: () => [], use: "qualifier" },
    parentage: {
        key: PARENT_PHRASE_KEY,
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
            addLabel: "Add a name phrase before the surname",
            removeLabel: "Remove the name phrase before the surname"
        }
    },
    [NAME_STRUCTURE_CONTROL.OPTIONAL_PART]: {
        forms: AFTER_CLAN,
        isOn: (r) => r.parts.some((p) => AFTER_CLAN.includes(p.phrase)),
        words: {
            analytics: "name_phrase",
            addLabel: "Add a name phrase after the surname",
            removeLabel: "Remove the name phrase after the surname"
        }
    }
};

/**
 * Dwarf names (a NameGenerator, generators.js) for one lineage. Everything that differs between lineages comes from
 * `rules` (dwarfLineages.js) and the data the rule set reads; this class never asks which lineage it serves.
 * A name is one first name, a surname unless the lineage has none (a clan, or in some lineages a parent's name in its
 * place), and sometimes a name phrase.
 */
export class DwarfNameGenerator {
    /** @param {import("./dwarfLineages.js?v=4.7.0").LineageRules} rules */
    constructor({ names, tables, words, split, sources }, rules) {
        if (!rules) throw new Error("A dwarf generator needs its lineage description");
        this.rules = rules;
        this.given = names
            .filter((n) => n.type === NAME_TYPE.GIVEN)
            .map((n) => (servesBothSexes(n, rules.unisexSource) ? { ...n, sex: UNISEX } : n));
        this.pools = new FirstNamePools(this.given);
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
        this.particles = new Map(words.filter((w) => w.use === "particle").map((w) => [w.text, w]));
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
        return isSmallPool(this.pools.getNames(SEX_BY_STYLE[style]));
    }

    generate({ style, expanded = false, locks = {}, random = Math.random } = {}) {
        const sex = SEX_BY_STYLE[style];
        this._checkLocks(sex, locks);
        return generateName(
            () => {
                const given = this._rollGiven(sex, locks, expanded, random);
                if (!given) return null;
                const surname = this._rollSurname(locks, random);
                const phrases = this._rollPhrases(locks, surname, random);
                return this._assemble({ given, surname, phrases, sex });
            },
            this.recent,
            "a dwarf name"
        );
    }

    generatePartChange(result, key, choice) {
        return generateWithPart(result, key, choice, () => {
            const sections = dwarfPartsOf(result);
            if (SURNAME_KEYS.includes(key))
                return sections.surname ? this._assemble({ ...sections, surname: choice }) : null;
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
        if (part && SURNAME_KEYS.includes(key)) return this._surnameTabs(result, key, locked);
        return part?.phrase
            ? this._phraseTabs(result, part, locked)
            : this._firstNameTabs(result, key, locked, options);
    }

    // a phrase, a surname or a first name of the other kind fills the part's place; the other parts stay
    generateKindChange(result, key, choice, { expanded, random = Math.random } = {}) {
        const sections = dwarfPartsOf(result);
        if (choice.phrase) {
            return this._assemble({ ...sections, phrases: sections.phrases.map((p) => (p.key === key ? choice : p)) });
        }
        if (choice.key === PARENT_SURNAME_KEY && sections.phrases.some(namesParent)) return null;
        if (SURNAME_KEYS.includes(choice.key)) return this._assemble({ ...sections, surname: choice });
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
                own: () => this.optionsFor(result, key, options),
                published: () => this.pools.getNames(result.sex, options).map(publishedGiven),
                openings: () => this._openings(result.sex),
                complete: this._completer(result.sex)
            }
        );
    }

    // a clan or a parent's name, where the lineage has both and no phrase already names a parent; a locked one keeps its kind
    _surnameTabs(result, key, locked) {
        if (!this.rules.parentSurname || dwarfPartsOf(result).phrases.some(namesParent)) return [];
        const tabs = [
            { kind: CLAN_KEY, label: "Clan" },
            { kind: PARENT_SURNAME_KEY, label: this.rules.parentSurname.tab }
        ];
        return tabs.map((tab) => {
            if (tab.kind === key) return { ...tab, options: this.optionsFor(result, key), isCurrent: true };
            return { ...tab, options: isPhraseLocked(locked, key) ? [] : this._surnameOptions(tab.kind) };
        });
    }

    _surnameOptions(kind) {
        return kind === CLAN_KEY ? this.clans.map(publishedClan) : this.given.map(parentSurname);
    }

    // a phrase's tabs: its own form, and the forms on its side of the clan (a switch never moves it across) that its
    // lineage allows and no phrase of the name holds; a locked phrase keeps its own
    _phraseTabs(result, part, locked) {
        const { key } = part;
        const { surname, phrases } = dwarfPartsOf(result);
        const taken = heldPhraseKeys(phrases, surname);
        const allowed = new Set(this.rules.phrases.map((p) => p.form));
        const side = BEFORE_CLAN.includes(part.phrase) ? BEFORE_CLAN : AFTER_CLAN;
        const forms = side.filter(
            (form) => form === part.phrase || (allowed.has(form) && !taken.has(PHRASE_FORMS[form].key))
        );
        if (forms.length < 2) return [];
        return forms.map((form) => {
            const tab = { kind: form, label: PHRASE_FORMS[form].tab };
            if (form === part.phrase) return { ...tab, options: this.optionsFor(result, key), isCurrent: true };
            return { ...tab, options: isPhraseLocked(locked, key) ? [] : this._phraseOptions(form) };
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
            if (onSide.some((p) => isPhraseLocked(locked, p.key))) return null;
            return this._assemble({ ...sections, phrases: sections.phrases.filter((p) => !onSide.includes(p)) });
        }
        if (sections.phrases.length >= this.rules.phraseCount) return null;
        const free = this._freeForms(forms, sections.phrases, sections.surname);
        if (!free.length) return null;
        return this._assemble({ ...sections, phrases: [...sections.phrases, this._drawPhrase(free, random)] });
    }

    _checkLocks(sex, locks) {
        if (!this.rules.sexes.includes(sex)) {
            throw new Error("No published names of this lineage fit that gender. Choose female or male.");
        }
        if (locks[CLAN_KEY] && !this.rules.hasFamily)
            throw new Error("This lineage has no clan names. Unlock the clan.");
        const locked = new Set(Object.keys(locks));
        const keepsParentSurname = isPhraseLocked(locked, PARENT_SURNAME_KEY);
        if (keepsParentSurname && !this.rules.parentSurname)
            throw new Error("This lineage does not take a parent's name as a surname. Unlock it.");
        const forms = new Set(this.rules.phrases.map((p) => p.form));
        const keys = new Set([...forms].map((form) => PHRASE_FORMS[form].key));
        const isUnusedWord = ({ key }) => locked.has(phraseWordKey(key)) && !keys.has(key);
        if (
            lockedPhrases(locks).some((part) => !forms.has(part.phrase)) ||
            Object.values(PHRASE_FORMS).some(isUnusedWord)
        )
            throw new Error("This lineage does not use that name phrase. Unlock it.");
        if (keepsParentSurname && isPhraseLocked(locked, PARENT_PHRASE_KEY))
            throw new Error("A name has one parent. Unlock the surname or the parent phrase.");
        const slot = [locks[PREFIX_KEY], locks[SUFFIX_KEY]].find((p) => p && !p.method && !this.table.prefixes.length);
        if (slot) throw new Error("This lineage has no name table. Unlock the part.");
    }

    _rollGiven(sex, locks, expanded, random) {
        if (locks[GIVEN_KEY]) return [locks[GIVEN_KEY]];
        // a refused build (null) has the whole roll tried again, as every generator does
        if (locks[PREFIX_KEY] || locks[SUFFIX_KEY] || (expanded && random() < BUILT_NAME_SHARE)) {
            return this._build(sex, locks, expanded, random);
        }
        const pool = this.pools.getNames(sex, { expanded });
        return pool.length ? [publishedGiven(selectWeighted(pool, this.weightOf, random))] : null;
    }

    _rollSurname(locks, random) {
        const { hasFamily, parentSurname: rule } = this.rules;
        if (!hasFamily) return null;
        const kept = SURNAME_KEYS.map((key) => locks[key]).find(Boolean);
        if (kept) return kept;
        const hasParentPhrase = isPhraseLocked(new Set(Object.keys(locks)), PARENT_PHRASE_KEY);
        const takesParent =
            locks[phraseWordKey(PARENT_SURNAME_KEY)] || (rule && !hasParentPhrase && random() < rule.share);
        return takesParent ? parentSurname(selectWeighted(this.given, this.weightOf, random)) : this._clanPart(random);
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
                // around a locked component, a lineage with no name table builds from split components in either mode
                splitsFor: (slot) =>
                    expanded || !this._entriesFor(slot, sex).length ? this.split.availableFor(slot, sex) : [],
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
        return this.split.getSlotParts(key, slot, sex, GIVEN_SLOT);
    }

    _entriesFor(slot, sex) {
        return this.entries[sex][slot];
    }

    _rollPhrases(locks, surname, random) {
        const kept = [...lockedPhrases(locks), ...this._drawForLockedWords(locks, random)];
        if (kept.length) return kept;
        if (random() >= PHRASE_SHARE) return [];
        return this._drawPhrases(surname, random);
    }

    // a new part for each phrase of which only the word is locked
    _drawForLockedWords(locks, random) {
        return this.rules.phrases
            .filter(({ form }) => {
                const { key } = PHRASE_FORMS[form];
                return locks[phraseWordKey(key)] && !locks[key];
            })
            .map(({ form }) => selectRandom(this._phraseOptions(form), random));
    }

    _drawPhrases(surname, random) {
        const drawn = [];
        while (drawn.length < this.rules.phraseCount) {
            const free = this._freeForms(ALL_FORMS, drawn, surname);
            if (!free.length || (drawn.length && random() >= EXTRA_PHRASE_SHARE)) break;
            drawn.push(this._drawPhrase(free, random));
        }
        return drawn;
    }

    // the lineage's forms among `forms` that have words to carry and whose part no phrase `held`, nor the surname, already
    // fills (a form shares its own key, so this also leaves out the forms held)
    _freeForms(forms, held, surname) {
        const heldKeys = heldPhraseKeys(held, surname);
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

    _candidatesFor(result, key, options) {
        if (key === GIVEN_KEY) return this.pools.getChoices(result, key, options).map(publishedGiven);
        if (SURNAME_KEYS.includes(key)) return this._surnameOptions(key);
        const part = result.parts.find((p) => p.key === key);
        if (part?.phrase) return this._phraseOptions(part.phrase);
        if (part?.kind !== KIND.PREFIX && part?.kind !== KIND.SUFFIX) return [];
        const place = { key, slot: part.kind };
        const fromTable = this._tableParts(place, result.sex);
        return part.method === METHOD.SPLIT ? [...fromTable, ...this._splitParts(place, result.sex)] : fromTable;
    }

    // first name, "Than" and a qualifier, surname, then the phrases after the clan (FR11 p2's order)
    _assemble({ given, surname, phrases, sex }) {
        const phraseOf = (forms) => forms.flatMap((form) => phrases.filter((p) => p.phrase === form));
        const parts = [...given];
        // punctuation sticks to the word before it; every other word, and the part, follows a space
        const add = (part, connector, meanings = {}) => {
            for (const word of connector) {
                const isPunctuation = !/\w/.test(word);
                if (!isPunctuation) parts.push(structurePart(" ", parts.length));
                const { meaning: anySex, sources } = this.particles.get(word) ?? {};
                const meaning = anySex && (meanings[sex] ?? anySex);
                const key = isPunctuation ? phraseJointKey(parts.length) : phraseWordKey(part.key);
                parts.push(phraseWord(word, key, meaning && { meaning, sources }));
            }
            parts.push(structurePart(" ", parts.length), part);
        };
        for (const part of phraseOf(BEFORE_CLAN)) add(part, PHRASE_FORMS[part.phrase].connector(sex));
        if (surname?.key === PARENT_SURNAME_KEY) {
            const { word, meanings } = this.rules.parentSurname;
            add(surname, [word], meanings);
        } else if (surname) add(surname, []);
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

const servesBothSexes = (name, unisexSource) =>
    Boolean(unisexSource) && (!name.sex || name.sources.every((s) => s.title === unisexSource));

// the locks also carry the result's `shape` and `sex`, which are not parts and have no phrase
const lockedPhrases = (locks) => Object.values(locks).filter((part) => part.phrase);

const namesParent = (phrase) => PHRASE_FORMS[phrase.phrase].key === PARENT_PHRASE_KEY;

// the part keys no further phrase may fill; a parent's name as the surname fills the parent's
const heldPhraseKeys = (phrases, surname) =>
    new Set([
        ...phrases.map((p) => PHRASE_FORMS[p.phrase].key),
        ...(surname?.key === PARENT_SURNAME_KEY ? [PARENT_PHRASE_KEY] : [])
    ]);

function dwarfPartsOf(result) {
    const given = givenPartsOf(result);
    const surname = result.parts.find((p) => SURNAME_KEYS.includes(p.key)) || null;
    const phrases = result.parts.filter((p) => p.phrase);
    return { given, surname, phrases, sex: result.sex };
}

const publishedGiven = (n) => publishedNamePart(n, GIVEN_KEY, "first name", SECTION.GIVEN);
const publishedClan = (c) => publishedNamePart(c, CLAN_KEY, "clan name", SECTION.FAMILY);
const parentSurname = (n) => publishedNamePart(n, PARENT_SURNAME_KEY, "parent's name", SECTION.FAMILY);
// a qualifier is English ("the Grim") and a place is named, not translated, so both are in the Common form
const phrasePart = (entry, spec) => ({
    ...publishedPart(entry, spec.key, spec.role, SECTION.PHRASE),
    ...(spec.use ? { form: "common" } : {})
});
