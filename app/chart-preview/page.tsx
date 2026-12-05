import type { Metadata } from "next";
import { SITE_NAME } from "../site-metadata";
import ChartPreview from "./chart-preview";

// Draws one chart for the compose page's preview, which shows this page in
// a frame (see chart-preview.tsx). Not meant to be visited on its own.

export const metadata: Metadata = {
    title: `Chart preview | ${SITE_NAME}`,
    robots: { index: false },
};

export default function ChartPreviewPage() {
    return <ChartPreview />;
}
