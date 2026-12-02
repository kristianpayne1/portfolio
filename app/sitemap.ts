import type { MetadataRoute } from "next";
import { getVisiblePosts } from "./posts";

// The home page plus a page for every public post, so search engines find
// the posts and drop the old portfolio pages. Private and deleted posts are
// left out by getVisiblePosts.

// Rebuilt at most every 3 minutes (the cache time of the post lists), or
// straight away when the feed service reports a change (app/api/revalidate).
export const revalidate = 180;

const SITE_URL = "https://kristianpayne.dev";
const PAGE_SIZE = 50; // the most the feed service returns at once

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const posts: MetadataRoute.Sitemap = [];
    let cursor: string | null = null;

    // Walk every page of the feed. If the feed service is offline, the
    // sitemap still lists the home page.
    do {
        const page = await getVisiblePosts(cursor, PAGE_SIZE);
        if (!page) break;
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
