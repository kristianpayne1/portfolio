import type { Metadata } from "next";
import EntryArticle, { type EntriesResponse } from "./components/entry";
import LoadMore from "./components/load-more";
import { FEED_API_URL, fetchFromFeed } from "./feed-api";
import { SITE_NAME, openGraphDefaults, twitterDefaults } from "./site-metadata";

// The feed: plain HTML styled by feed-service/src/theme.css. The server
// renders the newest posts; LoadMore adds older ones while scrolling.

const FIRST_PAGE_SIZE = 20;

const HOME_DESCRIPTION =
    "A running feed of short posts from Kristian Payne: notes on code and AI, game dev logs, photos, videos and voice memos.";

export const metadata: Metadata = {
    description: HOME_DESCRIPTION,
    alternates: { canonical: "/" },
    openGraph: {
        ...openGraphDefaults,
        type: "website",
        url: "/",
        title: SITE_NAME,
        description: HOME_DESCRIPTION,
    },
    twitter: {
        ...twitterDefaults,
        title: SITE_NAME,
        description: HOME_DESCRIPTION,
    },
};

// Rebuild the page in the background at most every 3 minutes.
export const revalidate = 180;

export default async function Home() {
    const response = await fetchFromFeed(
        `/entries?limit=${FIRST_PAGE_SIZE}`,
        revalidate
    );
    if (!response?.ok) {
        return <p>The feed is unavailable right now.</p>;
    }
    const firstPage: EntriesResponse = await response.json();

    if (firstPage.entries.length === 0) {
        return <p>Nothing posted yet.</p>;
    }

    return (
        <>
            {firstPage.entries.map((entry) => (
                <EntryArticle key={entry.id} entry={entry} />
            ))}
            <LoadMore
                apiUrl={FEED_API_URL}
                // Older versions of the feed service do not send nextCursor.
                firstCursor={firstPage.nextCursor ?? null}
            />
        </>
    );
}
