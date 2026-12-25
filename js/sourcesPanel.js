// The name card's sources panel: where each part of the name comes from, with its books.
import {
    capitalize,
    formatPartLabel,
    givenPartsOf,
    groupWords,
    hasKnownMeaning,
    hasListMeaning,
    KIND,
    METHOD,
    SECTION
} from "./core/nameStructure.js?v=4.7.0";
import { formatLoreLinkText, getLineage, getLoreId, getSpeciesName } from "./core/species.js?v=4.7.0";
import { CITED_NAMES } from "./core/splitComponents.js?v=4.7.0";
import { $, button, element } from "./dom.js?v=4.7.0";

const ED_GREENWOOD = "Ed Greenwood";
// creators whose titles name them (a forum answer by Ed Greenwood, a blog by Erin M. Evans); any other creator source is Ed's
const CREDITED_CREATORS = [ED_GREENWOOD, "Erin M. Evans"];
const creatorNamedIn = (title) => CREDITED_CREATORS.find((creator) => title.includes(creator));

/** The creator a source comes from, or undefined for a book. */
export const getCreatorOf = ({ title, authority }) =>
    authority === "creator" ? (creatorNamedIn(title) ?? ED_GREENWOOD) : undefined;

/** A book's title as credited: Ed Greenwood's own sources say so, unless the title already names its author. */
export const formatSourceTitle = (source) =>
    getCreatorOf(source) && !creatorNamedIn(source.title) ? `${source.title} (Ed Greenwood’s own)` : source.title;

const plural = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`;

export function renderSources(result) {
    // a species whose published names carry no meanings says so, so an empty meaning is not taken for a fault
    const { meaningsNote } = getLineage(result.subrace)?.species ?? {};
    const note = meaningsNote && !result.parts.some(hasKnownMeaning) ? [element("p", "panel-note", meaningsNote)] : [];
    $("nameSources").replaceChildren(...note, ...formatSourceRows(result).map(renderRow), ...renderLoreLink(result));
}

// a record with a lineage no species offers (saved by another version) has no lore to point to
function renderLoreLink({ subrace }) {
    const speciesName = getSpeciesName(subrace);
    if (!speciesName) return [];
    const link = element("a", null, formatLoreLinkText(speciesName));
    link.href = `#${getLoreId(speciesName)}`;
    const node = element("p", "name-sources-lore");
    node.append(link);
    return [node];
}

function renderRow(row) {
    const node = element("div", "name-sources-row");
    const value = element("div", "name-sources-value");
    const text = element("p", "name-sources-text", row.text);
    if (row.names) renderCutFrom(text, row);
    if (row.asIn) text.append(" as in ", ...renderList(row.asIn, (name) => name, NAME_LIST));
    if (row.note) text.append(`. ${row.note}`);
    value.append(text);
    // a rule's book joins the source line, as a meaning's does; a part with no books (a joining letter) gives it a line
    if (row.sources?.length) value.append(renderSourceLine(row));
    else if (row.ruleFrom) {
        const line = element("p", "name-sources-from", "rule from ");
        line.append(element("cite", null, row.ruleFrom));
        value.append(line);
    }
    if (row.from) value.append(element("p", "name-sources-from", row.from));
    node.append(element("span", "name-sources-label", row.label), value);
    return node;
}

function renderCutFrom(text, { names, sample }) {
    if (!sample) return text.append(" cut from ", ...renderList(names, (name) => name, NAME_LIST));
    const totals =
        sample.names === undefined ? "names" : `${plural(sample.names, "name")} in ${plural(sample.books, "book")}`;
    text.append(` cut from ${totals}; examples: `, ...renderList(names, (name) => name, EXAMPLE_LIST));
}

function renderSourceLine({ sources, pronunciationFrom, meaningFrom, meaningsFrom = [], ruleFrom, sample }) {
    const line = element("p", "name-sources-from");
    const books = element("span", "name-sources-books");
    if (sample) books.append("in the examples: ");
    books.append(...renderList(sources, (source) => element("cite", null, formatSourceTitle(source)), SOURCE_LIST));
    line.append(books);
    if (pronunciationFrom) line.append(" · pronunciation from ", element("cite", null, pronunciationFrom));
    if (meaningFrom) line.append(" · meaning from ", element("cite", null, meaningFrom));
    if (meaningsFrom.length) {
        line.append(" · meanings from ");
        meaningsFrom.forEach((title, index) => line.append(...(index ? ["; "] : []), element("cite", null, title)));
    }
    if (ruleFrom) line.append(" · rule from ", element("cite", null, ruleFrom));
    return line;
}

const NAME_LIST = { shown: 2, separator: ", ", last: " and ", noun: " names" };
const EXAMPLE_LIST = { ...NAME_LIST, noun: " examples" };
const SOURCE_LIST = { shown: 1, separator: "; ", last: "; ", noun: "" };

// everything shows when only one more would be hidden, so there is never an "and 1 more"
function renderList(items, show, { shown: limit, separator, last, noun }) {
    const shown = items.length <= limit + 1 ? items.length : limit;
    const rest = items.slice(shown);
    const first = items.slice(0, shown).flatMap((item, n) => {
        if (!n) return [show(item)];
        return [!rest.length && n === shown - 1 ? last : separator, show(item)];
    });
    if (!rest.length) return first;
    const more = element("span", "name-sources-rest");
    more.hidden = true;
    more.append(...rest.flatMap((item) => [separator, show(item)]));
    const count = `and ${rest.length} more${noun}`;
    const toggle = button("name-sources-more", count, null, () => {
        const isOpen = toggle.getAttribute("aria-expanded") !== "true";
        toggle.setAttribute("aria-expanded", String(isOpen));
        toggle.textContent = isOpen ? "show fewer" : count;
        more.hidden = !isOpen;
    });
    toggle.setAttribute("aria-expanded", "false");
    toggle.title = more.textContent.slice(separator.length);
    return [...first, more, toggle];
}

function formatSourceRows(result) {
    // a component that is a whole word on its own is no word's start or end
    const wholeWords = new Set(groupWords(result.parts).flatMap((word) => (word.length === 1 ? word : [])));
    const shownOf = (part, index) =>
        wholeWords.has(index) ? part.text : (AFFIXED[part.kind]?.(part.text) ?? part.text);
    const rows = result.parts.flatMap((part, index) => formatPartRows(part, shownOf(part, index)));
    if (result.published) {
        // the first name's parts give its place and length in the name (an elf compound name is two words, a dragonborn
        // clan comes before it)
        const start = result.parts.findIndex((p) => p.section === SECTION.GIVEN && p.kind !== KIND.JOINT);
        const before = result.parts
            .slice(0, start)
            .map((p) => p.text)
            .join("").length;
        const { length } = givenPartsOf(result)
            .map((p) => p.text)
            .join("");
        const personal = result.name.slice(before, before + length);
        const { sources } = result.published;
        const spoken = formatPronunciation({ ...result.published, text: personal });
        rows.unshift({ label: "Published name", text: personal, sources, ...spoken });
    }
    return rows.filter(Boolean);
}

const keepTogether = (text) => text.replaceAll(" ", " ");

// a split component cites only some of its names; records saved before `fromTotal` say so by citing the most
function formatSample({ from, fromTotal, sourcesTotal }) {
    const isSample = fromTotal === undefined ? from?.length >= CITED_NAMES : fromTotal > from.length;
    return isSample ? { names: fromTotal, books: sourcesTotal } : undefined;
}

const AFFIXED = { [KIND.PREFIX]: (text) => `${text}-`, [KIND.SUFFIX]: (text) => `-${text}` };

// one book is named only when it is not the one shown first
const otherBook = (title, { sources }) => (title !== sources[0]?.title ? title : undefined);

// a printed "AT-ee-ah" with a dot between narrow spaces that do not break, so it stays on one line
const dotSyllables = (pronunciation) => pronunciation.replaceAll("-", "\u202f·\u202f");

const formatPronunciation = (part) =>
    part.pronunciation
        ? {
              text: `${part.text} (${dotSyllables(part.pronunciation)})`,
              pronunciationFrom: otherBook(part.pronunciationSource, part)
          }
        : {};

const ROWS_BY_METHOD = {
    [METHOD.SPLIT]: (part, label, shown) => ({
        label,
        text: shown,
        names: part.from,
        sources: part.sources,
        sample: formatSample(part)
    }),
    [METHOD.PUBLISHED]: (part, label) => {
        const row = { label, text: part.text, note: part.note, sources: part.sources, ...formatPronunciation(part) };
        if (!part.meaningSource) return row;
        const meanings = [part, ...(part.otherMeanings ?? [])];
        const text = `${row.text} means ${meanings.map(({ meaning }) => `"${meaning}"`).join(" or ")}`;
        const titles = meanings.map(({ meaningSource }) => meaningSource);
        // meanings from different books name them in the same order, so a reader can tell which source says which
        if (new Set(titles).size > 1) return { ...row, text, meaningsFrom: titles };
        return { ...row, text, meaningFrom: otherBook(titles[0], part) };
    },
    [METHOD.COMPOSED]: formatComposedRows,
    [METHOD.DERIVED]: (part, label) => ({
        label,
        text: `${part.text}, the female form of the published male name ${part.from} (${part.rule})`,
        sources: part.sources,
        ruleFrom: part.basis
    })
};

/** A part's row (one per word for a composed family name), or null for an apostrophe or a space. */
function formatPartRows(part, shown) {
    const label = capitalize(formatPartLabel(part));
    const byMethod = ROWS_BY_METHOD[part.method];
    if (byMethod) return byMethod(part, label, shown);
    if (part.role === "joining letter") {
        const text = `-${part.text}- added so the components join smoothly`;
        return { label: "Joining letter", text, ruleFrom: part.basis };
    }
    // a particle of the names' own language ("yn"); the English words of a phrase carry no meaning
    if (part.kind === KIND.JOINT && part.meaning) {
        return { label, text: `${part.text} means "${part.meaning}"`, sources: part.sources };
    }
    return hasListMeaning(part) ? { label, text: `${shown} means "${part.meaning}"`, sources: part.sources } : null;
}

function formatComposedRows(part, label) {
    const [first, second] = part.words.map((word) => word.text.toLowerCase());
    if (part.words[0].names) {
        return part.words.map((word, n) => ({
            label: `${keepTogether(label)}, ${keepTogether(`${n ? "second" : "first"} word`)}`,
            text: `"${n ? second : first}"`,
            asIn: word.names,
            sources: word.sources
        }));
    }
    // names saved by earlier versions say only where the words come from, or nothing
    const from = part.wordsFrom && `words from ${part.wordsFrom}`;
    return { label, text: `${part.text}: "${first}" and "${second}"`, from };
}
