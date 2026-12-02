import { ImageResponse } from "next/og";

// The link preview image for pages without one of their own: the name on
// the site's dark background, in the site's heading colour. Verdana cannot
// be bundled (it is not openly licensed), so this uses the default sans-serif.

export const alt = "Kristian Payne";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
    return new ImageResponse(
        <div
            style={{
                width: "100%",
                height: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "#111113",
                color: "#eeeeee",
                fontSize: 72,
            }}
        >
            Kristian Payne
        </div>,
        size
    );
}
