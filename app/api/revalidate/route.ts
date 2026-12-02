import { revalidatePath, revalidateTag } from "next/cache";
import { POSTS_TAG } from "../../posts";

// Called by the feed service after a post is published, edited or deleted
// (feed-service/src/site-cache.ts), with
// "Authorization: Bearer <REVALIDATE_TOKEN>". Drops every cached copy of
// the post lists, so the feed and sitemap are rebuilt on their next visit
// instead of up to 3 minutes later. Post pages are never cached.

export async function POST(request: Request) {
    const token = process.env.REVALIDATE_TOKEN;
    if (!token || request.headers.get("authorization") !== `Bearer ${token}`) {
        return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    // expire: 0 means nobody is served the old list while it rebuilds.
    revalidateTag(POSTS_TAG, { expire: 0 });
    revalidatePath("/");
    revalidatePath("/sitemap.xml");
    revalidatePath("/p/[id]", "page");

    return Response.json({ revalidated: true });
}
