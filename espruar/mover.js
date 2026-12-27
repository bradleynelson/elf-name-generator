import { forgetMove, formatMoveLink, hasMoved, loadSavedData, openSite, pause } from "./moveLink.js";

const $ = (id) => document.getElementById(id);
const newSite = $("newSiteLink").href;
const formatCount = (count) => (count === 1 ? "1 saved name" : `${count} saved names`);

// Packing takes no time, so without this the page just vanishes. Keep it long enough to read.
const SEND_OFF_MS = 1800;

async function sendOff() {
    const count = loadSavedData().favorites.length;
    $("moverOffer").hidden = true;
    $("moverDone").classList.add("is-shown");
    $("moverStatus").textContent =
        `Moving your ${count ? formatCount(count) : "recent names and settings"} to Herald’s Holdfast…`;
    await pause(SEND_OFF_MS);
}

async function move({ isPressed }) {
    $("moverButton").disabled = true;
    $("moverError").textContent = "";
    try {
        const link = await formatMoveLink(newSite);
        if (isPressed) await sendOff();
        openSite(link);
    } catch (error) {
        console.error(error);
        renderOffer();
        $("moverError").textContent =
            "Your names couldn’t be moved. They’re still saved here. Try again, or update your browser if it keeps happening.";
        $("moverButton").focus();
    }
}

function renderOffer() {
    const count = loadSavedData().favorites.length;
    $("moverHolds").textContent = count
        ? `This browser holds ${formatCount(count)}, along with any recent names and settings.`
        : "This browser holds your recent names and settings.";
    $("moverButton").disabled = false;
    $("moverOffer").hidden = false;
}

function start() {
    const { favorites, history, settings } = loadSavedData();
    if (!favorites.length && !history.length && !Object.keys(settings).length) return openSite(newSite);
    // mover.html?reset offers the move again in a browser that has made it, for testing.
    if (new URLSearchParams(location.search).has("reset")) forgetMove();
    // Send it again in case the first try never arrived; the new site ignores a move it already has.
    if (hasMoved()) return move({ isPressed: false });
    $("moverButton").addEventListener("click", () => move({ isPressed: true }));
    renderOffer();
}

start();
