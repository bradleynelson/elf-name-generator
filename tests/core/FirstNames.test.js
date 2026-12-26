import { describe, expect, it } from "vitest";
import { FirstNames } from "../../js/core/FirstNames.js";
import { METHOD } from "../../js/core/nameParts.js";
import { cutPublishedNames } from "../../js/core/splitComponents.js";
import { publishedName } from "../helpers/nameData.js";

const names = ["Landor", "Tador"].map((text) => publishedName(text, "given", { sex: "male" }));
const firstNames = new FirstNames({ names, split: cutPublishedNames(names), sources: [] });
const shown = { sex: "male", parts: [{ key: "given", text: "Landor", method: METHOD.PUBLISHED }] };

describe("the components offered for a slot", () => {
    it("are none for a part the name lacks or one that is not a built component", () => {
        expect(firstNames.getSlotCandidates(shown, "g0")).toEqual([]);
        expect(firstNames.getSlotCandidates(shown, "given")).toEqual([]);
    });
});

describe("the Constructed tab's openings", () => {
    const openingsShown = () => {
        const tabs = firstNames.getTabs(shown, "given", new Set(), { expanded: true, own: () => [] });
        return tabs.find((tab) => tab.kind === "constructed").options;
    };

    it("are worked out once, however often the picker opens, as checking them all is slow", () => {
        const first = openingsShown();
        expect(first.length).toBeGreaterThan(0);
        expect(openingsShown()[0]).toBe(first[0]);
    });
});
