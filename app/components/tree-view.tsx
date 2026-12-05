"use client";

import { useEffect, useRef, useState } from "react";

// The interactive parts of a tree diagram (tree-diagram.tsx):
//
// - In the post, a tree wider than the column is shrunk to fit, down to
//   half size. Past that, or without JavaScript, it scrolls sideways.
// - Tapping it zooms it up from the post to full screen, a little bigger
//   than in the post where there's room. There it can be dragged around and
//   zoomed (pinch, Ctrl + scroll, or the + and - keys). A click or tap that
//   doesn't drag, or Escape, zooms it back down into the post. Zooming
//   happens only there, so the tree never gets in the way of scrolling the
//   post.
//
// The compose page's preview only does the first (fitTrees in
// compose.html).

const SMALLEST_FIT = 0.5;
// How big the full screen view shows the tree at most, so opening it
// zooms in a little even when the tree already fits the post.
const LARGEST_OPEN = 1.5;
// The zoom between the post and full screen, as quick as the charts.
const ZOOM_MS = 250;
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 4;

type View = { x: number; y: number; scale: number };
type Point = { x: number; y: number };

function clampZoom(scale: number) {
    return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, scale));
}

export default function TreeView({ children }: { children: React.ReactNode }) {
    const box = useRef<HTMLDivElement>(null);
    const dialog = useRef<HTMLDialogElement>(null);
    const stage = useRef<HTMLDivElement>(null);
    const canvas = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);
    // Whether the full screen background is showing; it fades in and out.
    const [shown, setShown] = useState(false);
    const closing = useRef(false);

    // The view is kept in a ref and written straight to the canvas's style,
    // so dragging doesn't re-render React on every move.
    const view = useRef<View>({ x: 0, y: 0, scale: 1 });
    const pointers = useRef(new Map<number, Point>());
    // Whether the current press has moved or pinched, so letting go only
    // closes the view after a plain click or tap.
    const dragged = useRef(false);
    const pressStart = useRef<Point | null>(null);

    // Shrink the tree in the post to fit its column.
    useEffect(() => {
        const element = box.current;
        const tree = element?.firstElementChild;
        if (!element || !(tree instanceof HTMLElement)) return;

        function fit(element: HTMLElement, tree: HTMLElement) {
            // CSS zoom, unlike a transform, also shrinks the space the tree
            // takes up, so no gap is left below it.
            tree.style.zoom = "1";
            const scale = element.clientWidth / tree.offsetWidth;
            tree.style.zoom = String(
                Math.max(SMALLEST_FIT, Math.min(1, scale))
            );
        }

        const observer = new ResizeObserver(() => fit(element, tree));
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    function apply() {
        const { x, y, scale } = view.current;
        if (canvas.current) {
            canvas.current.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
        }
    }

    // The whole tree, centred on the screen, as big as fits up to
    // LARGEST_OPEN.
    function fittedView(): View | null {
        const area = stage.current;
        const tree = canvas.current;
        if (!area || !tree) return null;
        // offsetWidth ignores the transform, so this is the tree's own size.
        const width = tree.offsetWidth;
        const height = tree.offsetHeight;
        const scale = clampZoom(
            Math.min(
                LARGEST_OPEN,
                (area.clientWidth - 32) / width,
                (area.clientHeight - 64) / height
            )
        );
        return {
            scale,
            x: (area.clientWidth - width * scale) / 2,
            y: (area.clientHeight - height * scale) / 2,
        };
    }

    // Exactly over the tree in the post, where opening starts and closing
    // ends. The full screen view sits at the top left of the window.
    function postView(): View | null {
        const posted = box.current?.firstElementChild;
        const tree = canvas.current;
        if (!posted || !tree || !tree.offsetWidth) return null;
        const rect = posted.getBoundingClientRect();
        return {
            scale: rect.width / tree.offsetWidth,
            x: rect.left,
            y: rect.top,
        };
    }

    function lessMotion() {
        return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }

    // Moves smoothly to a view, then calls done. The transition is only on
    // for this, so dragging and zooming still follow the finger exactly.
    function zoomTo(target: View, done?: () => void) {
        const tree = canvas.current;
        view.current = target;
        if (!tree || lessMotion()) {
            apply();
            done?.();
            return;
        }
        tree.style.transition = `transform ${ZOOM_MS}ms cubic-bezier(0.2, 0, 0, 1)`;
        apply();
        window.setTimeout(() => {
            tree.style.transition = "";
            done?.();
        }, ZOOM_MS);
    }

    function fitToScreen() {
        const target = fittedView();
        if (target) zoomTo(target);
    }

    // Zooms by a factor, keeping the point under (px, py) where it is.
    function zoomAt(factor: number, px: number, py: number) {
        const { x, y, scale } = view.current;
        const next = clampZoom(scale * factor);
        const ratio = next / scale;
        view.current = {
            scale: next,
            x: px - (px - x) * ratio,
            y: py - (py - y) * ratio,
        };
        apply();
    }

    function zoomCentre(factor: number) {
        const area = stage.current;
        if (!area) return;
        zoomAt(factor, area.clientWidth / 2, area.clientHeight / 2);
    }

    // While open: fit the tree, stop the page behind from scrolling, and
    // handle the scroll wheel (React's wheel events can't be cancelled).
    useEffect(() => {
        const area = stage.current;
        if (!open || !area) return;

        // Start exactly over the tree in the post (now hidden), then zoom
        // up while the background fades in.
        const start = postView();
        const target = fittedView();
        if (start && target) {
            view.current = start;
            apply();
            canvas.current?.getBoundingClientRect(); // so the start is drawn
            zoomTo(target);
        }
        setShown(true);
        if (box.current) box.current.style.visibility = "hidden";

        const root = document.documentElement;
        const overflow = root.style.overflow;
        root.style.overflow = "hidden";

        function onWheel(event: WheelEvent) {
            event.preventDefault();
            const rect = (
                event.currentTarget as HTMLElement
            ).getBoundingClientRect();
            if (event.ctrlKey || event.metaKey) {
                // Ctrl + scroll, and a trackpad pinch, zoom.
                zoomAt(
                    Math.exp(-event.deltaY * 0.01),
                    event.clientX - rect.left,
                    event.clientY - rect.top
                );
            } else {
                // Plain scrolling moves the tree around.
                view.current.x -= event.deltaX;
                view.current.y -= event.deltaY;
                apply();
            }
        }
        area.addEventListener("wheel", onWheel, { passive: false });

        return () => {
            root.style.overflow = overflow;
            area.removeEventListener("wheel", onWheel);
        };
        // These helpers only read refs.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    function openViewer() {
        dialog.current?.showModal();
        setOpen(true);
    }

    // Zooms back down into the post while the background fades, then
    // closes.
    function closeViewer() {
        if (closing.current) return;
        closing.current = true;
        setShown(false);
        const end = postView();
        const close = () => dialog.current?.close();
        if (end) zoomTo(end, close);
        else close();
    }

    // One finger or the mouse drags the tree; two fingers pinch to zoom.
    function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
        event.currentTarget.setPointerCapture(event.pointerId);
        if (pointers.current.size === 0) {
            dragged.current = false;
            pressStart.current = { x: event.clientX, y: event.clientY };
        }
        // A second finger means a pinch, not a click.
        else dragged.current = true;
        pointers.current.set(event.pointerId, {
            x: event.clientX,
            y: event.clientY,
        });
    }

    function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
        const previous = pointers.current.get(event.pointerId);
        if (!previous) return;
        const current = { x: event.clientX, y: event.clientY };

        // A few pixels of wobble still counts as a click.
        const start = pressStart.current;
        if (start && Math.hypot(current.x - start.x, current.y - start.y) > 5) {
            dragged.current = true;
        }

        if (pointers.current.size === 1) {
            view.current.x += current.x - previous.x;
            view.current.y += current.y - previous.y;
            apply();
        } else if (pointers.current.size === 2) {
            const other = Array.from(pointers.current.entries()).find(
                ([id]) => id !== event.pointerId
            )?.[1];
            if (!other) return;
            const rect = event.currentTarget.getBoundingClientRect();
            const before = Math.hypot(
                previous.x - other.x,
                previous.y - other.y
            );
            const after = Math.hypot(current.x - other.x, current.y - other.y);
            // Half the finger's move pans, as the midpoint moves by half.
            view.current.x += (current.x - previous.x) / 2;
            view.current.y += (current.y - previous.y) / 2;
            if (before > 0) {
                zoomAt(
                    after / before,
                    (current.x + other.x) / 2 - rect.left,
                    (current.y + other.y) / 2 - rect.top
                );
            } else {
                apply();
            }
        }
        pointers.current.set(event.pointerId, current);
    }

    function onPointerUp(event: React.PointerEvent<HTMLDivElement>) {
        pointers.current.delete(event.pointerId);
        if (pointers.current.size === 0 && !dragged.current) closeViewer();
    }

    function onPointerCancel(event: React.PointerEvent<HTMLDivElement>) {
        pointers.current.delete(event.pointerId);
        dragged.current = true;
    }

    function onKeyDown(event: React.KeyboardEvent<HTMLDialogElement>) {
        if (event.key === "+" || event.key === "=") zoomCentre(1.25);
        else if (event.key === "-") zoomCentre(0.8);
        else if (event.key === "0") fitToScreen();
    }

    return (
        <>
            <div className="tree-open">
                <div
                    ref={box}
                    className="tree-scroll"
                    role="button"
                    tabIndex={0}
                    aria-label="Open the diagram full screen"
                    onClick={openViewer}
                    onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            openViewer();
                        }
                    }}
                >
                    {children}
                </div>
            </div>
            <dialog
                ref={dialog}
                className="tree-viewer"
                data-shown={shown || undefined}
                aria-label="Diagram"
                // Escape zooms back down too, instead of closing at once.
                onCancel={(event) => {
                    event.preventDefault();
                    closeViewer();
                }}
                onClose={() => {
                    pointers.current.clear();
                    closing.current = false;
                    if (box.current) box.current.style.visibility = "";
                    setShown(false);
                    setOpen(false);
                }}
                onKeyDown={onKeyDown}
            >
                <div
                    ref={stage}
                    className="tree-viewer-stage"
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerCancel={onPointerCancel}
                >
                    <div ref={canvas} className="tree-scroll tree-canvas">
                        {open && children}
                    </div>
                </div>
            </dialog>
        </>
    );
}
