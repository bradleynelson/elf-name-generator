import { beforeEach, describe, expect, it } from "vitest";
import { selectRandom } from "../../js/core/random.js";
import { SUBRACES } from "../../js/core/species.js";
import { fixedRandom, seededRandom } from "../helpers/random.js";
import { getLocks } from "../../js/core/nameEditing.js";
import { isLockableWord, isSamePart, KIND, SECTION } from "../../js/core/nameParts.js";
import { createCheckedGeneratorFor, expectNameIsParts, readSpeciesData, stylesOf } from "../helpers/nameData.js";

// Sampling: per lineage, SAMPLE rolls (seeds from SEED_BASE, styles cycled), each re-rolled under LOCK_SHARES, pressed
// through every offered structure control, and rebuilt with one part swapped for another picker option.
const data = readSpeciesData();
const LOCK_SHARES = [0.3, 0.6, 1]; // share of the lockable parts kept; 1 is the "everything locked" extreme
const SEED_BASE = 61000;
const SAMPLE = 200;
const PICKER_SAMPLE = 40; // rolls that also get the (slower) part-picker swap
const OFFERED_SAMPLE = 12; // offered parts tried per slot, drawn from the picker's list
const SWITCH_SAMPLE = 4; // rolls whose kind switches are opened under several random sources
// no clan or phrase (wild dwarves), no surname (Bedine, Ulutiun, tieflings), or always every part (dragonborn, goliaths,
// Shou, Kozakurans), so nothing to add or take away
const WITHOUT_CONTROLS = new Set([
    "wild-dwarf",
    "tymanther",
    "bahamut",
    "bedine",
    "kozakuran",
    "shou",
    "ulutiun",
    "goliath",
    "infernal",
    "virtue"
]);

// the parts a visitor can choose and lock: name components, a whole surname or house; never the joins between them
const isLockable = (part) =>
    /^([tnfgdkcw]\d+|nickname|family|house|given|clan|parent_surname|qualifier|parent|ancestor|place|surname|epithet|ux)$/.test(
        part.key
    );
// the word that brings in a phrase is a joint too, with a lock but no choices
const hasLock = (part) => isLockable(part) || isLockableWord(part);

/** Rule 1 and 3: the name is its parts, and every part carries what the UI reads. */
function expectWellFormed(result, label) {
    expectNameIsParts(result, label);
    const keys = result.parts.map((p) => p.key);
    expect(new Set(keys).size, `${label}: duplicate part keys ${keys}`).toBe(keys.length);
    for (const part of result.parts) {
        const where = `${label}: ${result.name}, part ${part.key} (${part.role})`;
        expect(typeof part.key === "string" && part.key !== "", where).toBe(true);
        expect(typeof part.role === "string" && part.role !== "", where).toBe(true);
        expect(typeof part.text === "string" && part.text !== "", where).toBe(true);
        // where it sits and what it is: the app and the page read these, never the key or role
        expect(Object.values(SECTION), where).toContain(part.section);
        expect(Object.values(KIND), where).toContain(part.kind);
        expect(part.kind === KIND.JOINT, `${where}: a joint has no choices and nothing else is a joint`).toBe(
            !isLockable(part)
        );
        if (!isLockable(part)) continue; // joins and structure carry no source
        // provenance: a published or table part names its sources, a split one its names and their books;
        // a table part also its meaning, unless its table gives none
        const hasSources = part.sources?.length > 0 && part.sources.every((s) => typeof s.title === "string");
        const hasProvenance =
            (["published", "table"].includes(part.method) && hasSources) ||
            (part.method === "split" && part.from?.length > 0 && hasSources) ||
            (part.method === "derived" && typeof part.from === "string" && part.rule && hasSources) ||
            (part.method === undefined && hasSources && typeof part.meaning === "string" && part.meaning !== "");
        expect(hasProvenance, `${where}: no provenance ${JSON.stringify(part)}`).toBe(true);
    }
}

/** Rule 2: every locked part ({ key: text }) is still in the result, in its place, with the same text. */
function expectLocksKept(result, expected, label) {
    for (const [key, text] of expected) {
        const kept = result.parts.find((p) => p.key === key);
        expect(kept?.text, `${label}: ${result.name} lost locked ${key}`).toBe(text);
    }
}

// up to `count` items from the whole list, not its start: a small lineage's first openings may each fit one ending
const spread = (items, count) => items.filter((_, i) => i % Math.ceil(items.length / count) === 0);
const optionTexts = (tab) => ({ kind: tab.kind, texts: tab.options.map((p) => p.text) });
const lockedTexts = (result, keys) => new Map(result.parts.filter((p) => keys.has(p.key)).map((p) => [p.key, p.text]));

describe.each(SUBRACES)("%s generator invariants", (subrace) => {
    // A new generator for every test: generators remember recent names, and one elf generator serves all four
    // elf lineages, so a shared one would let a test's sample depend on which tests ran before it.
    let gen;
    const styles = stylesOf(subrace);
    // part tabs are optional: a generator offers them only when a part has several kinds
    const hasPartTabs = Boolean(createCheckedGeneratorFor(data)(subrace).getPartTabs);
    beforeEach(() => {
        gen = createCheckedGeneratorFor(data)(subrace);
    });
    // rolls and locks stay in step with this lineage's seeds
    const options = (i, random) => ({ subrace, style: styles[i % styles.length], random });
    const isWild = (i) => i % 2 === 0;
    // The picker tests read the same rolls, every other one with Wild Magic, and the same lists: an elf list takes long
    // to build. They come from a generator of their own, in order, so they are the same whichever test asks first.
    const pickerGen = createCheckedGeneratorFor(data)(subrace);
    const pickerRolls = [];
    const pickerRoll = (i) => {
        while (pickerRolls.length <= i) {
            const next = pickerRolls.length;
            const random = seededRandom(SEED_BASE + next);
            const start = pickerGen.generate({ ...options(next, random), expanded: isWild(next) });
            const all = new Set(start.parts.filter(isLockable).map((p) => p.key));
            pickerRolls.push({ start, all, lists: new Map() });
        }
        const { start, all, lists } = pickerRolls[i];
        const offeredFor = (key) => {
            if (!lists.has(key)) lists.set(key, pickerGen.optionsFor(start, key, { expanded: isWild(i) }));
            return lists.get(key);
        };
        return { random: seededRandom(SEED_BASE + SAMPLE + i), start, all, offeredFor };
    };

    it("builds well-formed names from plain rolls", () => {
        for (let i = 0; i < SAMPLE; i++) {
            const result = gen.generate(options(i, seededRandom(SEED_BASE + i)));
            expectWellFormed(result, `${subrace} seed ${SEED_BASE + i}`);
        }
    });

    it("refuses a gender that does not exist", () => {
        expect(() => gen.generate({ style: "sideways", random: seededRandom(SEED_BASE) })).toThrow();
    });

    it("never changes a joint through the picker, as that would put a part's choice in place of a space", () => {
        for (let i = 0; i < PICKER_SAMPLE; i++) {
            const result = gen.generate(options(i, seededRandom(SEED_BASE + i)));
            const choice = { ...result.parts.find(isLockable), text: "Swapped" };
            for (const joint of result.parts.filter((p) => p.kind === KIND.JOINT)) {
                const label = `${subrace} seed ${SEED_BASE + i}, ${result.name}, ${joint.key}`;
                expect(gen.generatePartChange(result, joint.key, choice), label).toBeNull();
            }
        }
    });

    it("keeps locked parts through rolls and finishes, whatever is locked", () => {
        for (let i = 0; i < SAMPLE; i++) {
            const random = seededRandom(SEED_BASE + i);
            const start = gen.generate(options(i, random));
            const share = LOCK_SHARES[i % LOCK_SHARES.length];
            const keys = new Set(start.parts.filter((p) => hasLock(p) && random() < share).map((p) => p.key));
            if (share === 1) start.parts.filter(hasLock).forEach((p) => keys.add(p.key));
            const label = `${subrace} seed ${SEED_BASE + i}, locked ${[...keys]}`;
            const expected = lockedTexts(start, keys);
            const locks = getLocks(start, keys);
            // a roll may reshape the name; an edit through the picker keeps the shape. Neither may throw (rule 4: the
            // retry limit is not exhausted) or lose a locked part.
            for (const reshape of [true, false]) {
                const result = gen.generate({ ...options(i, random), reshape, locks });
                expectWellFormed(result, label);
                expectLocksKept(result, expected, label);
            }
        }
    });

    it("keeps locked parts through every offered + / - change, repeatedly", () => {
        let pressed = 0;
        for (let i = 0; i < SAMPLE; i++) {
            const random = seededRandom(SEED_BASE + i);
            let result = gen.generate(options(i, random));
            const share = LOCK_SHARES[i % LOCK_SHARES.length];
            const keys = new Set(result.parts.filter((p) => hasLock(p) && random() < share).map((p) => p.key));
            const expected = lockedTexts(result, keys);
            const label = `${subrace} seed ${SEED_BASE + i}, locked ${[...keys]}`;
            // press up to four offered controls in a row, so a change is also made on an already changed name
            for (let step = 0; step < 4; step++) {
                const offered = gen.getStructureControls(result, keys, { random });
                if (!offered.length) break;
                const { control } = offered[Math.floor(random() * offered.length)];
                const changed = gen.generateStructureChange(result, control, { locked: keys, random });
                expect(changed, `${label}: ${control} was offered but failed on ${result.name}`).not.toBeNull();
                expectWellFormed(changed, `${label}, ${control}`);
                expectLocksKept(changed, expected, `${label}, ${control}`);
                result = changed;
                pressed++;
            }
        }
        if (WITHOUT_CONTROLS.has(subrace)) expect(pressed).toBe(0);
        else expect(pressed, "the sample must press controls, or this proves nothing").toBeGreaterThan(SAMPLE);
    });

    it("builds a name when one part is swapped for a picker option with the rest locked", () => {
        let swapped = 0;
        for (let i = 0; i < PICKER_SAMPLE; i++) {
            const random = seededRandom(SEED_BASE + i);
            const start = gen.generate(options(i, random));
            const all = new Set(start.parts.filter(isLockable).map((p) => p.key));
            const key = [...all][Math.floor(random() * all.size)];
            const choices = gen.optionsFor(start, key);
            const choice = choices[Math.floor(random() * choices.length)];
            if (!choice) continue;
            const label = `${subrace} seed ${SEED_BASE + i}, swap ${key} to ${choice.text}`;
            const keep = new Set([...all].filter((k) => k !== key));
            const result = gen.generatePartChange(start, key, choice);
            expect(result, label).not.toBeNull();
            expectWellFormed(result, label);
            expectLocksKept(result, lockedTexts(start, keep), label);
            expect(result.parts.find((p) => p.key === key)?.text, label).toBe(choice.text);
            swapped++;
        }
        expect(swapped, "the sample must swap parts, or this proves nothing").toBeGreaterThan(PICKER_SAMPLE / 2);
    });

    it("never offers the same choice twice in a list", () => {
        // the same letters with another meaning are another choice (the dwarven "rim" is King or Spear)
        const choiceOf = ({ text, meaning }) => `${text.toLowerCase()} (${meaning})`;
        for (let i = 0; i < SAMPLE / 10; i++) {
            const { random, start, all, offeredFor } = pickerRoll(i);
            const settings = { expanded: isWild(i), random };
            for (const key of all) {
                const tabs = gen.getPartTabs?.(start, key, new Set(), settings) ?? [];
                for (const list of [offeredFor(key), ...tabs.map((tab) => tab.options)]) {
                    const seen = new Set();
                    const repeated = list.map(choiceOf).filter((choice) => seen.size === seen.add(choice).size);
                    expect(repeated, `${start.name}, ${key}`).toEqual([]);
                }
            }
        }
    });

    it("offers every part another roll put in the slot that a roll keeping the rest accepts, and the current one", () => {
        let checked = 0;
        for (let i = 0; i < PICKER_SAMPLE; i++) {
            const { random, start, all, offeredFor } = pickerRoll(i);
            const donor = gen.generate({ ...options(i, random), expanded: isWild(i) });
            for (const key of all) {
                const current = start.parts.find((p) => p.key === key);
                const offered = offeredFor(key);
                const label = `${subrace} seed ${SEED_BASE + i}, ${start.name}, ${key}`;
                expect(
                    offered.filter((o) => isSamePart(o, current)),
                    `${label}: current part`
                ).toHaveLength(1);
                const other = donor.parts.find((p) => p.key === key);
                const isComparable = other?.role === current.role && other.method === current.method;
                if (!isComparable) continue;
                let accepted;
                try {
                    accepted = gen.generate({
                        ...options(i, random),
                        locks: { ...getLocks(start, all), [key]: other }
                    });
                } catch {
                    continue;
                }
                expect(accepted.parts.find((p) => p.key === key)?.text).toBe(other.text);
                const listed = offered.some((o) => isSamePart(o, other));
                expect(listed, `${label}: ${other.text} builds ${accepted.name} but is not offered`).toBe(true);
                checked++;
            }
        }
        // a wild dwarf name has a single part (no clan), so at least one comparison per two rolls
        expect(checked, "the sample must compare parts, or this proves nothing").toBeGreaterThan(PICKER_SAMPLE / 2);
    });

    function* switchCases() {
        for (let i = 0; i < SWITCH_SAMPLE; i++) {
            const start = gen.generate({ ...options(i, seededRandom(SEED_BASE + i)), expanded: true });
            for (const part of start.parts.filter(isLockable)) yield { start, part, seed: SEED_BASE + i };
        }
    }

    // a switch is a part change, not a roll: no length preference or draw decides what the other tab lists
    it.runIf(hasPartTabs)(
        "lists the same options on a kind switch's other tab on every open, and each one switches",
        () => {
            const wildMagic = (random) => ({ expanded: true, random });
            for (const { start, part, seed } of switchCases()) {
                const otherTabs = (random) =>
                    gen.getPartTabs(start, part.key, new Set(), wildMagic(random)).filter((t) => !t.isCurrent);
                const first = otherTabs(fixedRandom(0));
                const label = `${subrace} seed ${seed}, ${start.name}, ${part.key}`;
                for (const random of [fixedRandom(0.9999), seededRandom(seed)]) {
                    expect(otherTabs(random).map(optionTexts), label).toEqual(first.map(optionTexts));
                }
                const random = seededRandom(seed);
                const refused = first.flatMap((tab) =>
                    tab.options.filter((o) => !gen.generateKindChange(start, part.key, o, wildMagic(random)))
                );
                expect(
                    refused.map((o) => o.text),
                    `${label}: listed but refused`
                ).toEqual([]);
            }
        }
    );

    it.runIf(hasPartTabs)(
        "draws a switch's constructed name as a roll does, so one opening builds different names",
        () => {
            const random = seededRandom(SEED_BASE);
            const wildMagic = { expanded: true, random };
            for (const { start, part, seed } of switchCases()) {
                const constructed = gen
                    .getPartTabs(start, part.key, new Set(), wildMagic)
                    .find((t) => !t.isCurrent && t.kind === "constructed");
                // a search alone would build the same name from an opening every time
                const namesFrom = (opening) =>
                    new Set(
                        Array.from(
                            { length: 20 },
                            () => gen.generateKindChange(start, part.key, opening, wildMagic)?.name
                        )
                    ).size;
                const label = `${subrace} seed ${seed}, ${start.name}, ${part.key}`;
                if (constructed)
                    expect(Math.max(...spread(constructed.options, 5).map(namesFrom)), label).toBeGreaterThan(1);
            }
        }
    );

    it("offers only parts that a roll keeping the rest accepts in the slot", () => {
        let checked = 0;
        for (let i = 0; i < PICKER_SAMPLE; i++) {
            const { random, start, all, offeredFor } = pickerRoll(i);
            for (const key of all) {
                const offered = offeredFor(key);
                const tried = Array.from({ length: OFFERED_SAMPLE }, () => selectRandom(offered, random));
                for (const choice of new Set(tried.filter(Boolean))) {
                    const label = `${subrace} seed ${SEED_BASE + i}, ${start.name}, ${key} offered ${choice.text}`;
                    let accepted;
                    try {
                        accepted = gen.generate({
                            ...options(i, random),
                            locks: { ...getLocks(start, all), [key]: choice }
                        });
                    } catch (error) {
                        expect.fail(`${label}: a roll refuses it (${error.message})`);
                    }
                    expect(accepted.parts.find((p) => p.key === key)?.text, label).toBe(choice.text);
                    checked++;
                }
            }
        }
        expect(checked, "the sample must try offered parts, or this proves nothing").toBeGreaterThan(PICKER_SAMPLE);
    });
});
