import Markdown, { type Components, type ExtraProps } from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import { parseChartSpec } from "./chart-spec";
import Chart from "./lazy-chart";

// Plain HTML output, styled by theme.css. Raw HTML in a post is never
// rendered (react-markdown escapes it).

// Embedded media uses Markdown image syntax for every kind of file:
//   ![Optional caption](https://media.kristianpayne.dev/media/abc.mp4)
// The file extension decides whether it shows as a video, audio or image.
function EmbeddedMedia({ src, caption }: { src: string; caption: string }) {
    const extension = src.split(".").pop()?.toLowerCase();

    let media;
    if (extension === "mp4" || extension === "mov" || extension === "webm") {
        // "#t=0.001" makes iOS Safari show the first frame before playing.
        // Without it the video is blank until tapped.
        media = (
            <video
                src={`${src}#t=0.001`}
                muted
                loop
                playsInline
                controls
                preload="metadata"
            />
        );
    } else if (
        extension === "m4a" ||
        extension === "mp3" ||
        extension === "aac"
    ) {
        media = <audio src={src} controls preload="metadata" />;
    } else {
        // eslint-disable-next-line @next/next/no-img-element
        media = <img src={src} alt={caption} loading="lazy" />;
    }

    // Spans (styled as blocks) rather than <figure>, because Markdown puts
    // images inside a <p>, and a <figure> is not allowed there.
    return (
        <span className="embed">
            {media}
            {caption && <span className="caption">{caption}</span>}
        </span>
    );
}

// The text of a fenced code block marked "chart", or null for any other
// block. The <pre> holds one <code class="language-chart"> with the text.
function chartSource(node: ExtraProps["node"]) {
    const code = node?.children[0];
    if (code?.type !== "element" || code.tagName !== "code") return null;
    const classes = code.properties.className;
    if (!Array.isArray(classes) || !classes.includes("language-chart")) {
        return null;
    }
    const text = code.children[0];
    return text?.type === "text" ? text.value : null;
}

const components: Components = {
    // Links in posts open in a new tab.
    a: ({ href, children }) => (
        <a href={href} target="_blank" rel="noopener noreferrer">
            {children}
        </a>
    ),
    // A fenced code block marked "chart" is drawn as a chart. If its JSON
    // is invalid, it shows as a normal code block so the mistake is visible.
    pre: ({ node, children }) => {
        const source = chartSource(node);
        const spec = source === null ? null : parseChartSpec(source);
        return spec ? <Chart spec={spec} /> : <pre>{children}</pre>;
    },
    img: ({ src, alt }) =>
        typeof src === "string" ? (
            <EmbeddedMedia src={src} caption={alt ?? ""} />
        ) : null,
};

export default function PostBody({ markdown }: { markdown: string }) {
    return (
        <Markdown
            // GFM: turns bare URLs into links, plus strikethrough and tables.
            // Breaks: a single newline becomes a line break, the way text
            // typed on a phone is expected to look.
            remarkPlugins={[remarkGfm, remarkBreaks]}
            components={components}
        >
            {markdown}
        </Markdown>
    );
}
