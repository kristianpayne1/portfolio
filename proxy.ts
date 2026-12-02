import { NextResponse, type NextRequest } from "next/server";
import { getVisiblePost } from "./app/posts";

// Answers "410 Gone" for posts that were deleted, so search engines drop
// them for good. A page can only answer 200 or 404 (notFound()), so the
// status is set here, before app/p/[id]/page.tsx runs. Everything else,
// including unknown ids (404), goes on to the page as usual.

export const config = {
    matcher: [
        {
            source: "/p/:id",
            // Skip link prefetches, or every post on screen in the feed
            // would cost a request to the feed service. The real visit is
            // still checked. (Next hides this header from the proxy itself,
            // so it can only be tested here.)
            missing: [{ type: "header", key: "next-router-prefetch" }],
        },
    ],
};

export async function proxy(request: NextRequest) {
    const id = request.nextUrl.pathname.slice("/p/".length);
    const post = await getVisiblePost(id);
    if (post.status !== "deleted") return NextResponse.next();

    return gone(request);
}

// The body is app/gone/page.tsx, fetched from this site so it has the same
// layout and stylesheet as every other page. Falls back to plain text.
async function gone(request: NextRequest): Promise<Response> {
    try {
        const page = await fetch(new URL("/gone", request.url));
        if (page.ok) {
            return new Response(page.body, {
                status: 410,
                headers: { "Content-Type": "text/html; charset=utf-8" },
            });
        }
    } catch {
        // Fall through to the plain text answer.
    }
    return new Response("410 Gone. This post was deleted.", {
        status: 410,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
}
