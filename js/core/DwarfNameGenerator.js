import { FirstNames, GIVEN_KEY } from "./FirstNames.js?v=4.13.0";
import { generateWithRetries, RecentNames, selectRandom, selectWeighted } from "./random.js?v=4.13.0";
import { RejoinedWordsBuilder } from "./RejoinedWordsBuilder.js?v=4.13.0";
import {
    generateName,
    getFirstNamePartTabs,
    getPartOptions,
    measureEnglishShare,
    weightByLineage
} from "./nameRolls.js?v=4.13.0";
import { SEX, SEX_BY_STYLE } from "./species.js?v=4.13.0";
import { NAME_TYPE } from "./speciesData.js?v=4.13.0";
import { FirstNameTable } from "./nameTables.js?v=4.13.0";
import {
    generateWithPart,
    getOfferedStructureControls,
    NAME_STRUCTURE_CONTROL,
    PART_KIND
} from "./nameEditing.js?v=4.13.0";
import {
    capitalize,
    givenPartsOf,
    isPhraseLocked,
    isSlotComponent,
    phraseJointKey,
    phraseWord,
    phraseWordKey,
    publishedNamePart,
    publishedDescription,
    publishedPart,
    SECTION,
    structurePart
} from "./nameParts.js?v=4.13.0";

const CLAN_KEY = "clan";
const PARENT_SURNAME_KEY = "parent_surname";
const WHOLE_SURNAME_KEYS = [CLAN_KEY, PARENT_SURNAME_KEY];
const CLAN_WORDS = { keyPrefix: "c", section: SECTION.FAMILY, rolePrefix: "clan name " };
// Sourced: an awkward join takes one of these letters (Races of Stone p26; PHBR6 lists the consonants only).
// Chosen: only where the consonants never meet inside a published name of the lineage's pool.
const JOINING_LETTERS = {
    letters: ["a", "b", "d", "f", "g", "i", "k", "m", "t", "v", "z"],
    basis: "Races of Stone (3.5e)"
};
// Chosen: the share of rolls with a name phrase, as drow's two-part personal names (10 of 100).
const PHRASE_SHARE = 0.1;
// Chosen: the chance of each further phrase form, for a lineage that may carry more than one.
const EXTRA_PHRASE_SHARE = 0.5;

const PARENT_PHRASE_KEY = "parent";
// Sourced forms (FR11 p2; Dragon #281 p46). `connector`: the words before the part; `use`: the kind of word it is
// (none: a first name of the lineage); `tab`: the form's name in the part picker.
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
// Keep one + / - on each side of the clan, so a phrase is added where it stays.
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
 * Dwarf names (a NameGenerator, generators.js) for one lineage. Never ask here which lineage it is: put what differs in
 * `rules` (dwarfLineages.js) or in the data the rule set reads.
 */
export class DwarfNameGenerator {
    /** @param {import("./dwarfLineages.js?v=4.13.0").LineageRules} rules */
    constructor({ names, tables, words, split, sources }, rules) {
        if (!rules) throw new Error("A dwarf generator needs its lineage description");
        this.rules = rules;
        this.weightOf = weightByLineage(rules.lineage, rules.ownWeight);
        this.firstNames = new FirstNames(
            {
                names: names.map((n) => (servesBothSexes(n, rules.unisexSource) ? { ...n, sex: SEX.UNISEX } : n)),
                split,
                sources
            },
            {
                spelling: rules.spelling,
                // Sourced: one prefix and one suffix, which gives the sex (Races of Stone pp26-27); the gray dwarf table's
                // suffixes serve both (Dragon #281 p46)
                table: new FirstNameTable(tables.find((t) => t.type === NAME_TYPE.GIVEN)),
                joiningLetters: JOINING_LETTERS,
                weightOf: this.weightOf
            }
        );
        this.given = this.firstNames.given;
        this.clans = names.filter((n) => n.type === NAME_TYPE.FAMILY);
        this.clanPairs = new RejoinedWordsBuilder({ words, published: this.clans, sources }, CLAN_WORDS, {
            weightOf: this.weightOf
        });
        this.pairShare = measureEnglishShare(this.clans);
        this.particles = new Map(words.filter((w) => w.use === "particle").map((w) => [w.text, w]));
        this.phraseOptions = Object.fromEntries(
            ALL_FORMS.map((form) => [form, phraseOptionsOf(form, words, this.given)])
        );
        this.structureControls = STRUCTURE_CONTROLS;
        this.recent = new RecentNames();
    }

    hasSmallPool = (style) => this.firstNames.hasSmallPool(style);

    generate({ style, expanded = false, locks = {}, random = Math.random } = {}) {
        const sex = SEX_BY_STYLE[style];
        this._checkLocks(sex, locks);
        return generateName(
            () => {
                const given = this.firstNames.generate(sex, { locks, expanded, random });
                if (!given) return null;
                const surname = this._rollSurname(locks, { expanded, random });
                if (!surname) return null;
                const phrases = this._rollPhrases(locks, surname, random);
                return this._assemble({ given, surname, phrases, sex });
            },
            this.recent,
            "a dwarf name"
        );
    }

    generatePartChange(result, key, choice) {
        return generateWithPart(result, key, choice, () => {
            const sections = this._sectionsOf(result);
            if (this._isSurnameKey(key)) {
                const surname = this.clanPairs.isOwnKey(key)
                    ? this.clanPairs.generateChange(sections.surname, key, choice)
                    : [choice];
                return surname && this._assemble({ ...sections, surname });
            }
            if (this.firstNames.keys.has(key)) {
                const given = this.firstNames.generateChange(sections.given, key, choice);
                return given && this._assemble({ ...sections, given });
            }
            const phrases = sections.phrases.map((p) => (p.key === key ? { ...choice, phrase: p.phrase } : p));
            return this._assemble({ ...sections, phrases });
        });
    }

    optionsFor = getPartOptions;

    getPartTabs(result, key, locked = new Set(), options = {}) {
        const part = result.parts.find((p) => p.key === key);
        if (part && this._isSurnameKey(key)) return this._surnameTabs(result, key, locked, options);
        return part?.phrase
            ? this._phraseTabs(result, part, locked)
            : this._firstNameTabs(result, key, locked, options);
    }

    generateKindChange(result, key, choice, { expanded, random = Math.random } = {}) {
        const sections = this._sectionsOf(result);
        if (choice.phrase) {
            return this._assemble({ ...sections, phrases: sections.phrases.map((p) => (p.key === key ? choice : p)) });
        }
        if (choice.key === PARENT_SURNAME_KEY && sections.phrases.some(namesParent)) return null;
        if (WHOLE_SURNAME_KEYS.includes(choice.key)) return this._assemble({ ...sections, surname: [choice] });
        if (this.clanPairs.isOwnKey(choice.key)) {
            const locks = { [choice.key]: choice };
            const surname = generateWithRetries(() => this.clanPairs.generate({ locks, random, expanded }));
            return surname && this._assemble({ ...sections, surname });
        }
        const given = this.firstNames.generateOfKind(result.sex, choice, { expanded, random });
        return given && this._assemble({ ...sections, given });
    }

    _firstNameTabs = getFirstNamePartTabs;

    getOpenChoices(result, key, options) {
        return this.clanPairs.isOwnKey(key)
            ? this.clanPairs.getOpenings()
            : this.firstNames.getOpenings(result.sex, options);
    }

    // Don't offer a parent's name as the surname when a phrase already names a parent. A locked one keeps its kind.
    _surnameTabs(result, key, locked, options) {
        const { surname, phrases } = this._sectionsOf(result);
        const current = this.clanPairs.isOwnKey(key) ? PART_KIND.CONSTRUCTED : key;
        const hasPairs = current === PART_KIND.CONSTRUCTED || (options.expanded && this.clanPairs.getOpenings().length);
        const hasParents = this.rules.parentSurname && !phrases.some(namesParent);
        const tabs = [
            { kind: CLAN_KEY, label: hasPairs ? "Published" : "Clan" },
            ...(hasPairs ? [{ kind: PART_KIND.CONSTRUCTED, label: "Constructed" }] : []),
            ...(hasParents ? [{ kind: PARENT_SURNAME_KEY, label: this.rules.parentSurname.tab }] : [])
        ];
        if (tabs.length < 2) return [];
        const isLocked = surname.some((part) => isPhraseLocked(locked, part.key));
        return tabs.map((tab) => {
            if (tab.kind === current)
                return { ...tab, options: this.optionsFor(result, key, options), isCurrent: true };
            return { ...tab, options: isLocked ? [] : this._surnameOptions(tab.kind) };
        });
    }

    _surnameOptions(kind) {
        if (kind === PART_KIND.CONSTRUCTED) return this.clanPairs.getOpenings();
        return kind === CLAN_KEY ? this.clans.map(publishedClan) : this.given.map(parentSurname);
    }

    _isSurnameKey = (key) => WHOLE_SURNAME_KEYS.includes(key) || this.clanPairs.isOwnKey(key);

    _sectionsOf(result) {
        return {
            given: givenPartsOf(result),
            surname: result.parts.filter((p) => this._isSurnameKey(p.key)),
            phrases: result.parts.filter((p) => p.phrase),
            sex: result.sex
        };
    }

    // Offer only forms on the phrase's own side of the clan, so a switch never moves it across. A locked phrase keeps
    // its own.
    _phraseTabs(result, part, locked) {
        const { key } = part;
        const { surname, phrases } = this._sectionsOf(result);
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
            return { ...tab, options: isPhraseLocked(locked, key) ? [] : this.phraseOptions[form] };
        });
    }

    getStructureControls = getOfferedStructureControls;

    generateStructureChange(result, control, { locked = new Set(), random = Math.random } = {}) {
        const forms = STRUCTURE_CONTROLS[control]?.forms;
        if (!forms) return null;
        const sections = this._sectionsOf(result);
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
        if ((locks[CLAN_KEY] || this.clanPairs.hasKeyIn(Object.keys(locks))) && !this.rules.hasFamily)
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
        const isFromTable = (key) => locks[key] && !locks[key].method;
        if (this.firstNames.table.isEmpty && this.firstNames.builtKeys.some(isFromTable))
            throw new Error("This lineage has no name table. Unlock the part.");
    }

    /** Empty without a surname; null when the roll must be tried again. */
    _rollSurname(locks, { expanded, random }) {
        const { hasFamily, parentSurname: rule } = this.rules;
        if (!hasFamily) return [];
        const kept = WHOLE_SURNAME_KEYS.map((key) => locks[key]).find(Boolean);
        if (kept) return [kept];
        if (this.clanPairs.hasKeyIn(Object.keys(locks))) return this.clanPairs.generate({ locks, random, expanded });
        const hasParentPhrase = isPhraseLocked(new Set(Object.keys(locks)), PARENT_PHRASE_KEY);
        const takesParent =
            locks[phraseWordKey(PARENT_SURNAME_KEY)] || (rule && !hasParentPhrase && random() < rule.share);
        if (takesParent) return [parentSurname(selectWeighted(this.given, this.weightOf, random))];
        if (expanded && random() < this.pairShare) return this.clanPairs.generate({ locks, random, expanded });
        return this.clans.length ? [publishedClan(selectWeighted(this.clans, this.weightOf, random))] : [];
    }

    _rollPhrases(locks, surname, random) {
        const kept = [...lockedPhrases(locks), ...this._drawForLockedWords(locks, random)];
        if (kept.length || random() >= PHRASE_SHARE) return kept;
        return this._drawPhrases(surname, random);
    }

    // The visitor can lock just the word that brings a phrase in, so give it a new part.
    _drawForLockedWords(locks, random) {
        return this.rules.phrases
            .filter(({ form }) => {
                const { key } = PHRASE_FORMS[form];
                return locks[phraseWordKey(key)] && !locks[key];
            })
            .map(({ form }) => selectRandom(this.phraseOptions[form], random));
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

    // Compare part keys, not forms: "Than", parentage and a parent's surname all name a parent, and a name takes only
    // one.
    _freeForms(forms, held, surname) {
        const heldKeys = heldPhraseKeys(held, surname);
        return this.rules.phrases.filter(
            ({ form }) =>
                forms.includes(form) && !heldKeys.has(PHRASE_FORMS[form].key) && this.phraseOptions[form].length
        );
    }

    _drawPhrase(free, random) {
        const { form } = selectWeighted(free, (p) => p.weight, random);
        return selectRandom(this.phraseOptions[form], random);
    }

    _candidatesFor(result, key, options) {
        if (key === GIVEN_KEY) return this.firstNames.getPublishedChoices(result, options);
        if (WHOLE_SURNAME_KEYS.includes(key)) return this._surnameOptions(key);
        if (this.clanPairs.isOwnKey(key)) {
            const { surname } = this._sectionsOf(result);
            return this.clanPairs.getCandidates(surname, key, options);
        }
        const part = result.parts.find((p) => p.key === key);
        if (part?.phrase) return this.phraseOptions[part.phrase];
        return this.firstNames.getSlotCandidates(result, key, options);
    }

    // first name, "Than" and a qualifier, surname, then the phrases after the clan (FR11 p2's order)
    _assemble({ given, surname, phrases, sex }) {
        const phraseOf = (forms) => forms.flatMap((form) => phrases.filter((p) => p.phrase === form));
        const parts = [...given];
        const add = (own, connector, meanings = {}) => {
            for (const word of connector) {
                const isPunctuation = !/\w/.test(word);
                if (!isPunctuation) parts.push(structurePart(" ", parts.length));
                const { meaning: anySex, sources } = this.particles.get(word) ?? {};
                const meaning = anySex && (meanings[sex] ?? anySex);
                const key = isPunctuation ? phraseJointKey(parts.length) : phraseWordKey(own[0].key);
                parts.push(phraseWord(word, key, meaning && { meaning, sources }));
            }
            parts.push(structurePart(" ", parts.length), ...own);
        };
        for (const part of phraseOf(BEFORE_CLAN)) add([part], PHRASE_FORMS[part.phrase].connector(sex));
        if (surname[0]?.key === PARENT_SURNAME_KEY) {
            const { word, meanings } = this.rules.parentSurname;
            add(surname, [word], meanings);
        } else if (surname.length) add(surname, []);
        for (const part of phraseOf(AFTER_CLAN)) add([part], PHRASE_FORMS[part.phrase].connector(sex));
        const { text, fields } = this.firstNames.formatFirstName(given);
        const startsPair = (part) => part === surname[0] && isSlotComponent(part);
        const rest = parts.slice(given.length).map((p) => (startsPair(p) ? capitalize(p.text) : p.text));
        return { name: [text, ...rest].join(""), sex, subrace: this.rules.lineage, ...fields, parts };
    }
}

const servesBothSexes = (name, unisexSource) =>
    Boolean(unisexSource) && (!name.sex || name.sources.every((s) => s.title === unisexSource));

// The locks also carry the result's `shape` and `sex`, which aren't parts and have no phrase.
const lockedPhrases = (locks) => Object.values(locks).filter((part) => part.phrase);

const namesParent = (phrase) => PHRASE_FORMS[phrase.phrase].key === PARENT_PHRASE_KEY;

function heldPhraseKeys(phrases, surname) {
    const held = new Set(phrases.map((p) => PHRASE_FORMS[p.phrase].key));
    if (surname[0]?.key === PARENT_SURNAME_KEY) held.add(PARENT_PHRASE_KEY);
    return held;
}

const publishedClan = (c) => publishedNamePart(c, CLAN_KEY, "clan name", SECTION.FAMILY);
const parentSurname = (n) => publishedNamePart(n, PARENT_SURNAME_KEY, "parent's name", SECTION.FAMILY);
// Sourced: dwarves reuse names (5e PHB p16), so leave the bearer's own name among the parents.
function phraseOptionsOf(form, words, given) {
    const spec = PHRASE_FORMS[form];
    const entries = spec.use
        ? words.filter((w) => w.use === spec.use)
        : given.filter((n) => !spec.parentSex || !n.sex || n.sex === SEX.UNISEX || n.sex === spec.parentSex);
    return entries.map((entry) => ({ ...phrasePart(entry, spec), phrase: form }));
}

// A qualifier is English ("the Grim") and a place is named, not translated, so both are in the Common form.
const phrasePart = (entry, spec) => ({
    ...publishedPart(entry, spec.key, spec.role, SECTION.PHRASE),
    ...publishedDescription(entry),
    ...(spec.use ? { form: "common" } : {})
});
