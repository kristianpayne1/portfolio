"use server";

import type { EntriesResponse } from "./components/entry";
import { getVisiblePosts } from "./posts";

// Older posts for endless scrolling (app/components/load-more.tsx). Runs on
// the server so scrolling reads posts the same way as every other page.
export async function loadOlderPosts(
    before: string,
    limit: number
): Promise<EntriesResponse | null> {
    return getVisiblePosts(before, limit);
}
