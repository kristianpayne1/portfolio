import type { MetadataRoute } from "next";

// The site is public: let crawlers in and point them at the sitemap.
export default function robots(): MetadataRoute.Robots {
    return {
        rules: [
            {
                userAgent: "*",
                allow: "/",
            },
        ],
        sitemap: "https://kristianpayne.dev/sitemap.xml",
    };
}
