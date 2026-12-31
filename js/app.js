import { reportError, setUpConsent, track } from "./analytics.js?v=4.12.1";
import { createGeneratorFor } from "./core/generators.js?v=4.12.1";
import { generateForList } from "./core/nameRolls.js?v=4.12.1";
import { getLocks, isEveryPartLocked, isFirstNameLocked } from "./core/nameEditing.js?v=4.12.1";
import { capitalize, METHOD, SECTION_ANALYTICS } from "./core/nameParts.js?v=4.12.1";
import {
    DEFAULT_SPECIES,
    formatNameWithKind,
    formatPluralKind,
    getLineage,
    getOfferedLineages,
    getSpeciesName,
    getStyleForSex,
    getStylesFor,
    getWildMagicOff,
    SEX_BY_STYLE,
    SPECIES
} from "./core/species.js?v=4.12.1";
import { loadSpeciesData } from "./core/speciesData.js?v=4.12.1";
import { needsWildMagic } from "./core/wildMagic.js?v=4.12.1";
import { loadSetting, saveSetting } from "./favorites.js?v=4.12.1";
import { wireLore } from "./lore.js?v=4.12.1";
import { announce, renderMessage } from "./messages.js?v=4.12.1";
import {
    copyToClipboard,
    renderListMessage,
    isSaved,
    isSavedNamesFull,
    addToHistory,
    setMoreNames,
    SAVED_NAMES_FULL,
    startNameLists,
    toggleSaved
} from "./nameLists.js?v=4.12.1";
import { wireScene } from "./scene.js?v=4.12.1";
import { wireSelectionCopy } from "./selectionCopy.js?v=4.12.1";
import { receiveMove } from "./siteMove.js?v=4.12.1";
import {
    focusPart,
    focusStructure,
    getConsentControls,
    goToSection,
    renderLockNudge,
    openPartPicker,
    renderCardConfirmation,
    renderFlash,
    renderLineageNote,
    renderPickers,
    renderSpeciesPicker,
    renderStarted,
    renderLoading,
    renderResult,
    renderSaved,
    endCardConfirmations,
    wireAboutColumn,
    wireCardControls
} from "./ui.js?v=4.12.1";

const LIST_SIZE = 10;
// After a failed try, wait this long before each retry (or until the connection returns), then give up.
const RETRY_SECONDS = [2, 5, 10, 30];
const WAITING_FOR_LISTS = {
    kind: "warning",
    title: "Cannot complete that action",
    text: "Please wait until the name lists load to roll, save, or copy a name."
};
const LISTS_FAILED = { ...WAITING_FOR_LISTS, text: "Lists failed to load; please refresh to try again." };
// The name lists loaded but the first roll failed, so there's nothing yet to copy or save.
const NO_NAME = { kind: "warning", title: "No name yet.", text: "Press Roll Name to make one." };
const KEPT_LAST_NAME = { kind: "error", title: "That didn’t work, so we kept your last name." };
const ROLLED_NEW_NAME = { kind: "error", title: "That didn’t work, so we rolled a new name." };
// Settings live here. The controls show them; never read them back.
const state = {
    generatorFor: null,
    // Every retry failed, so nothing will load until the page is reloaded.
    gaveUp: false,
    result: null,
    controls: [],
    locked: new Set(),
    // Remember what the card's message box shows, so the full-list message can go once there's room again.
    cardMessage: null,
    settings: { subrace: null, style: "unisex", expanded: false }
};

// A copy that fails to download, parse or decode (often a stale cached file) is retried once, bypassing the cache.
async function loadJson(path, decode) {
    let failure;
    for (const cache of ["default", "reload"]) {
        try {
            const response = await fetch(path, { cache });
            if (response.ok) return decode(await response.json());
            failure = new Error(`Could not load ${path}: HTTP ${response.status}`);
        } catch (error) {
            failure = error;
        }
    }
    throw new Error(`Could not load ${path} (${failure.message})`, { cause: failure });
}

const isReady = () => Boolean(state.generatorFor);
// Keep the saved choice while Wild Magic is switched off, for the lineages and genders that offer it.
const getWildMagicOffNote = () => getWildMagicOff(state.settings.subrace, SEX_BY_STYLE[state.settings.style]);
const hasWildMagic = () => !getWildMagicOffNote();
const options = () => ({ ...state.settings, expanded: state.settings.expanded && hasWildMagic() });
const notReady = () => (state.gaveUp ? LISTS_FAILED : WAITING_FOR_LISTS);
const renderNoNameMessage = () => renderCardMessage(isReady() ? NO_NAME : notReady());
function formatSettingsNote() {
    const { subrace, style, expanded } = options();
    if (!hasWildMagic()) return getWildMagicOffNote();
    if (!isReady()) return "";
    const who = capitalize(formatPluralKind({ sex: SEX_BY_STYLE[style], subrace }));
    if (expanded || !state.generatorFor(subrace).hasSmallPool?.(style)) return "";
    return `${who} have a small set of published names, so repeats are normal. Turn on Wild Magic for more variety.`;
}

// Announce the note when a choice brings it up, or screen readers never hear it: it's plain text. Say any gender the
// choice changed too.
function announceSettings({ previousStyle = state.settings.style } = {}) {
    const { style } = state.settings;
    const change = style === previousStyle ? "" : `Gender changed to ${SEX_BY_STYLE[style]}.`;
    const text = [change, formatSettingsNote()].filter(Boolean).join(" ");
    if (text) announce(text);
}

function renderSettings() {
    const { subrace, style, expanded } = state.settings;
    const speciesName = getSpeciesName(subrace);
    renderPickers({
        speciesName,
        lineages: getOfferedLineages(speciesName, subrace),
        styles: getStylesFor(subrace, style),
        subrace,
        style,
        expanded,
        hasWildMagic: hasWildMagic(),
        settingsNote: formatSettingsNote()
    });
}

function pickedGenerator() {
    return state.generatorFor(options().subrace);
}

// Event plan: ANALYTICS.md. Send controlled lowercase values only, never names or their components.
function usage(extra = {}) {
    const { subrace, style, expanded } = options();
    const lineage = getLineage(subrace);
    return {
        species: lineage.species.analytics,
        generation_mode: expanded ? "expanded" : "standard",
        character_gender: SEX_BY_STYLE[style],
        lineage: lineage.analytics,
        ...extra
    };
}

/** Never send the component's text. */
const formatComponentUsage = (part) => ({
    component_position: SECTION_ANALYTICS[part.section],
    component_type: part.kind
});

const ORIGINS = {
    [METHOD.SPLIT]: "split",
    [METHOD.PUBLISHED]: "published",
    [METHOD.COMPOSED]: "common_words",
    [METHOD.DERIVED]: "derived"
};
const originOf = (part) => ORIGINS[part.method] || "table";

// Wrap every click and key handler in this, so an unexpected error is reported and the card put right.
function guarded(handler) {
    return (...args) => {
        try {
            return handler(...args);
        } catch (error) {
            reportError(error, "click");
            recoverCard();
        }
    };
}

// Null counts as failed too: the step came back empty.
function recovered(step) {
    try {
        return step() !== null;
    } catch (error) {
        reportError(error, "click");
        return false;
    }
}

function recoverCard() {
    if (state.result && recovered(() => setResult(state.result, { remember: false })))
        return renderCardMessage(KEPT_LAST_NAME);
    state.locked.clear();
    if (recovered(generate)) return renderCardMessage(ROLLED_NEW_NAME);
    renderLoading("broken", () => location.reload());
}

// Change the name, its locks and the history only once the card is drawn, so a failed draw leaves them alone. `focus`
// ({ key, control }) puts keyboard focus back on that part after the redraw.
function setResult(result, { remember = true, focus = null, locked = state.locked } = {}) {
    const controls = state.generatorFor(result.subrace).getStructureControls(result, locked, options());
    renderResult(result, locked, {
        onToggleLock: guarded(handleLockToggle),
        onChoose: guarded(handlePartChoice),
        structure: { controls, onChange: guarded(handleStructureChange) }
    });
    state.result = result;
    state.locked = locked;
    state.controls = controls;
    renderCardMessage(null);
    endCardConfirmations();
    if (remember) addToHistory(result);
    renderLineageNote(getLineage(result.subrace).note);
    renderSaveButton();
    if (focus) focusPart(focus.key, focus.control);
}

const renderSaveButton = () => renderSaved({ isSaved: isSaved(state.result), isFull: isSavedNamesFull() });

function handleSavedNamesChange() {
    if (state.result) renderSaveButton();
    if (state.cardMessage === SAVED_NAMES_FULL && !isSavedNamesFull()) renderCardMessage(null);
}

function restore(result, { remember = true } = {}) {
    if (!isReady()) return renderCardMessage(notReady());
    const before = { ...state.settings };
    state.settings.subrace = result.subrace;
    state.settings.style = getStyleForSex(result.sex);
    // Don't save this: the stored choice is the visitor's own.
    if (needsWildMagic(result)) state.settings.expanded = true;
    renderSettings();
    try {
        setResult(result, { remember, locked: new Set() });
    } catch (error) {
        Object.assign(state.settings, before);
        renderSettings();
        throw error;
    }
}

/** Null on failure, so the current name stays on screen. */
function attempt(action) {
    try {
        return action();
    } catch (error) {
        reportError(error, "generator");
        return null;
    }
}

const unavailable = (what) => ({ kind: "error", title: `That ${what} isn’t available for this name.` });

// Only locks can make a roll fail by design. With none it's an unexpected failure, so don't blame the locks.
function renderRollFailure(explain) {
    if (!state.locked.size)
        return explain({ kind: "error", title: "Couldn’t make a name.", text: "Try rolling again." });
    explain({
        kind: "error",
        title: "No name fits the locked parts.",
        text: "Unlock a part, then roll again."
    });
    renderLockNudge();
}

function renderEveryPartLocked(explain) {
    explain({ kind: "warning", title: "Every part is locked.", text: "Unlock a part to roll a new name." });
    renderLockNudge();
}

// Show a restored name with its lineage and gender even when they're no longer offered, but never roll from them.
function leaveRetiredChoices() {
    const { subrace, style } = state.settings;
    const isRetired = getLineage(subrace).retired;
    if (!isRetired && getStylesFor(subrace).includes(style)) return;
    chooseLineage(isRetired ? getOfferedLineages(getSpeciesName(subrace))[0].value : subrace);
    renderSettings();
    announceSettings({ previousStyle: style });
}

function chooseLineage(subrace) {
    const styles = getStylesFor(subrace);
    state.settings.subrace = subrace;
    if (!styles.includes(state.settings.style)) state.settings.style = styles[0];
}

function generate() {
    leaveRetiredChoices();
    const result = attempt(() =>
        pickedGenerator().generate({ ...options(), reshape: true, locks: getLocks(state.result, state.locked) })
    );
    if (result) setResult(result);
    else renderRollFailure(renderCardMessage);
    return result;
}

/** Only for a roll the visitor asked for, not one a changed setting makes. True if one was rolled. */
function handleRoll(trigger) {
    if (!isReady()) {
        renderCardMessage(notReady());
        return false;
    }
    if (isEveryPartLocked(state.result, state.locked)) {
        renderEveryPartLocked(renderCardMessage);
        return false;
    }
    if (!generate()) return false;
    track("name_generated", usage({ roll_type: "single", name_count: 1, trigger }));
    return true;
}

function handleRollPress() {
    if (isReady()) renderFlash();
}

function handleLockToggle(key) {
    const locked = new Set(state.locked);
    const isLocked = !locked.has(key);
    if (isLocked) locked.add(key);
    else locked.delete(key);
    setResult(state.result, { remember: false, focus: { key, control: "lock" }, locked });
    const part = state.result.parts.find((p) => p.key === key);
    track("component_lock_changed", usage({ ...formatComponentUsage(part), locked: isLocked ? "on" : "off" }));
}

function handlePartChoice(key) {
    const current = state.result;
    const part = current.parts.find((p) => p.key === key);
    const generator = state.generatorFor(current.subrace);
    const tabs = getPartTabs(generator, current, key)
        .filter((tab) => tab.options.length)
        .map((tab) => ({
            ...tab,
            onPick: guarded((tab.isCurrent ? choosePart : chooseKind)(generator, current, part, tab))
        }));
    if (!tabs.length) return;
    track("component_picker_opened", usage(formatComponentUsage(part)));
    openPartPicker(tabs, part);
}

function getPartTabs(generator, current, key) {
    const tabs = generator.getPartTabs?.(current, key, state.locked, options()) ?? [];
    if (tabs.length) return tabs;
    return [{ options: attempt(() => generator.optionsFor(current, key, options())) || [], isCurrent: true }];
}

const choosePart = (generator, current, part) => (choice) => {
    const result = attempt(() => generator.generatePartChange(current, part.key, choice));
    if (result === current) return;
    if (!result) return renderCardMessage(unavailable("choice"));
    setResult(result, { remember: false, focus: { key: part.key, control: "text" } });
    track("component_selected", usage({ ...formatComponentUsage(part), component_origin: originOf(choice) }));
};

const chooseKind = (generator, current, part, tab) => (choice) => {
    const result = attempt(() => generator.generateKindChange(current, part.key, choice, options()));
    if (!result) return renderCardMessage(unavailable("choice"));
    setResult(result, { remember: false, focus: { key: choice.key, control: "text" } });
    track("part_kind_changed", usage({ component_position: SECTION_ANALYTICS[part.section], part_kind: tab.kind }));
};

// Don't add the change to the history; only a roll joins it.
function handleStructureChange(control) {
    const generator = state.generatorFor(state.result.subrace);
    const changed = attempt(() =>
        generator.generateStructureChange(state.result, control, { ...options(), locked: state.locked })
    );
    if (!changed) return renderCardMessage(unavailable("change"));
    const { on: wasOn, analytics } = state.controls.find((c) => c.control === control);
    setResult(changed, { remember: false });
    track("name_structure_changed", usage({ structure_control: analytics, structure_value: wasOn ? "off" : "on" }));
    focusStructure(control);
}

function handleRollList() {
    if (!isReady()) return renderListMessage(notReady());
    if (isEveryPartLocked(state.result, state.locked)) {
        setMoreNames([]);
        return renderEveryPartLocked(renderListMessage);
    }
    leaveRetiredChoices();
    const locks = getLocks(state.result, state.locked);
    const roll = () => pickedGenerator().generate({ ...options(), reshape: true, locks });
    const keepsFirstName = isFirstNameLocked(state.result, state.locked);
    const results = [];
    renderListMessage(null);
    for (let i = 0; i < LIST_SIZE; i++) {
        const result = attempt(() => generateForList(roll, results, { keepsFirstName }));
        if (!result) {
            renderRollFailure(renderListMessage);
            break;
        }
        results.push(result);
    }
    setMoreNames(results);
    if (results.length) {
        track("name_generated", usage({ roll_type: "list", name_count: results.length, trigger: "button" }));
    }
}

function renderCardMessage(message) {
    state.cardMessage = message;
    renderMessage("cardMessage", message);
}

function wireControls() {
    const fresh = () => {
        state.locked.clear();
        setMoreNames([]);
        if (isReady()) generate();
    };
    const changeSetting = (settingName, settingValue) => {
        track("name_setting_changed", usage({ setting_name: settingName, setting_value: settingValue }));
        fresh();
    };
    state.settings.subrace = getOfferedLineages(DEFAULT_SPECIES)[0].value;
    state.settings.expanded = loadSetting("expandedVariety", false) === true;
    renderSettings();
    wireAboutColumn();
    wireSelectionCopy();
    wireLore({ onLinkClick: guarded(() => track("lore_link_opened", usage())) });
    wireCardControls(
        guardedAll({
            onSexChange: (style) => {
                state.settings.style = style;
                leaveRetiredChoices();
                renderSettings();
                changeSetting("gender", SEX_BY_STYLE[style]);
                announceSettings();
            },
            onSpeciesChange: (speciesName) => {
                const previousStyle = state.settings.style;
                chooseLineage(getOfferedLineages(speciesName)[0].value);
                renderSettings();
                track("species_changed", usage());
                fresh();
                announceSettings({ previousStyle });
            },
            onLineageChange: (subrace) => {
                const previousStyle = state.settings.style;
                chooseLineage(subrace);
                renderSettings(); // a retired lineage shown for a restored name leaves the list once another is chosen
                changeSetting("lineage", getLineage(subrace).analytics);
                announceSettings({ previousStyle });
            },
            // While it's switched off, only say why. Leave the saved choice and the locks alone.
            onExpandedToggle: () => {
                if (!hasWildMagic()) return announceSettings();
                const previousStyle = state.settings.style;
                leaveRetiredChoices();
                const isOn = !state.settings.expanded;
                state.settings.expanded = isOn;
                renderSettings();
                saveSetting("expandedVariety", isOn);
                track("expanded_variety_changed", usage({ setting_value: isOn ? "on" : "off" }));
                fresh();
                announceSettings({ previousStyle });
            },
            onRollPress: handleRollPress,
            onRoll: handleRoll,
            onCopy: handleCopy,
            onSave: handleSave,
            onSourcesOpen: () => track("name_sources_opened", usage())
        })
    );
}

const guardedAll = (handlers) =>
    Object.fromEntries(Object.entries(handlers).map(([name, handler]) => [name, guarded(handler)]));

function handleCopy() {
    if (!state.result) return renderNoNameMessage();
    const { name } = state.result;
    const isStillShown = () => state.result?.name === name;
    const text = formatNameWithKind(name, state.result);
    copyToClipboard(text, "current", {
        explain: renderCardMessage,
        confirm: (word, iconName) => renderCardConfirmation("copyButton", word, iconName),
        isStillShown
    });
}

function handleSave() {
    if (!state.result) return renderNoNameMessage();
    renderCardMessage(null);
    const done = toggleSaved(state.result, renderCardMessage, "current");
    if (!done) return;
    renderCardConfirmation("saveButton", done.word);
    announce(done.said);
}

const waitOrOnline = (ms) =>
    new Promise((resolve) => {
        const done = () => {
            clearTimeout(timer);
            window.removeEventListener("online", done);
            resolve();
        };
        const timer = setTimeout(done, ms);
        window.addEventListener("online", done);
    });

async function loadGenerators() {
    const species = Object.entries(SPECIES);
    const files = await Promise.all(
        species.map(([, description]) => loadJson(description.dataFile, (raw) => loadSpeciesData(raw, description)))
    );
    return createGeneratorFor(Object.fromEntries(species.map(([name], i) => [name, files[i]])));
}

/** Null when it gives up, after the retries in RETRY_SECONDS. */
async function loadGeneratorsRetrying() {
    for (let retry = 0; ; retry++) {
        try {
            return await loadGenerators();
        } catch (error) {
            if (retry === RETRY_SECONDS.length) {
                // Usually a stale cached copy: Ctrl+F5 bypasses the cache, Reload doesn't.
                state.gaveUp = true;
                renderLoading("failed", () => location.reload());
                reportError(error, "data_load");
                return null;
            }
        }
        if (retry === 0) renderLoading("retrying");
        await waitOrOnline(RETRY_SECONDS[retry] * 1000);
    }
}

function renderMove(move) {
    if (!move) return;
    if (move.error) {
        reportError(move.error, "page");
        return renderMessage("moveMessage", {
            kind: "error",
            title: "Your saved names couldn’t be brought over.",
            text: "They’re still safe at Espruar.com. Go back there to try again."
        });
    }
    const { added } = move;
    const names = added === 1 ? "1 saved name has" : `${added} saved names have`;
    renderMessage("moveMessage", {
        kind: "success",
        title: "Welcome to Herald’s Holdfast.",
        text: added
            ? `Your ${names} been successfully migrated.`
            : "Everything this browser kept at Espruar.com is here.",
        action: added ? { label: "See your saved names", onClick: () => goToSection("favoritesTitle") } : undefined
    });
}

async function start() {
    // Do this first: the inline guard in index.html says the page didn't load unless this has run.
    renderStarted();
    window.addEventListener("error", (event) => reportError(event.error || event.message, "page"));
    window.addEventListener("unhandledrejection", (event) => reportError(event.reason, "promise"));
    setUpConsent(getConsentControls());
    wireScene((error) => reportError(error, "scene"));
    renderSpeciesPicker(Object.entries(SPECIES).map(([value, { label }]) => ({ value, label })));
    // Do this before anything reads saved names, history or settings.
    renderMove(await receiveMove());
    // Wire these before the name lists load: saved names and history can be copied, removed and cleared meanwhile.
    wireControls();
    startNameLists({
        guarded,
        guardedAll,
        usage,
        restore,
        rollList: handleRollList,
        onSavedNamesChange: handleSavedNamesChange
    });
    state.generatorFor = await loadGeneratorsRetrying();
    if (!isReady()) return;
    // Draw these again: a lineage chosen while the lists loaded needs what its generator offers.
    renderSettings();
    renderLoading("ready");
    generate();
}

start();
