// Whether the person has scrolled the page themselves yet, with the wheel,
// a touch, the keyboard or the scrollbar. Charts only animate in after
// that: anything the browser scrolls into view on its own
// (restoring the position on a reload, or jumping to a link) just shows.

let scrolled = false;

if (typeof window !== "undefined") {
    const EVENTS = ["wheel", "touchstart", "keydown", "pointerdown"];
    const mark = () => {
        scrolled = true;
        for (const type of EVENTS) window.removeEventListener(type, mark);
    };
    for (const type of EVENTS) {
        window.addEventListener(type, mark, { passive: true });
    }
}

export function userHasScrolled() {
    return scrolled;
}
