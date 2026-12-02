import type { Metadata } from "next";

// Values shared by the metadata of the layout, the home page and post pages.
// A page that sets `openGraph` or `twitter` replaces the layout's object
// instead of merging with it, so each page spreads these back in.

export const SITE_NAME = "Kristian Payne";

export const SITE_DESCRIPTION =
    "Kristian Payne's personal feed: short posts, photos, videos and voice memos.";

export const openGraphDefaults: NonNullable<Metadata["openGraph"]> = {
    siteName: SITE_NAME,
    locale: "en_GB",
};

export const twitterDefaults: NonNullable<Metadata["twitter"]> = {
    card: "summary_large_image",
};
