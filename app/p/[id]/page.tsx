import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import EntryArticle, { type Entry } from "../../components/entry";
import { FEED_API_URL, fetchFromFeed } from "../../feed-api";
import {
    SITE_NAME,
    openGraphDefaults,
    twitterDefaults,
} from "../../site-metadata";

// One post on its own page, at /p/<id>. The date of each post in the feed
// links here. Private posts have no page (the feed service returns 404).

// Built the first time it is visited, then rebuilt at most every 3 minutes.
export const revalidate = 180;

type Props = { params: Promise<{ id: string }> };

// Returns the post, null if there is no such (public) post, or "offline"
// if the feed service cannot be reached. Wrapped in `cache` so
// generateMetadata and the page share one request.
const getEntry = cache(async function getEntry(
    id: string
): Promise<Entry | null | "offline"> {
    const response = await fetchFromFeed(
        `/entries/${encodeURIComponent(id)}`,
        revalidate
    );
    if (!response) return "offline";
    if (response.status === 404) return null;
    if (!response.ok) return "offline";
    return response.json();
});

// The browser tab shows the post's title, or the start of its text. Link
// previews (Open Graph and Twitter cards) get the same title, a plain text
// description and the post's first image.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const entry = await getEntry((await params).id);
    if (!entry || entry === "offline") return {};

    const text = entry.title || firstLine(entry.caption);
    const title = text ? `${text} | ${SITE_NAME}` : SITE_NAME;
    const description = describe(entry);
    const url = `/p/${entry.id}`;
    // A page that sets `openGraph` does not inherit the layout's default
    // image, so posts without one point at it here.
    const images = [firstImage(entry) ?? DEFAULT_IMAGE];

    return {
        title,
        description,
        alternates: { canonical: url },
        openGraph: {
            ...openGraphDefaults,
            type: "article",
            publishedTime: entry.created_at,
            url,
            title,
            description,
            images,
        },
        twitter: {
            ...twitterDefaults,
            title,
            description,
            images,
        },
    };
}

// Drawn by app/opengraph-image.tsx.
const DEFAULT_IMAGE = {
    url: "/opengraph-image",
    width: 1200,
    height: 630,
    alt: SITE_NAME,
};

// The post's text as plain text, cut to about 155 characters at a word
// boundary. Posts with no text are described by their kind and date.
function describe(entry: Entry): string {
    const text = plainText(entry.caption);
    if (!text) {
        const date = new Date(entry.created_at).toLocaleDateString("en-GB", {
            dateStyle: "long",
            timeZone: "Europe/London",
        });
        return `${KIND_NAMES[entry.type]} by ${SITE_NAME}, ${date}`;
    }
    if (text.length <= 155) return text;
    const cut = text.slice(0, 155);
    const lastSpace = cut.lastIndexOf(" ");
    return `${cut.slice(0, lastSpace > 100 ? lastSpace : 155).trimEnd()}…`;
}

const KIND_NAMES: Record<Entry["type"], string> = {
    image: "Photo",
    video: "Video",
    audio: "Voice memo",
    text: "Post",
};

// Markdown to plain text, good enough for a description: drops embedded
// media, HTML tags and formatting characters, keeps link text.
function plainText(markdown: string | null): string {
    if (!markdown) return "";
    return markdown
        .replace(/!\[[^\]]*\]\([^)]*\)/g, " ") // embedded media
        .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // links
        .replace(/<[^>]+>/g, " ") // HTML tags
        .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, "") // headings, quotes, lists
        .replace(/[*~`]+/g, "") // emphasis and code
        .replace(/(?<!\w)_+|_+(?!\w)/g, "") // _emphasis_, not snake_case
        .replace(/\s+/g, " ")
        .trim();
}

// The image a link preview shows: the photo of an image post, otherwise the
// first image embedded in the text. Videos have no poster frame yet, so
// video posts fall back to the default image.
function firstImage(entry: Entry): string | null {
    if (entry.type === "image" && entry.media_url) {
        return absoluteMediaUrl(entry.media_url);
    }
    const embeds = Array.from(
        (entry.caption ?? "").matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)
    );
    const src = embeds
        .map((match) => match[1])
        .find((url) => /\.(webp|jpe?g|png|gif|avif)$/i.test(url));
    if (src) return absoluteMediaUrl(src);
    return null;
}

// The feed service already sends absolute URLs. This keeps a relative one
// (such as "media/abc.webp") from pointing at the site instead.
function absoluteMediaUrl(src: string): string {
    return new URL(src, `${FEED_API_URL}/`).toString();
}

// First line of a Markdown body, without media lines or link syntax.
function firstLine(markdown: string | null): string {
    const line =
        markdown
            ?.split("\n")
            .map((part) => part.trim())
            .find((part) => part && !part.startsWith("![")) ?? "";
    const plain = line.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
    return plain.length > 60 ? `${plain.slice(0, 57)}...` : plain;
}

export default async function PostPage({ params }: Props) {
    const entry = await getEntry((await params).id);

    if (entry === "offline") {
        return <p>The feed is unavailable right now.</p>;
    }
    if (entry === null) notFound();

    return (
        <>
            <EntryArticle entry={entry} />
            <p>
                <Link href="/">← All posts</Link>
            </p>
        </>
    );
}
