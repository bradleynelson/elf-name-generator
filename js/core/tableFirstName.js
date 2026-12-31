import { FirstNamePools } from "./FirstNamePools.js?v=4.12.2";
import { GIVEN_KEY } from "./FirstNames.js?v=4.12.2";
import { JoinedTableBuilder } from "./JoinedTableBuilder.js?v=4.12.2";
import { NameSection } from "./SectionedNames.js?v=4.12.2";
import { NAME_TYPE } from "./speciesData.js?v=4.12.2";
import { SplitComponents } from "./splitComponents.js?v=4.12.2";
import { GIVEN_SLOT, SECTION } from "./nameParts.js?v=4.12.2";

/**
 * A lineage's first name, published or built from the components of its printed table, whose consonants meet as they do
 * inside its published first names.
 * @param {{ names: Object[], tables: Object[], split: Object, sources: Object[] }} data - as generators.js gives it
 * @param {{ joining: import("./JoinedTableBuilder.js?v=4.12.2").JoiningRules, lengthShares: number[] }} rules
 * @returns {{ section: NameSection, given: Object[], table: Object, clusters: Set<string> }} the section, the published
 *   first names, and the table and consonant clusters that a family name built alike needs
 */
export function createTableFirstName({ names, tables, split, sources }, { joining, lengthShares }) {
    const table = tables.find(({ type }) => type === NAME_TYPE.GIVEN);
    const given = names.filter(({ type }) => type === NAME_TYPE.GIVEN);
    const { clusters } = new SplitComponents(split.given, { names: given, sources });
    const place = { ...GIVEN_SLOT, keyPrefix: "g" };
    const section = new NameSection(
        { key: GIVEN_KEY, role: "first name", section: SECTION.GIVEN, shapeField: "shape" },
        new FirstNamePools(given),
        new JoinedTableBuilder(table, place, { joining, clusters, lengthShares })
    );
    return { section, given, table, clusters };
}
