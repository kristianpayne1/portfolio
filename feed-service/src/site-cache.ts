// Tells the website that posts changed, so it drops its cached copies of
// the feed, post pages and sitemap straight away instead of waiting for
// them to expire. Called after a post is published, edited or deleted.
//
// Needs REVALIDATE_TOKEN, set to the same value here and on the website.
// Without it this does nothing and the site catches up within minutes.
// A failure is logged but never fails the change itself.

import { config } from "./config.ts";

export async function refreshSiteCache(): Promise<void> {
    if (!config.revalidateToken) return;
    try {
        const response = await fetch(`${config.siteUrl}/api/revalidate`, {
            method: "POST",
            headers: { Authorization: `Bearer ${config.revalidateToken}` },
            signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) {
            console.error(`Site cache refresh failed: HTTP ${response.status}`);
        }
    } catch (error) {
        console.error("Site cache refresh failed:", error);
    }
}
