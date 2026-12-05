// Shared with the compose page on the upload server, so both look the same:
// the Kodiak theme, then the parts that belong to this site only.
import "../feed-service/src/kodiak.css";
import "../feed-service/src/site.css";
import type { Metadata } from "next";
import {
    SITE_DESCRIPTION,
    SITE_NAME,
    openGraphDefaults,
    twitterDefaults,
} from "./site-metadata";

// Defaults for every page. Post pages set their own title, description and
// image. The image for pages without one comes from opengraph-image.tsx.
export const metadata: Metadata = {
    metadataBase: new URL("https://kristianpayne.dev"),
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    openGraph: {
        ...openGraphDefaults,
        type: "website",
        title: SITE_NAME,
        description: SITE_DESCRIPTION,
    },
    twitter: {
        ...twitterDefaults,
        title: SITE_NAME,
        description: SITE_DESCRIPTION,
    },
};

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html lang="en">
            <body>
                <main>{children}</main>
            </body>
        </html>
    );
}
