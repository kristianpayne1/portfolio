"use client";

import { useEffect, useRef } from "react";

// Shrinks a tree diagram (tree-diagram.tsx) that is wider than the post's
// column to fit, down to half size. Past that, or without JavaScript, it
// scrolls sideways. The compose page's preview does the same (fitTrees in
// compose.html).

const SMALLEST_FIT = 0.5;

export default function TreeView({ children }: { children: React.ReactNode }) {
    const box = useRef<HTMLDivElement>(null);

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

    return (
        <div ref={box} className="tree-scroll">
            {children}
        </div>
    );
}
