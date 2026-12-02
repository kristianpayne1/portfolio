import type { Metadata } from "next";
import Link from "next/link";
import { SITE_NAME } from "../site-metadata";

// The body of the "410 Gone" answer for deleted posts (see proxy.ts).
// Plain, like app/not-found.tsx.

export const metadata: Metadata = {
    title: `Post deleted | ${SITE_NAME}`,
    robots: { index: false },
};

export default function Gone() {
    return (
        <>
            <p>410 Gone. This post was deleted.</p>
            <p>
                <Link href="/">← All posts</Link>
            </p>
        </>
    );
}
