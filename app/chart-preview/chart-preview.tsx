"use client";

import { useEffect, useRef, useState } from "react";
import Chart from "../components/chart";
import { parseChartSpec, type ChartSpec } from "../components/chart-spec";

// The chart's JSON comes after the "#" in the address, which the browser
// never sends to the server, so this page is the same static file for
// every chart. The compose page frames it (see compose.html) and sizes the
// frame from the height this page reports.
export default function ChartPreview() {
    const page = useRef<HTMLDivElement>(null);
    const [spec, setSpec] = useState<ChartSpec | null | undefined>();

    useEffect(() => {
        function read() {
            const json = decodeURIComponent(window.location.hash.slice(1));
            setSpec(parseChartSpec(json));
        }
        read();
        window.addEventListener("hashchange", read);
        return () => window.removeEventListener("hashchange", read);
    }, []);

    useEffect(() => {
        const element = page.current;
        if (!element || window.parent === window) return;
        const observer = new ResizeObserver(() =>
            // Only a height, so any page may hear it.
            window.parent.postMessage(
                {
                    type: "chart-preview-height",
                    height: Math.ceil(element.getBoundingClientRect().height),
                },
                "*"
            )
        );
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    return (
        <div ref={page} className="chart-preview-page">
            {spec && <Chart spec={spec} />}
            {spec === null && (
                <p className="muted">This chart could not be read.</p>
            )}
        </div>
    );
}
