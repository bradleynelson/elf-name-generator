// Don't change the saved-names key or record shape: they're the previous site's, so older names (including other races)
// still show.
import { getLineage } from "./core/species.js?v=4.13.0";
import { isFromNewerVersion, isText, validateResult } from "./storedResults.js?v=4.13.0";

const STORAGE_KEY = "faerunNameFavorites";
const HISTORY_KEY = "faerunNameHistory";
const SETTING_PREFIX = "faerunNameSetting.";
const MOVED_SETTINGS = ["expandedVariety", "savedNamesSort"];

/** False when the browser blocks storage (private window, strict privacy settings, "block all site data"). */
export function storageAvailable() {
    try {
        const key = "faerunNameStorageCheck";
        localStorage.setItem(key, "1");
        localStorage.removeItem(key);
        return true;
    } catch {
        return false;
    }
}

export function loadSetting(name, fallback) {
    try {
        const stored = localStorage.getItem(SETTING_PREFIX + name);
        return stored === null ? fallback : JSON.parse(stored);
    } catch {
        return fallback;
    }
}

export function saveSetting(name, value) {
    try {
        localStorage.setItem(SETTING_PREFIX + name, JSON.stringify(value));
    } catch {
        /* the choice still applies to this visit */
    }
}

export const MAX_FAVORITES = 100;
export const MAX_HISTORY = 10;

/** Anything that isn't a list (missing, unreadable, blocked storage) reads as empty. */
function loadList(key) {
    try {
        const saved = JSON.parse(localStorage.getItem(key) || "[]");
        return Array.isArray(saved) ? saved : [];
    } catch {
        return [];
    }
}

export function loadHistory() {
    return loadList(HISTORY_KEY).map(validateResult).filter(Boolean);
}

export function saveHistory(history) {
    try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    } catch {
        /* kept in memory only */
    }
}

/**
 * Skips records without a name. Keep the rest as stored: one that can't be shown is still listed and can be copied
 * (getSavedNameState), and an older result is filled in when read.
 */
export function loadFavorites() {
    return readFavorites(loadList(STORAGE_KEY));
}

const readFavorites = (records) =>
    records
        .filter((record) => isText(record?.name))
        .map((record) => {
            const result = validateResult(record.result);
            return result ? { ...record, name: result.name, result } : record;
        });

/**
 * What can be done with a saved name here: show it again, or only list it (saved as text by an older site, saved by a
 * newer version open in another tab, or damaged).
 */
export const SAVED_NAME = { SHOWN: "shown", OLD_SITE: "oldSite", NEWER_SITE: "newerSite", DAMAGED: "damaged" };

/** One of SAVED_NAME; every current version stores a result with its record, the old site stored text only. */
export function getSavedNameState(record) {
    if (validateResult(record.result)) return SAVED_NAME.SHOWN;
    if (record.result === undefined) return SAVED_NAME.OLD_SITE;
    return isFromNewerVersion(record.result) ? SAVED_NAME.NEWER_SITE : SAVED_NAME.DAMAGED;
}

/** Throws an Error with a user-facing message when the name can't be saved. */
export function addFavorite(result) {
    const favorites = loadFavorites();
    if (favorites.some((f) => f.name === result.name)) throw new Error("That name is already saved.");
    if (favorites.length >= MAX_FAVORITES) throw new Error(`You can save up to ${MAX_FAVORITES} names.`);
    const generatorType = getLineage(result.subrace)?.species.generatorType ?? "elven";
    const record = { name: result.name, generatorType, subrace: result.subrace, savedAt: Date.now(), result };
    return save([...favorites, record]);
}

export function removeFavorite(name) {
    return save(loadFavorites().filter((f) => f.name !== name));
}

/**
 * Undo: puts a removed record back where it was, unless it's saved again already. Throws an Error with a user-facing
 * message when the list is full again or the browser refuses.
 */
export function restoreFavorite(record, index) {
    const favorites = loadFavorites();
    if (favorites.some((f) => f.name === record.name)) return favorites;
    if (favorites.length >= MAX_FAVORITES) {
        throw new Error("Saved Names is full. Unsave another name to put this one back.");
    }
    return save([...favorites.slice(0, index), record, ...favorites.slice(index)]);
}

const withoutNames = (records, taken) => {
    const names = new Set(taken.map(({ name }) => name));
    return records.filter((record) => isText(record?.name) && !names.has(record.name));
};

/**
 * Adds what another address kept; whatever is already here wins. Saved names may pass MAX_FAVORITES, so none is lost.
 * Returns how many were added; throws an Error with a user-facing message when the browser refuses.
 */
export function addSavedData({ favorites, history, settings }) {
    const kept = loadFavorites();
    const added = withoutNames(readFavorites(favorites), kept).slice(0, MAX_FAVORITES);
    save([...added, ...kept]);
    const past = loadHistory();
    saveHistory(
        [
            ...past,
            ...withoutNames(
                history.map((result) => validateResult(result) ?? result),
                past
            )
        ].slice(0, MAX_HISTORY)
    );
    for (const name of MOVED_SETTINGS) {
        if (name in settings && loadSetting(name, null) === null) saveSetting(name, settings[name]);
    }
    return added.length;
}

// A null key means another tab cleared all of this site's storage. Session storage holds none of it.
function watchKey(key, listener) {
    window.addEventListener("storage", (event) => {
        if (event.storageArea === localStorage && (event.key === key || event.key === null)) listener();
    });
}

export const watchSavedNames = (listener) => watchKey(STORAGE_KEY, listener);

export const watchHistory = (listener) => watchKey(HISTORY_KEY, listener);

function save(favorites) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(favorites));
        return favorites;
    } catch {
        throw new Error("Your browser’s storage is full or turned off.");
    }
}
