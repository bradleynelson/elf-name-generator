// The lists of names on the page (More Names, History and Saved Names), each row with its tools.
import { formatNameKind } from "./core/species.js?v=4.7.0";
import { $, button, element, icon, renderBookmark, wordButton } from "./dom.js?v=4.7.0";
import { renderMessageIn } from "./messages.js?v=4.7.0";
import { renderButtonConfirmation, renderGlint } from "./ui.js?v=4.7.0";

// what a row's button does (its data-action) and the handler it calls
const HANDLER_OF = {
    pick: "onPick",
    load: "onLoad",
    copy: "onCopy",
    save: "onSave",
    remove: "onRemove",
    undo: "onUndo"
};
// each list's rows and handlers as last drawn, for its one click listener
const drawnLists = new WeakMap();

function renderRows(list, rows, handlers, renderRow) {
    if (!drawnLists.has(list)) list.addEventListener("click", (event) => handleRowClick(list, event));
    drawnLists.set(list, { rows, handlers });
    list.replaceChildren(
        ...rows.map((row, index) => {
            const item = renderRow(row);
            item.dataset.index = String(index);
            item.dataset.name = (row.result ?? row.record).name;
            return item;
        })
    );
}

function handleRowClick(list, event) {
    const pressed = event.target.closest("button[data-action]");
    if (!pressed || !list.contains(pressed)) return;
    const { rows, handlers } = drawnLists.get(list);
    const index = Number(pressed.closest("li").dataset.index);
    const { result, record } = rows[index];
    handlers[HANDLER_OF[pressed.dataset.action]](result ?? record, index, pressedRow(pressed));
}

/**
 * What a handler may do with the row pressed, without holding its elements: confirm on the button (glinting the
 * row's name), and ask whether the row is still shown (a copy can outlast a redraw).
 * @typedef {{ confirm: (word: string, iconName?: string) => void, isShown: () => boolean }} PressedRow
 */
const pressedRow = (pressed) => ({
    confirm: (word, iconName) => renderRowConfirmation(pressed, word, iconName),
    isShown: () => pressed.isConnected
});

function renderRowConfirmation(node, word, iconName) {
    renderButtonConfirmation(node, word, iconName);
    renderGlint(node.closest("li").querySelector(".name-list-name"));
}

// a list's Copy all button, shown while the list has a name to copy
const COPY_ALL_OF = { nameList: "copyAllListButton" };

const rowButton = (action, className, text, label) => {
    const node = button(className, text, label);
    node.dataset.action = action;
    return node;
};

const rowTool = (action, iconName, word, label) => {
    const node = wordButton(`icon-button name-list-tool name-list-${action}`, iconName, label, word);
    node.dataset.action = action;
    return node;
};

/**
 * A list of names (more names, history), each with what it is under it, a bookmark and a copy button; picking one
 * shows it. Given onRemove, each name can also be removed, keeping its row with an Undo.
 * @param {{ result: NameResult, isRemoved?: boolean }[]} rows - in the order shown
 * @param {{ onPick: Function, onCopy: Function, isSaved: Function, isFull: boolean, onSave: Function,
 *   onRemove?: Function, onUndo?: Function }} handlers - each called with the row's result, its index in `rows` and the
 *   button pressed; isSaved(result) fills the bookmark, which is switched off (but still pressable, to say why) while
 *   Saved Names is full, and a removed name that is saved says so
 */
export function renderNameList(listId, rows, handlers) {
    if (COPY_ALL_OF[listId]) $(COPY_ALL_OF[listId]).hidden = rows.every((row) => row.isRemoved);
    renderRows($(listId), rows, handlers, ({ result, isRemoved }) =>
        isRemoved
            ? renderRemovedRow(result.name, {
                  done: "Removed",
                  undoLabel: `Undo removing ${result.name}`,
                  note: handlers.isSaved(result)
                      ? `${LEFT_OUT_OF_COPY_ALL} Still in Saved Names.`
                      : LEFT_OUT_OF_COPY_ALL
              })
            : renderListedRow(result, handlers)
    );
}

const LEFT_OUT_OF_COPY_ALL = "Will not be included in Copy All.";

function renderListedRow(result, { isSaved, isFull, onRemove }) {
    const item = element("li");
    const name = rowButton("pick", "name-list-name", result.name, `Show ${result.name}`);
    const kind = formatNameKind(result);
    item.append(nameWithKind(name, kind && element("span", "name-list-kind", kind)));
    const tools = rowTools(result.name, { isSaved: isSaved(result), isFull });
    if (onRemove) tools.append(rowTool("remove", "close", "Remove", `Remove ${result.name}`));
    item.append(tools);
    return item;
}

/** A row's bookmark, which saves or unsaves its name, then its copy button. */
function rowTools(name, { isSaved, isFull }) {
    const save = rowTool("save", "bookmark", "Save");
    renderBookmark(save, { isSaved, isFull, label: `Save ${name}` });
    const tools = element("span", "name-list-tools");
    tools.append(save, rowTool("copy", "copy", "Copy", `Copy ${name}`));
    return tools;
}

/**
 * Saved Names: click one to load it, copy it, or unsave it with its bookmark. One that cannot be shown again is listed
 * with a note: damaged, from an outdated generator, or from a newer version; an unsaved one keeps its row, struck out,
 * with a bookmark that saves it again, until the page is left.
 * @param {{ record: Object, isRemoved?: boolean }[]} rows - in the order shown
 * @param {{ count: number, max: number, isNearlyFull: boolean, restored?: string, getState: Function,
 *   onLoad: Function, onCopy: Function, onSave: Function }} handlers -
 *   getState(record) says what can be done with a saved name: "shown", "oldSite", "newerSite" or "damaged"
 *   (`SAVED_NAME` in favorites.js); onLoad, onCopy and onSave are called with the row's record, its index in `rows`
 *   and the button pressed (onLoad for every click); `restored` names the row just saved again, which glints
 */
export function renderFavorites(rows, { count, max, isNearlyFull, restored, getState, ...handlers }) {
    const isFull = count >= max;
    const copyAll = $("copyAllSavedButton");
    const isLosingFocus = count === 0 && document.activeElement === copyAll;
    copyAll.hidden = count === 0;
    if (isLosingFocus) $("favoritesTitle").focus();
    const counter = $("favoritesCount");
    counter.textContent = isFull ? `(${count} of ${max} · full)` : `(${count} of ${max})`;
    if (isFull || isNearlyFull) counter.dataset.fill = isFull ? "full" : "near";
    else delete counter.dataset.fill;
    renderRows($("favoritesList"), rows, handlers, ({ record, isRemoved }) => {
        const item = isRemoved
            ? renderUnsavedRow(record.name, isFull)
            : renderSavedRow(record, ROW_STATES[getState(record)], isFull);
        item.toggleAttribute("data-restored", record.name === restored);
        return item;
    });
}

// How a saved name can be shown: again (SHOWN), not because an outdated generator saved it as text (INCOMPATIBLE), not
// until a reload because a newer version saved it (NEWER), or not because its record no longer reads (DAMAGED).
const SHOWN = { label: (name) => `Show ${name}` };
const INCOMPATIBLE = {
    label: (name) => `${name}, not compatible`,
    note: "Not compatible: saved from an outdated generator. Copy and unsave still work.",
    className: "is-incompatible"
};
const NEWER = {
    label: (name) => `${name}, saved in a newer version`,
    note: "Saved in a newer version of the site: reload to show it. Copy and unsave still work.",
    className: "is-newer"
};
const DAMAGED = {
    label: (name) => `${name}, damaged`,
    note: "Damaged: Cannot be rebuilt in generator. Copy and unsave still work.",
    className: "is-damaged"
};

// by getState's answer, so that drawing the list needs nothing from storage
const ROW_STATES = { shown: SHOWN, oldSite: INCOMPATIBLE, newerSite: NEWER, damaged: DAMAGED };

function renderSavedRow(favorite, state, isFull) {
    const item = element("li", null);
    const name = rowButton(
        "load",
        `name-list-name${state.className ? ` ${state.className}` : ""}`,
        favorite.name,
        state.label(favorite.name)
    );
    const kind = formatNameKind({ sex: favorite.result?.sex, subrace: favorite.subrace });
    const line = state.note ? noteLine(state.note) : kind && element("span", "name-list-kind", kind);
    item.append(nameWithKind(name, line), rowTools(favorite.name, { isSaved: true, isFull }));
    return item;
}

/** A name unsaved this visit, struck out, whose bookmark saves it again in its place. */
function renderUnsavedRow(name, isFull) {
    const item = element("li", "name-list-removed");
    const struck = element("span", "name-list-removed-name", name);
    item.append(
        nameWithKind(struck, noteLine("Cleared when you leave or refresh this page.")),
        rowTools(name, { isSaved: false, isFull })
    );
    return item;
}

// a message from the page rather than a fact about the name
const noteLine = (text) => element("span", "name-list-kind is-note", text);

function nameWithKind(nameNode, line) {
    const group = element("span", "name-list-text");
    group.append(nameNode);
    if (line) group.append(line);
    return group;
}

/** A name removed from More Names, struck out, with what was done ("Removed") and an Undo. */
function renderRemovedRow(name, { done, undoLabel, note }) {
    const item = element("li", "name-list-removed");
    const undo = element("span", "name-list-removed-note", `${done} · `);
    undo.append(rowButton("undo", "name-list-undo", "Undo", undoLabel));
    item.append(nameWithKind(element("span", "name-list-removed-name", name), noteLine(note)), undo);
    return item;
}

// a name's row in a list, if it is still listed
const rowNamed = (listId, name) => [...$(listId).children].find((item) => item.dataset.name === name);

const controlOf = (row, control) => row?.querySelector(`[data-action="${control}"]`);

/** After a redraw of Saved Names: focus one of that name's buttons (its data-action), and return it. */
export function focusSavedName(name, control) {
    const node = controlOf(rowNamed("favoritesList", name), control);
    node?.focus();
    return node;
}

/** After a redraw of a list of names: focus one row's button (its data-action), and return it. */
export function focusListedName(listId, index, control) {
    const node = controlOf(
        [...$(listId).children].find((item) => item.dataset.index === String(index)),
        control
    );
    node?.focus();
    return node;
}

// Lists whose rows a change from another tab can add, move or remove: focus follows the name, else goes to the heading.
const HEADING_OF = { favoritesList: "favoritesTitle", historyList: "historyTitle" };

/**
 * Call before the lists are redrawn by a change from another tab. The function it returns puts focus back on the row
 * button that had it; if that name or button is gone from Saved Names or History, focus moves to that list's heading,
 * so the next Tab does not start from the top of the page.
 * @returns {() => void}
 */
export function rememberRowFocus() {
    const pressed = document.activeElement?.closest("button[data-action]");
    const row = pressed?.closest("li");
    const list = row?.parentElement;
    if (!drawnLists.has(list)) return () => {};
    const { action } = pressed.dataset;
    const heading = HEADING_OF[list.id];
    return () => {
        if (!heading) return focusListedName(list.id, row.dataset.index, action);
        const node = controlOf(rowNamed(list.id, row.dataset.name), action);
        (node ?? $(heading)).focus();
    };
}

/** After a redraw: focus a row's button and confirm on it, as the press before the redraw asked. */
export function renderListedConfirmation(listId, index, control, word) {
    renderRowConfirmation(focusListedName(listId, index, control), word);
}

/**
 * Reports the list buttons outside the rows: Roll 10 More, the two Copy all buttons, and History's Clear, its
 * Cancel and Delete, and the Undo after clearing.
 * Saved Names' Sort & filter button opens and closes its panel here. Reported: the sort chosen, the species ticked
 * (every one ticked, after each change), a species chip's removal (its species and place) and Clear All.
 * @param {{ onRollList: Function, onCopyAllList: Function, onCopyAllSaved: Function, onHistoryClear: Function,
 *   onHistoryCancel: Function, onHistoryDelete: Function, onHistoryUndo: Function, onSavedSort: Function,
 *   onSavedSpecies: Function, onSavedSpeciesRemove: Function, onSavedFilterClear: Function }} handlers
 */
export function wireListControls(handlers) {
    const handlerOf = {
        listButton: handlers.onRollList,
        copyAllListButton: handlers.onCopyAllList,
        copyAllSavedButton: handlers.onCopyAllSaved,
        historyClear: handlers.onHistoryClear,
        historyCancel: handlers.onHistoryCancel,
        historyDelete: handlers.onHistoryDelete,
        historyUndo: handlers.onHistoryUndo,
        savedFilterClear: handlers.onSavedFilterClear,
        savedArrangeToggle: () => setSavedArrangeOpen($("savedArrangeToggle").getAttribute("aria-expanded") !== "true")
    };
    Object.entries(handlerOf).forEach(([id, handler]) => $(id).addEventListener("click", handler));
    $("savedSort").addEventListener("change", (event) => handlers.onSavedSort(event.target.value));
    $("savedSpeciesField").addEventListener("change", () =>
        handlers.onSavedSpecies(
            speciesBoxes()
                .filter((box) => box.checked)
                .map((box) => box.value)
        )
    );
    $("savedChipList").addEventListener("click", (event) => {
        const chip = event.target.closest(".saved-chip");
        if (chip) popOut(chip, () => handlers.onSavedSpeciesRemove(chip.dataset.species, chipsShown().indexOf(chip)));
    });
}

/** Lets a chip's pop-out play, then runs `remove`; with no animation (reduced motion) it runs at once. */
function popOut(chip, remove) {
    const item = chip.parentElement;
    if (item.hasAttribute("data-leaving")) return;
    item.dataset.leaving = "";
    const animation = getComputedStyle(item).animationName;
    if (!animation || animation === "none") return remove();
    item.addEventListener("animationend", remove, { once: true });
}

const speciesBoxes = () => [...$("savedSpeciesField").querySelectorAll("input")];
const chipsShown = () => [...$("savedChipList").querySelectorAll(".saved-chip")];

function speciesBox({ value, label }) {
    const box = Object.assign(element("input"), { type: "checkbox", value });
    const field = element("label", "saved-species-option");
    field.append(box, label);
    return field;
}

function speciesChip({ value, label }) {
    const chip = button("saved-chip", label, `Remove the ${label} filter`);
    chip.dataset.species = value;
    const cross = icon("close");
    cross.classList.add("saved-chip-cross");
    chip.append(cross);
    const item = element("li");
    item.append(chip);
    return item;
}

// inert rather than hidden, so the drawer stays in place to slide open and shut
function setSavedArrangeOpen(isOpen) {
    $("savedArrangeToggle").setAttribute("aria-expanded", String(isOpen));
    $("savedArrange").toggleAttribute("inert", !isOpen);
}

/**
 * Saved Names' Sort & filter: its button (shown while there is something to arrange), the sort choice, a checkbox per
 * species (offered only when there are two), and a chip per species ticked, with Clear All from two chips.
 * A control that hides while focused hands focus to the button, or to the heading when the button hides too.
 * @param {{ canArrange: boolean, sort: string, speciesOptions: { value: string, label: string }[],
 *   species: string[] }} state - species are the values of the speciesOptions ticked
 */
export function renderSavedArrange({ canArrange, sort, speciesOptions, species }) {
    const focused = document.activeElement;
    const toggle = $("savedArrangeToggle");
    toggle.hidden = !canArrange;
    if (!canArrange) setSavedArrangeOpen(false);
    $("savedSort").value = sort;
    renderSpeciesBoxes(speciesOptions, species);
    const ticked = speciesOptions.filter(({ value }) => species.includes(value));
    const already = chipsShown().map((chip) => chip.dataset.species);
    const items = ticked.map(speciesChip);
    items.forEach((item, i) => item.toggleAttribute("data-entering", !already.includes(ticked[i].value)));
    $("savedChipList").replaceChildren(...items);
    $("savedChips").hidden = ticked.length === 0;
    $("savedFilterClear").hidden = ticked.length < 2;
    const isLosingFocus = ["savedArrange", "savedChips", "savedFilterClear", "savedArrangeToggle"].some(
        (id) => ($(id).hidden || $(id).hasAttribute("inert")) && $(id).contains(focused)
    );
    if (isLosingFocus) return (canArrange ? toggle : $("favoritesTitle")).focus();
    if (!focused.isConnected) (redrawnControlFor(focused) ?? toggle).focus();
}

const redrawnControlFor = (removed) =>
    removed.matches(".saved-chip")
        ? chipsShown().find((chip) => chip.dataset.species === removed.dataset.species)
        : speciesBoxes().find((box) => box.value === removed.value);

// redrawn only when the species offered change, so a ticked checkbox keeps focus
function renderSpeciesBoxes(speciesOptions, species) {
    const field = $("savedSpeciesField");
    field.hidden = speciesOptions.length < 2;
    const offered = speciesOptions.map(({ value }) => value);
    if (
        speciesBoxes()
            .map((box) => box.value)
            .join() !== offered.join()
    ) {
        field.replaceChildren(field.querySelector("legend"), ...speciesOptions.map(speciesBox));
    }
    speciesBoxes().forEach((box) => (box.checked = species.includes(box.value)));
}

/** After a species chip is removed: focus the chip now in its place, else the Sort & filter button. */
export const focusSavedChip = (index) => (chipsShown()[index] ?? $("savedArrangeToggle")).focus();

/** History's Clear (while there is history and no question is open), its Cancel/Delete question, and its Undo. */
export function renderHistoryTools({ hasHistory, isConfirming, canUndo }) {
    const focused = document.activeElement;
    $("historyConfirm").hidden = !isConfirming;
    $("historyClear").hidden = isConfirming || !hasHistory;
    $("historyCleared").hidden = !canUndo;
    // a hidden button cannot keep focus; the History buttons that hide one move it on afterwards
    const isLosingFocus = ["historyConfirm", "historyClear", "historyCleared"].some(
        (id) => $(id).hidden && $(id).contains(focused)
    );
    if (isLosingFocus) focusHistoryControl("title");
}

const HISTORY_CONTROLS = { clear: "historyClear", cancel: "historyCancel", undo: "historyUndo", title: "historyTitle" };

/** Moves focus in History after its buttons change: to "clear", "cancel", "undo" or the "title". */
export const focusHistoryControl = (control) => $(HISTORY_CONTROLS[control]).focus();

/**
 * A message inside one saved name's row, under the name; null clears every row's message. Nothing is shown when the
 * row has gone, as when another tab unsaved the name while a copy was waiting on the browser.
 */
export function renderSavedNameMessage(name, message) {
    $("favoritesList")
        .querySelectorAll(".name-list-message")
        .forEach((node) => node.remove());
    const row = rowNamed("favoritesList", name);
    if (message && row) renderMessageIn(row, message, "name-list-message");
}
