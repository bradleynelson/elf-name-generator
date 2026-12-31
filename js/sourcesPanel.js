import {
    capitalize,
    formatPartLabel,
    formatSectionText,
    givenPartsOf,
    groupWords,
    hasKnownMeaning,
    hasListMeaning,
    KIND,
    METHOD
} from "./core/nameParts.js?v=4.12.1";
import { formatLoreLinkText, getLineage, getLoreId, getSpeciesName } from "./core/species.js?v=4.12.1";
import { CITED_NAMES } from "./core/splitComponents.js?v=4.12.1";
import { $, button, element, icon } from "./dom.js?v=4.12.1";

const ED_GREENWOOD = "Ed Greenwood";
// These creators' titles name them (a forum answer by Ed Greenwood, a blog by Erin M. Evans). Credit any other creator
// source to Ed.
const CREDITED_CREATORS = [ED_GREENWOOD, "Erin M. Evans"];
const creatorNamedIn = (title) => CREDITED_CREATORS.find((creator) => title.includes(creator));

export const getCreatorOf = ({ title, authority }) =>
    authority === "creator" ? (creatorNamedIn(title) ?? ED_GREENWOOD) : undefined;

export const formatSourceTitle = (source) =>
    getCreatorOf(source) && !creatorNamedIn(source.title) ? `${source.title} (Ed Greenwood’s own)` : source.title;

const MARK_LABELS = {
    official: "official Forgotten Realms",
    creator: "creator or author",
    neutral: "setting-neutral",
    cosmology: "Realms cosmology",
    licensed: "licensed"
};

// Older saved names can't say which world a book is for, so don't call those official.
function getSourceKind({ authority, setting }) {
    if (authority === "creator" || authority === "licensed") return authority;
    if (setting === "neutral" || setting === "cosmology") return setting;
    return setting === "realms" ? "official" : null;
}

function renderMark(kind) {
    const mark = icon(`source-${kind}`);
    mark.setAttribute("class", "source-kind-mark");
    mark.removeAttribute("aria-hidden");
    mark.setAttribute("role", "img");
    mark.setAttribute("aria-label", MARK_LABELS[kind]);
    return mark;
}

function renderSourceTitle(source) {
    const kind = getSourceKind(source);
    const title = formatSourceTitle(source);
    if (!kind) return element("cite", null, title);
    const node = element("cite", `source-kind source-kind-${kind}`);
    // Keep the mark and the first word together, or a line can end on the mark.
    const [first, ...rest] = title.split(" ");
    const start = element("span", "source-kind-start");
    start.append(renderMark(kind), first);
    node.append(start, ["", ...rest].join(" "));
    return node;
}

const plural = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`;

export function renderSources(result) {
    // Say when a species' published names carry no meanings, or an empty meaning looks like a fault.
    const { meaningsNote } = getLineage(result.subrace)?.species ?? {};
    const note = meaningsNote && !result.parts.some(hasKnownMeaning) ? [element("p", "panel-note", meaningsNote)] : [];
    $("nameSources").replaceChildren(...note, ...formatSourceRows(result).map(renderRow), ...renderLoreLink(result));
}

// A record with a lineage no species offers (saved by another version) has no lore to point to.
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
    // Put a rule's book on the source line, as a meaning's is. A part with no books (a joining letter) gets a line for
    // it.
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

function renderSourceLine({
    sources,
    pronunciationFrom,
    descriptionFrom,
    meaningFrom,
    meaningsFrom = [],
    ruleFrom,
    sample
}) {
    const line = element("p", "name-sources-from");
    const books = element("span", "name-sources-books");
    books.append(...renderList(sources, renderSourceTitle, SOURCE_LIST));
    if (sample) line.append("examples from: ");
    line.append(books);
    if (pronunciationFrom) line.append(" · pronunciation from ", element("cite", null, pronunciationFrom));
    if (descriptionFrom) line.append(" · description from ", element("cite", null, descriptionFrom));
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

// Show everything when only one more would be hidden, so there's never an "and 1 more".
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
    // Don't call a component that is a whole word on its own a word's start or end.
    const wholeWords = new Set(
        groupWords(result.parts)
            .filter((word) => word.length === 1)
            .flat()
    );
    const shownOf = (part, index) =>
        wholeWords.has(index) ? part.text : (AFFIXED[part.kind]?.(part.text) ?? part.text);
    const rows = result.parts.flatMap((part, index) => formatPartRows(part, shownOf(part, index)));
    if (result.published) {
        const personal = formatSectionText(givenPartsOf(result));
        const { sources } = result.published;
        const spoken = formatPronunciation({ ...result.published, text: personal });
        rows.unshift({ label: "Published name", text: personal, sources, ...spoken });
    }
    return rows.filter(Boolean);
}

const keepTogether = (text) => text.replaceAll(" ", " ");

// Records saved before `fromTotal` don't say they cite only some names. Citing the most is the only sign.
function formatSample({ from, fromTotal, sourcesTotal }) {
    const isSample = fromTotal === undefined ? from?.length >= CITED_NAMES : fromTotal > from.length;
    return isSample ? { names: fromTotal, books: sourcesTotal } : undefined;
}

const AFFIXED = { [KIND.PREFIX]: (text) => `${text}-`, [KIND.SUFFIX]: (text) => `-${text}` };

// Name a book only when it isn't the one shown first.
const otherBook = (title, { sources }) => (title !== sources[0]?.title ? title : undefined);

// Keep the spaces round the dot non-breaking, so a printed "AT-ee-ah" stays on one line.
const dotSyllables = (pronunciation) => pronunciation.replaceAll("-", "\u202f·\u202f");

const formatPronunciation = (part) =>
    part.pronunciation
        ? {
              text: `${part.text} (${dotSyllables(part.pronunciation)})`,
              pronunciationFrom: otherBook(part.pronunciationSource, part)
          }
        : {};

const formatDescription = (part) =>
    part.description
        ? {
              text: `${part.text}: ${part.description}`,
              descriptionFrom: otherBook(part.descriptionSource, part)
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
        const row = {
            label,
            text: part.text,
            note: part.note,
            sources: part.sources,
            ...formatPronunciation(part),
            ...formatDescription(part)
        };
        if (!part.meaningSource) return row;
        const meanings = [part, ...(part.otherMeanings ?? [])];
        const text = `${row.text} means ${meanings.map(({ meaning }) => `"${meaning}"`).join(" or ")}`;
        const titles = meanings.map(({ meaningSource }) => meaningSource);
        // Name the books in the same order as the meanings, so a reader can tell which source says which.
        if (new Set(titles).size > 1) return { ...row, text, meaningsFrom: titles };
        return { ...row, text, meaningFrom: otherBook(titles[0], part) };
    },
    [METHOD.COMPOSED]: formatComposedRows,
    [METHOD.DERIVED]: (part, label) => ({
        label,
        text: `${part.text}, the female form of the published male name ${part.from} (${part.rule})`,
        sources: part.sources,
        ruleFrom: part.basis
    }),
    [METHOD.TABLE]: (part, label, shown) => ({ label, text: shown, sources: part.sources })
};

function formatPartRows(part, shown) {
    const label = capitalize(formatPartLabel(part));
    const byMethod = ROWS_BY_METHOD[part.method];
    if (byMethod) return byMethod(part, label, shown);
    if (part.role === "joining letter") {
        const text = `-${part.text}- added so the components join smoothly`;
        return { label: "Joining letter", text, ruleFrom: part.basis };
    }
    // Gloss a particle of the names' own language ("yn"). The English words of a phrase carry no meaning.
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
    // Names saved by earlier versions say only where the words come from, or nothing.
    const from = part.wordsFrom && `words from ${part.wordsFrom}`;
    return { label, text: `${part.text}: "${first}" and "${second}"`, from };
}
