// The drawing beside the page. Its layers rise at their own speeds as the page scrolls.

// Match where style.css shows the backdrop, so nobody downloads a drawing they can't see.
const SCENE_SHOWS = "screen and (min-width: 62rem) and (not (forced-colors: active))";
const SCENE_FILE = "scene.svg?v=4.12.1";

// These describe scene.svg, in its own units: its size, and where the tower and the hills stand in it.
const DRAWING = { width: 1920, height: 1080 };
const TOWER = { x: 222, foot: 760, room: 262 };
const SKY = {
    night: { y: 250, lowest: 345 },
    day: { y: 330, lowest: 410 }
};
// how far right of the tower the moon or sun hangs, and how far across a narrow strip it may go
const LIGHT = { besideTower: 100, across: 0.68 };
const RIGHT_LAND = { gap: 14, top: 690, treeTop: 640, pine: 1712 };

// How far the nearest layer ever rises. It must stop: a page with every section open is many screens long.
const FULL_TRAVEL = 800;

/**
 * Where the movable parts of the drawing go, in its own units.
 * @param {{ width: number, height: number, frame: number, isDay: boolean, about: ?{ bottom: number, right: number } }}
 *   view - the window and the page frame's width; `about` is the About text's edges, or null when it isn't beside
 *   the frame. All in CSS pixels.
 */
export function placeScene({ width, height, frame, isDay, about }) {
    const scale = Math.max(width / DRAWING.width, height / DRAWING.height);
    const edge = (DRAWING.width - width / scale) / 2;
    const strip = (width - frame) / 2 / scale;
    const size = Math.min(1, strip / TOWER.room);
    const towerX = edge + Math.min(strip / 2, TOWER.x);
    const sky = isDay ? SKY.day : SKY.night;
    const isPineCrowded = Boolean(about) && about.right / scale + edge > RIGHT_LAND.pine;
    const landTop = isPineCrowded ? RIGHT_LAND.treeTop : RIGHT_LAND.top;
    return {
        scale,
        tower: { x: towerX, size },
        light: {
            x: Math.min(towerX + LIGHT.besideTower * size, edge + strip * LIGHT.across),
            // it comes down with the shrinking tower, but never behind the hills
            y: Math.min(TOWER.foot + (sky.y - TOWER.foot) * size, sky.lowest)
        },
        drop: about ? Math.max(0, about.bottom / scale + RIGHT_LAND.gap - landTop) : 0,
        isPineCrowded
    };
}

async function loadLayers() {
    const response = await fetch(SCENE_FILE);
    if (!response.ok) throw new Error(`The scene did not load (${response.status})`);
    const drawing = new DOMParser().parseFromString(await response.text(), "image/svg+xml");
    // browsers put a parsererror element in a damaged file instead of throwing
    if (!drawing.documentElement.matches("svg") || drawing.querySelector("parsererror")) {
        throw new Error("The scene is damaged");
    }
    return [...drawing.documentElement.children].map((layer) => document.importNode(layer, true));
}

function findParts(backdrop) {
    return {
        tower: backdrop.querySelector(".scene-gutter"),
        sky: backdrop.querySelector(".scene-sky"),
        pine: backdrop.querySelector(".scene-lone-pine"),
        lit: backdrop.querySelectorAll(".scene-lit"),
        rightLand: backdrop.querySelectorAll(".scene-drop"),
        moving: backdrop.querySelectorAll("[data-speed]")
    };
}

function renderPlacement(parts, { tower, light, drop, isPineCrowded }) {
    const resize = `scale(${tower.size})`;
    parts.tower.setAttribute(
        "transform",
        `translate(${tower.x} ${TOWER.foot}) ${resize} translate(${-TOWER.x} ${-TOWER.foot})`
    );
    parts.sky.setAttribute("transform", `translate(${light.x} ${light.y}) ${resize}`);
    parts.lit.forEach((haze) => {
        haze.setAttribute("cx", light.x);
        haze.setAttribute("cy", light.y);
    });
    parts.rightLand.forEach((land) => land.setAttribute("transform", `translate(0 ${drop})`));
    parts.pine.toggleAttribute("hidden", isPineCrowded);
}

function measurePage(backdrop, isDay) {
    const { width, height } = backdrop.getBoundingClientRect();
    const frame = document.querySelector(".site-frame").getBoundingClientRect();
    const about = document.querySelector(".about-site").getBoundingClientRect();
    const isBeside = about.left >= frame.right;
    return {
        width,
        height,
        frame: frame.width,
        isDay,
        about: isBeside ? { bottom: about.bottom + window.scrollY, right: about.right } : null
    };
}

function showScene(backdrop, layers) {
    const isDay = window.matchMedia("(prefers-color-scheme: light)");
    const holdsStill = window.matchMedia("(prefers-reduced-motion: reduce)");
    backdrop.append(...layers);
    const parts = findParts(backdrop);
    let scale = 1;
    let isWaiting = false;

    const move = () => {
        isWaiting = false;
        const travel = holdsStill.matches ? 0 : FULL_TRAVEL * (1 - Math.exp(-window.scrollY / FULL_TRAVEL)) * scale;
        parts.moving.forEach((layer) => (layer.style.transform = `translateY(${-travel * layer.dataset.speed}px)`));
    };
    const place = () => {
        const page = measurePage(backdrop, isDay.matches);
        // hidden, as in a window made narrow since
        if (!page.width) return;
        const placement = placeScene(page);
        renderPlacement(parts, placement);
        scale = placement.scale;
        move();
    };
    const moveNextFrame = () => {
        if (isWaiting) return;
        isWaiting = true;
        requestAnimationFrame(move);
    };

    place();
    const resized = new ResizeObserver(place);
    // the header too: a taller one moves the About text without resizing it
    [backdrop, document.querySelector(".site-header"), document.querySelector(".about-site")].forEach((node) =>
        resized.observe(node)
    );
    isDay.addEventListener("change", place);
    holdsStill.addEventListener("change", move);
    window.addEventListener("scroll", moveNextFrame, { passive: true });
}

/** Draws the scene the first time the window has room for it. Without the drawing, style.css still paints the sky. */
export function wireScene(onError) {
    const shows = window.matchMedia(SCENE_SHOWS);
    const show = async () => {
        if (!shows.matches) return;
        shows.removeEventListener("change", show);
        try {
            showScene(document.querySelector(".site-backdrop"), await loadLayers());
        } catch (error) {
            onError(error);
        }
    };
    shows.addEventListener("change", show);
    show();
}
