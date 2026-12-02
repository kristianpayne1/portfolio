import type { EntriesResponse, Entry } from "./components/entry";

// The only place the site reads posts. The feed page, post pages, sitemap,
// proxy and endless scrolling all go through getVisiblePosts and
// getVisiblePost, so a post that is private or deleted is hidden everywhere
// at once. Which posts are visible is decided by the feed service on the
// home lab (served through the Cloudflare Tunnel).

// Set FEED_API_URL to use a different feed service (for example
// `npm run dev:local` points it at a local copy).
export const FEED_API_URL =
    process.env.FEED_API_URL ?? "https://media.kristianpayne.dev";

// Cached post lists carry this tag. app/api/revalidate drops them when the
// feed service says a post was published, edited or deleted.
export const POSTS_TAG = "posts";

// Without that signal, cached lists refresh at most this often.
const LIST_CACHE_SECONDS = 180;

// One page of visible posts, newest first, older than `before` (a
// nextCursor from the previous page), or the newest ones when it is null.
// Returns null if the feed service cannot be reached.
export async function getVisiblePosts(
    before: string | null,
    limit: number
): Promise<EntriesResponse | null> {
    const query = before
        ? `limit=${limit}&before=${encodeURIComponent(before)}`
        : `limit=${limit}`;
    const response = await fetchFromFeed(`/entries?${query}`, {
        revalidate: LIST_CACHE_SECONDS,
        tags: [POSTS_TAG],
    });
    if (!response?.ok) return null;
    return response.json();
}

export type PostLookup =
    | { status: "visible"; entry: Entry }
    | { status: "deleted" } // was public, now deleted: 410 Gone
    | { status: "not-found" } // never existed, or private: 404
    | { status: "offline" }; // the feed service cannot be reached

// One post by id. Never cached: Next keeps serving a cached post after the
// feed service starts answering 404 or 410 (it only caches 200 responses),
// which is how deleted posts used to stay online.
export async function getVisiblePost(id: string): Promise<PostLookup> {
    const response = await fetchFromFeed(`/entries/${encodeURIComponent(id)}`, {
        revalidate: 0,
    });
    if (response?.status === 410) return { status: "deleted" };
    if (response?.status === 404) return { status: "not-found" };
    if (!response?.ok) return { status: "offline" };
    return { status: "visible", entry: await response.json() };
}

// Returns null if the feed service cannot be reached, so the home lab being
// offline never breaks a page or a build. Always fresh in development, so
// new posts show on refresh while you work.
async function fetchFromFeed(
    path: string,
    cache: { revalidate: number; tags?: string[] }
): Promise<Response | null> {
    try {
        return await fetch(`${FEED_API_URL}${path}`, {
            next: {
                ...cache,
                revalidate:
                    process.env.NODE_ENV === "development"
                        ? 0
                        : cache.revalidate,
            },
        });
    } catch {
        return null;
    }
}
