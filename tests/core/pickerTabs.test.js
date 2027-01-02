import { beforeEach, describe, expect, it } from "vitest";
import { getLocks } from "../../js/core/nameEditing.js";
import { isSamePart, isSlotComponent, KIND } from "../../js/core/nameParts.js";
import { getPickerTabs } from "../../js/core/pickerTabs.js";
import { SUBRACES } from "../../js/core/species.js";
import { createCheckedGeneratorFor, expectNameIsParts, readSpeciesData, stylesOf } from "../helpers/nameData.js";
import { seededRandom } from "../helpers/random.js";

// Sampling: per lineage, SAMPLE rolls from SEED_BASE: each style with Wild Magic, then each without, and again.
const data = readSpeciesData();
const SEED_BASE = 32700;
const SAMPLE = 8;
const PICKED = 5; // options chosen per list, spread over it
const REOPENED = 2; // of those, how many have their list built again, which takes most of the time
const NONE = new Set();

const spread = (items, count) => items.filter((_, i) => i % Math.ceil(items.length / count) === 0);
const componentsOf = (result, { section }) =>
    result.parts.filter((part) => part.section === section && isSlotComponent(part));
const laterThan = (result, part) =>
    componentsOf(result, part).slice(componentsOf(result, part).findIndex(({ key }) => key === part.key) + 1);
const earlierThan = (result, part) => componentsOf(result, part).slice(0, -1 - laterThan(result, part).length);
const currentOf = (tabs) => tabs.find((tab) => tab.isCurrent);
const textOf = (part) => `${part.text} (${part.meaning ?? ""})`;

describe.each(SUBRACES)("%s picker", (subrace) => {
    let gen;
    beforeEach(() => {
        gen = createCheckedGeneratorFor(data)(subrace);
    });
    const styles = stylesOf(subrace);
    function* rolls() {
        for (let i = 0; i < SAMPLE; i++) {
            const random = seededRandom(SEED_BASE + i);
            const options = { expanded: Math.floor(i / styles.length) % 2 === 0, random };
            const result = gen.generate({ style: styles[i % styles.length], ...options });
            yield { result, options, label: `${subrace} seed ${SEED_BASE + i}, ${result.name}` };
        }
    }
    /** Every component with others after it. */
    function* followedComponents() {
        for (const roll of rolls()) {
            for (const part of roll.result.parts.filter(isSlotComponent)) {
                if (laterThan(roll.result, part).length) yield { ...roll, part, label: `${roll.label}, ${part.key}` };
            }
        }
    }
    const open = (result, part, locked, options) => currentOf(getPickerTabs(gen, result, part.key, locked, options));

    it("offers tabs only on a whole name or a first component", () => {
        for (const { result, options, label } of rolls()) {
            for (const part of result.parts.filter((p) => p.kind !== KIND.JOINT)) {
                const isLater = isSlotComponent(part) && componentsOf(result, part)[0] !== part;
                const tabs = getPickerTabs(gen, result, part.key, NONE, options);
                if (isLater) expect(tabs, `${label}, ${part.key}`).toHaveLength(1);
                expect(tabs.filter((tab) => tab.isCurrent)).toHaveLength(1);
            }
        }
    });

    it("lists the same components whatever the later ones are, each once, the current one among them", () => {
        for (const { result, options, part, label } of followedComponents()) {
            const { options: listed, unavailable, change } = open(result, part, NONE, options);
            const texts = listed.map(textOf);
            expect(new Set(texts).size, label).toBe(texts.length);
            expect(
                listed.filter((o) => isSamePart(o, part)),
                label
            ).toHaveLength(1);
            expect(unavailable.size, label).toBe(0);
            for (const choice of spread(listed, REOPENED)) {
                const changed = change(choice);
                const own = componentsOf(changed, part)[earlierThan(result, part).length];
                // a name that lost its later components has nothing to fit, so it may take endings a longer one cannot
                if (!laterThan(changed, own).length) continue;
                const again = new Set(open(changed, own, NONE, options).options.map(textOf));
                const lost = texts.filter((text) => !again.has(text));
                // the part shown is always listed, even one the list would not offer
                expect(
                    lost.filter((text) => text !== textOf(part)),
                    `${label} to ${changed.name}`
                ).toEqual([]);
            }
        }
    });

    it("keeps every other part when the choice fits, and redraws only later components when it does not", () => {
        for (const { result, options, part, label } of followedComponents()) {
            const fitting = gen.optionsFor(result, part.key, options);
            const tab = open(result, part, NONE, options);
            const fittingTexts = new Set(fitting.map(textOf));
            const fits = (choice) => fittingTexts.has(textOf(choice));
            const misfits = tab.options.filter((choice) => !fits(choice));
            for (const choice of [...spread(fitting, PICKED), ...spread(misfits, PICKED)]) {
                const changed = tab.change(choice);
                const where = `${label} to ${choice.text}`;
                expect(changed, where).not.toBeNull();
                expectNameIsParts(changed, where);
                const at = earlierThan(result, part).length;
                const now = componentsOf(changed, part);
                expect(now[at].text, where).toBe(choice.text);
                expect(now.slice(0, at).map(textOf), where).toEqual(earlierThan(result, part).map(textOf));
                const others = (name) =>
                    name.parts.filter((p) => p.section !== part.section && p.kind !== KIND.JOINT).map((p) => p.text);
                expect(others(changed), where).toEqual(others(result));
                if (fits(choice))
                    expect(now.slice(at + 1).map(textOf), where).toEqual(laterThan(result, part).map(textOf));
            }
        }
    });

    it("lists the same components while a later one is locked, and keeps the locked one or refuses the choice", () => {
        for (const { result, options, part, label } of followedComponents()) {
            const all = open(result, part, NONE, options).options.map(textOf);
            for (const { key: lockedKey } of laterThan(result, part)) {
                const locked = new Set([lockedKey]);
                const where = `${label}, ${lockedKey} locked`;
                const { options: listed, unavailable, change } = open(result, part, locked, options);
                expect(listed.map(textOf), where).toEqual(all);
                for (const choice of spread([...unavailable], PICKED)) expect(change(choice), where).toBeNull();
                const available = listed.filter((choice) => !unavailable.has(choice));
                for (const choice of spread(available, PICKED)) {
                    const changed = change(choice);
                    expect(changed, `${where} to ${choice.text}`).not.toBeNull();
                    expect(getLocks(changed, locked)[lockedKey]?.text, where).toBe(
                        getLocks(result, locked)[lockedKey].text
                    );
                }
            }
        }
    });

    it("rules out only what every later component, when all are locked, does not fit", () => {
        for (const { result, options, part, label } of followedComponents()) {
            const locked = new Set(laterThan(result, part).map(({ key }) => key));
            const { options: listed, unavailable } = open(result, part, locked, options);
            const available = listed.filter((choice) => !unavailable.has(choice)).map(textOf);
            expect(available, label).toEqual(gen.optionsFor(result, part.key, options).map(textOf));
        }
    });

    it("says later components may change only when one of them is unlocked", () => {
        for (const { result, options, label } of rolls()) {
            for (const part of result.parts.filter((p) => p.kind !== KIND.JOINT)) {
                const later = isSlotComponent(part) ? laterThan(result, part).map(({ key }) => key) : [];
                const where = `${label}, ${part.key}`;
                expect(open(result, part, NONE, options).redrawsLater, where).toBe(later.length > 0);
                expect(open(result, part, new Set(later), options).redrawsLater, where).toBe(false);
                if (later.length > 1)
                    expect(open(result, part, new Set([later[0]]), options).redrawsLater, where).toBe(true);
            }
        }
    });

    it("keeps a locked component under its own key", () => {
        for (const { result, options, part, label } of followedComponents()) {
            const { options: listed } = open(result, part, new Set([part.key]), options);
            const underKey = open(result, part, NONE, options).options.filter(({ key }) => key === part.key);
            expect(listed.map(textOf), label).toEqual(underKey.map(textOf));
            expect([...new Set(listed.map(({ key }) => key))], label).toEqual([part.key]);
        }
    });

    it("lists every component of a name made with Wild Magic after it is turned off", () => {
        for (const { result, options, part, label } of followedComponents()) {
            if (part.method !== "split") continue;
            const tab = open(result, part, NONE, { ...options, expanded: false });
            const refused = spread(tab.options, PICKED).filter((choice) => !tab.change(choice));
            expect(refused.map(textOf), label).toEqual([]);
        }
    });
});

// Rare enough for the sample to miss. Each names the roll it expects: if the data changes it, find another such name.
describe("picker examples", () => {
    const roll = (subrace, seed, style, expanded, name) => {
        const gen = createCheckedGeneratorFor(data)(subrace);
        const result = gen.generate({ style, expanded, random: seededRandom(seed) });
        expect(result.name).toBe(name);
        return { gen, result };
    };
    const open = ({ gen, result }, key, { locked = [], expanded = true, random = seededRandom(9) } = {}) => {
        const tab = currentOf(getPickerTabs(gen, result, key, new Set(locked), { expanded, random }));
        const find = (text) => tab.options.find((option) => option.text === text);
        return {
            texts: tab.options.map(({ text }) => text),
            isUnavailable: (text) => tab.unavailable.has(find(text)),
            changeTo: (text) => tab.change(find(text))
        };
    };
    const rollLesyasan = () => roll("high-elf", 1, "feminine", true, "Lesyasan Lannodel");

    it("lists a long component that leaves room for only a short one", () => {
        expect(open(rollLesyasan(), "t0").texts).toContain("aubaudamei");
    });

    it("lists as much for a name made with Wild Magic after it is turned off", () => {
        const name = rollLesyasan();
        expect(open(name, "t0", { expanded: false }).texts).toEqual(open(name, "t0").texts);
    });

    it("replaces an unlocked component after a locked one to fit the choice", () => {
        const picker = open(rollLesyasan(), "t0", { locked: ["t1"] });
        expect(picker.isUnavailable("amberamon")).toBe(false);
        expect(picker.changeTo("amberamon").parts.find(({ key }) => key === "t1").text).toBe("ya");
    });

    it("rules out a first surname component that a locked later one does not fit", () => {
        const name = roll("high-elf", 19, "feminine", true, "Jhauryth Baniaronkedel");
        expect(open(name, "n0", { locked: ["n1"] }).isUnavailable("argentres")).toBe(true);
    });

    it("finds a surname for the choice when every draw fails", () => {
        const name = roll("high-elf", 24, "unisex", true, "Errall Lightoak");
        expect(open(name, "w0", { expanded: false, random: () => 0 }).changeTo("ya")).not.toBeNull();
    });

    it("rules out a Draconic word that the locked word joined to it does not fit", () => {
        const name = roll("bahamut", 28, "feminine", false, "Ssissthsverak ux Terunt");
        expect(open(name, "d0", { locked: ["d1"], expanded: false }).isUnavailable("darss")).toBe(true);
    });

    it("keeps a later component that still fits when one before it is replaced", () => {
        const name = roll("svirfneblin", 9, "masculine", true, "Chikvirmot Longroot");
        const { parts } = open(name, "g0", { random: seededRandom(4) }).changeTo("ran");
        expect(parts.find(({ key }) => key === "g1").text).not.toBe("vir");
        expect(parts.find(({ key }) => key === "g2").text).toBe("mot");
    });
});
