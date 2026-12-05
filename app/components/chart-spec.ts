// Kept apart from chart.tsx, which is a client component, so the server
// can parse a spec before rendering it.

// A bar chart is drawn from JSON, written in a post as a fenced code block
// marked "chart" (see post-body.tsx):
//
//   {
//     "title": "Shown above the chart",
//     "subtitle": "Optional, smaller, below the title",
//     "caption": "Optional, below the chart, like an image's caption",
//     "format": "usd" | "duration" | "number",   // duration is in seconds
//     "series": [
//       // One coloured part of a bar. Series that share a "stack" are
//       // stacked into one bar (the stack defaults to the series' key).
//       // Series without a "name" are left out of the legend.
//       { "key": "planner", "name": "Planner", "stack": "tree", "color": "bright" }
//     ],
//     "stacks": {
//       // How each bar is labelled. "short" is used on narrow screens.
//       // "compare" also shows the total as a multiple of another stack's.
//       "tree": { "label": "Tree", "short": "Tree", "compare": "opus" }
//     },
//     "data": [
//       // One group of bars. "short" is used on narrow screens and "note"
//       // is shown under the label.
//       { "label": "Orders", "short": "Orders", "note": "1 run", "planner": 0.89 }
//     ]
//   }
//
// Colours: "bright", "grey" or "dark".

export type ChartSeries = {
    key: string;
    name?: string;
    stack?: string;
    color?: string;
};

export type ChartStack = {
    label?: string;
    short?: string;
    compare?: string;
};

export type ChartRow = {
    label: string;
    short?: string;
    note?: string;
    [key: string]: string | number | undefined;
};

export type ChartSpec = {
    title?: string;
    subtitle?: string;
    caption?: string;
    format?: "usd" | "duration" | "number";
    series: ChartSeries[];
    stacks?: Record<string, ChartStack>;
    data: ChartRow[];
};

// Accepts anything parsed from JSON and returns a spec, or null if it is
// missing the parts a chart needs.
export function parseChartSpec(json: string): ChartSpec | null {
    try {
        const spec = JSON.parse(json);
        if (
            !spec ||
            !Array.isArray(spec.series) ||
            !Array.isArray(spec.data) ||
            spec.series.some((s: unknown) => typeof s?.["key"] !== "string")
        ) {
            return null;
        }
        return spec;
    } catch {
        return null;
    }
}
