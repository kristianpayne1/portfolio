"use client";

import { useEffect, useRef, useState } from "react";
import {
    Bar,
    BarChart,
    CartesianGrid,
    LabelList,
    XAxis,
    YAxis,
} from "recharts";
import type { ChartRow, ChartSeries, ChartSpec } from "./chart-spec";
import { userHasScrolled } from "./user-scrolled";

// Draws a chart spec (see chart-spec.ts) as a bar chart.

// Greys only, so charts sit quietly in the page like the rest of the
// site. Bright stands out most; dark is still clear of the background.
const COLORS: Record<string, string> = {
    bright: "#babdc4",
    grey: "#8a8d94",
    dark: "#5b5e65",
};
function colorOf(series: ChartSeries) {
    return COLORS[series.color ?? ""] ?? COLORS.grey;
}

// Matches --background, --text and --muted in kodiak.css. SVG presentation
// attributes can't use CSS variables.
const BACKGROUND = "#111113";
const TEXT = "#dddddd";
const MUTED = "#b0b4ba";
const AXIS = "#3a3b40"; // --border

// An outline in the background colour, so gridlines don't run through
// the labels on top of the bars.
const HALO = {
    stroke: BACKGROUND,
    strokeWidth: 4,
    paintOrder: "stroke",
    strokeLinejoin: "round",
} as const;

// Below this width the labels no longer fit side by side, so the short
// names are used and the multiples are dropped.
const NARROW_WIDTH = 520;
const HEIGHT = 320;
const X_AXIS_HEIGHT = 46;

function formatValue(value: number, format: ChartSpec["format"]) {
    if (format === "usd") return `$${value.toFixed(2)}`;
    if (format === "duration") {
        const seconds = Math.round(value);
        const minutes = Math.floor(seconds / 60);
        if (minutes === 0) return `${seconds}s`;
        return seconds % 60 === 0
            ? `${minutes}m`
            : `${minutes}m ${seconds % 60}s`;
    }
    return value.toLocaleString("en-GB");
}

// Ticks for the Y axis at round steps (whole minutes, round dollar
// amounts), about four of them, from 0 to at least the largest value.
function axisTicks(max: number, format: ChartSpec["format"]) {
    const steps =
        format === "duration"
            ? [15, 30, 60, 120, 300, 600, 900, 1800, 3600]
            : [-2, -1, 0, 1, 2, 3, 4, 5, 6].flatMap((power) =>
                  [1, 2, 2.5, 5].map((step) => step * Math.pow(10, power))
              );
    const step =
        steps.find((candidate) => max / candidate <= 4) ??
        steps[steps.length - 1];
    const ticks = [0];
    while (ticks[ticks.length - 1] < max) {
        ticks.push(ticks[ticks.length - 1] + step);
    }
    return ticks;
}

function formatTick(value: number, format: ChartSpec["format"]) {
    if (value === 0) return "0";
    // "$1" rather than "$1.00" for whole dollars.
    if (format === "usd" && Number.isInteger(value)) return `$${value}`;
    return formatValue(value, format);
}

function numberOf(value: unknown) {
    return typeof value === "number" ? value : 0;
}

function stackOf(series: ChartSeries) {
    return series.stack ?? series.key;
}

export default function Chart({ spec }: { spec: ChartSpec }) {
    // Recharts needs a width in pixels, so the chart is drawn once the
    // container has been measured (after the page loads).
    const container = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(0);
    useEffect(() => {
        const element = container.current;
        if (!element) return;
        const observer = new ResizeObserver(([entry]) =>
            setWidth(Math.floor(entry.contentRect.width))
        );
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    // The bars grow in when the chart is scrolled to, so the animation
    // isn't over before anyone sees it. A chart on screen before the person
    // has scrolled (on load, or where a reload puts them back) just shows,
    // and so does every chart for people who have asked for less motion.
    const [seen, setSeen] = useState(false);
    const [animate, setAnimate] = useState(false);
    useEffect(() => {
        const element = container.current;
        if (!element) return;
        const lessMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (!entry.isIntersecting) return;
                const scrolledTo = userHasScrolled();
                // Wait until enough of it is showing to see the bars grow.
                if (scrolledTo && entry.intersectionRatio < 0.1) return;
                setAnimate(scrolledTo && !lessMotion);
                setSeen(true);
                observer.disconnect();
            },
            { threshold: 0.1 }
        );
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    const narrow = width > 0 && width < NARROW_WIDTH;
    const stacks = spec.stacks ?? {};

    // Stacks in the order their first series appears.
    const stackOrder: string[] = [];
    for (const series of spec.series) {
        const stack = stackOf(series);
        if (!stackOrder.includes(stack)) stackOrder.push(stack);
    }

    // The series a row's stack label sits on: the highest one with a value.
    // Recharts draws no label on an empty segment, so a zero on top (like
    // Haiku doing no work) would otherwise lose the whole label.
    function labelSeries(row: ChartRow, stack: string) {
        const inStack = spec.series.filter((s) => stackOf(s) === stack);
        const withValue = inStack.filter((s) => numberOf(row[s.key]) > 0);
        return (withValue.at(-1) ?? inStack.at(-1))?.key;
    }

    function stackTotal(row: ChartRow, stack: string) {
        return spec.series
            .filter((series) => stackOf(series) === stack)
            .reduce((sum, series) => sum + numberOf(row[series.key]), 0);
    }

    function stackLabel(stack: string) {
        const info = stacks[stack] ?? {};
        return (narrow ? info.short : undefined) ?? info.label ?? stack;
    }

    function multipleText(row: ChartRow, stack: string) {
        const compare = stacks[stack]?.compare;
        if (!compare || narrow) return null;
        const other = stackTotal(row, compare);
        if (other === 0) return null;
        const multiple = stackTotal(row, stack) / other;
        return `${multiple.toFixed(1)}×`;
    }

    const fontSize = narrow ? 12 : 13;

    const largest = Math.max(
        0,
        ...spec.data.flatMap((row) =>
            stackOrder.map((stack) => stackTotal(row, stack))
        )
    );
    const ticks = axisTicks(largest, spec.format);

    // The label on top of a bar: its stack's name, its total and, if
    // asked for, the total as a multiple of another stack's (the bar
    // beside it).
    function renderStackLabel(stack: string, seriesKey: string) {
        function StackLabel(props: {
            x?: number | string;
            y?: number | string;
            width?: number | string;
            index?: number;
        }) {
            const row = spec.data[props.index ?? 0];
            if (!row || labelSeries(row, stack) !== seriesKey) return null;
            const x = Number(props.x) + Number(props.width) / 2;
            const multiple = multipleText(row, stack);
            const lines = [
                { text: stackLabel(stack), color: MUTED },
                {
                    text: formatValue(stackTotal(row, stack), spec.format),
                    color: TEXT,
                },
                ...(multiple ? [{ text: multiple, color: MUTED }] : []),
            ];
            const lineHeight = fontSize + 3;
            const top = Number(props.y) - 6 - (lines.length - 1) * lineHeight;
            return (
                <text
                    x={x}
                    y={top}
                    textAnchor="middle"
                    fontSize={fontSize}
                    {...HALO}
                >
                    {lines.map((line, i) => (
                        <tspan
                            key={i}
                            x={x}
                            dy={i === 0 ? 0 : lineHeight}
                            fill={line.color}
                        >
                            {line.text}
                        </tspan>
                    ))}
                </text>
            );
        }
        return StackLabel;
    }

    // The group's label under its bars, with its note below that.
    function GroupTick(props: {
        x?: number | string;
        y?: number | string;
        payload?: { index: number };
    }) {
        const row = spec.data[props.payload?.index ?? 0];
        if (!row) return null;
        const label = (narrow ? row.short : undefined) ?? row.label;
        return (
            <text
                x={Number(props.x)}
                y={Number(props.y) + 14}
                textAnchor="middle"
                fontSize={fontSize}
            >
                <tspan x={Number(props.x)} fill={TEXT}>
                    {label}
                </tspan>
                {row.note && (
                    <tspan x={Number(props.x)} dy={fontSize + 4} fill={MUTED}>
                        {row.note}
                    </tspan>
                )}
            </text>
        );
    }

    // Room above the plot for the labels on top of the bars, only as much
    // as they need. The axis usually ends above the tallest bar, so most
    // labels fit inside the plot and need no extra room at all.
    const topTick = ticks[ticks.length - 1];
    const plotSpace = HEIGHT - X_AXIS_HEIGHT;
    let topMargin = fontSize; // enough for the top tick's own label
    for (const row of spec.data) {
        for (const stack of stackOrder) {
            const lines = multipleText(row, stack) ? 3 : 2;
            const labelHeight = 6 + (lines - 1) * (fontSize + 3) + fontSize;
            // The share of the plot above this bar, empty for its label.
            const free = topTick
                ? (topTick - stackTotal(row, stack)) / topTick
                : 0;
            // labelHeight <= margin + free * (plotSpace - margin)
            const needed = (labelHeight - free * plotSpace) / (1 - free);
            topMargin = Math.max(topMargin, Math.ceil(needed));
        }
    }

    const legend = spec.series.filter((series) => series.name);

    return (
        <figure className="chart">
            {spec.title && (
                <figcaption className="chart-title">{spec.title}</figcaption>
            )}
            {spec.subtitle && <p className="chart-subtitle">{spec.subtitle}</p>}
            {legend.length > 0 && (
                <ul className="chart-legend">
                    {legend.map((series) => (
                        <li key={series.key}>
                            <span
                                className="chart-swatch"
                                style={{
                                    background: colorOf(series),
                                }}
                            />
                            {series.name}
                        </li>
                    ))}
                </ul>
            )}
            <div
                ref={container}
                className="chart-plot"
                style={{ height: HEIGHT }}
                aria-hidden="true"
            >
                {width > 0 && seen && (
                    <BarChart
                        width={width}
                        height={HEIGHT}
                        data={spec.data}
                        margin={{
                            top: topMargin,
                            right: 0,
                            bottom: 0,
                            left: 0,
                        }}
                        barCategoryGap={narrow ? "8%" : "12%"}
                        barGap={narrow ? 4 : 8}
                    >
                        <XAxis
                            dataKey="label"
                            tick={GroupTick}
                            tickLine={false}
                            axisLine={{ stroke: AXIS }}
                            interval={0}
                            height={X_AXIS_HEIGHT}
                        />
                        <CartesianGrid
                            vertical={false}
                            stroke={AXIS}
                            strokeDasharray="3 3"
                        />
                        <YAxis
                            ticks={ticks}
                            domain={[0, ticks[ticks.length - 1]]}
                            interval={0}
                            tickFormatter={(value: number) =>
                                formatTick(value, spec.format)
                            }
                            tick={{ fill: MUTED, fontSize }}
                            tickLine={{ stroke: AXIS }}
                            axisLine={{ stroke: AXIS }}
                            width={narrow ? 44 : 52}
                        />
                        {spec.series.map((series) => {
                            const stack = stackOf(series);
                            return (
                                <Bar
                                    key={series.key}
                                    dataKey={series.key}
                                    stackId={stack}
                                    fill={colorOf(series)}
                                    // A thin line in the background colour
                                    // keeps stacked parts visibly apart.
                                    stroke={BACKGROUND}
                                    strokeWidth={2}
                                    isAnimationActive={animate}
                                    animationBegin={0}
                                    animationDuration={350}
                                    animationEasing="ease-out"
                                >
                                    <LabelList
                                        dataKey={series.key}
                                        content={renderStackLabel(
                                            stack,
                                            series.key
                                        )}
                                    />
                                </Bar>
                            );
                        })}
                    </BarChart>
                )}
            </div>
            {/* The same numbers as a table, for screen readers. */}
            <div className="visually-hidden">
                <table>
                    <thead>
                        <tr>
                            <th></th>
                            {spec.series.map((series) => (
                                <th key={series.key}>
                                    {series.name ?? stackLabel(stackOf(series))}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {spec.data.map((row) => (
                            <tr key={row.label}>
                                <th>{row.label}</th>
                                {spec.series.map((series) => (
                                    <td key={series.key}>
                                        {formatValue(
                                            numberOf(row[series.key]),
                                            spec.format
                                        )}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {spec.caption && <span className="caption">{spec.caption}</span>}
        </figure>
    );
}
