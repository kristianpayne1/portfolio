import type { MetadataRoute } from "next";
import type { EntriesResponse } from "./components/entry";
import { fetchFromFeed } from "./feed-api";

// The home page plus a page for every public post, so search engines find
// the posts and drop the old portfolio pages.

// Rebuilt at most once an hour.
export const revalidate = 3600;

const SITE_URL = "https://kristianpayne.dev";
const PAGE_SIZE = 50; // the most the feed service returns at once

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const posts: MetadataRoute.Sitemap = [];
    let cursor: string | null = null;

    // Walk every page of the feed. If the feed service is offline, the
    // sitemap still lists the home page.
    do {
        const path = cursor
            ? `/entries?limit=${PAGE_SIZE}&before=${encodeURIComponent(cursor)}`
            : `/entries?limit=${PAGE_SIZE}`;
        const response = await fetchFromFeed(path, revalidate);
        if (!response?.ok) break;
        const page: EntriesResponse = await response.json();
        for (const entry of page.entries) {
            posts.push({
                url: `${SITE_URL}/p/${entry.id}`,
                lastModified: entry.created_at,
            });
        }
        cursor = page.nextCursor ?? null;
    } while (cursor);

    return [
        {
            url: SITE_URL,
            lastModified: posts[0]?.lastModified ?? new Date(),
        },
        ...posts,
    ];
}
