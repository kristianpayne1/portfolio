"use client";

import dynamic from "next/dynamic";

// Recharts is large, so it is only downloaded for a post that has a chart,
// not on every page that shows posts. This has to be done in a client
// component: called from a server one, Next still bundles the chart with
// every page.
const LazyChart = dynamic(() => import("./chart"));

export default LazyChart;
