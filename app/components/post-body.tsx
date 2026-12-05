import type { Element, ElementContent, Root, RootContent } from "hast";
import Markdown, { type Components, type ExtraProps } from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import AutoplayVideo from "./autoplay-video";
import { parseChartSpec } from "./chart-spec";
import Chart from "./lazy-chart";
import TreeDiagram, { parseTree } from "./tree-diagram";

// Plain HTML output, styled by kodiak.css (charts and trees by site.css).
// Raw HTML in a post is never rendered (react-markdown escapes it).

// Embedded media uses Markdown image syntax for every kind of file:
//   ![Optional caption](https://media.kristianpayne.dev/media/abc.mp4)
// The file extension decides whether it shows as a video, audio or image.
// liftMedia (below) puts it in a <figure> with the caption.
function EmbeddedMedia({ src, caption }: { src: string; caption: string }) {
    const extension = src.split(".").pop()?.toLowerCase();

    let media;
    if (extension === "mp4" || extension === "mov" || extension === "webm") {
        media = <AutoplayVideo src={src} />;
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
    return media;
}

// Markdown puts an image inside a paragraph, but a <figure> is not allowed
// in a <p>. So each image directly in a paragraph is lifted out: the
// paragraph is split around it, and the image goes in a <figure>, with its
// alt text in a <figcaption>. An image anywhere else (inside a link, or in
// a short list item) stays where it is, without a caption.
// The compose page's preview does the same; keep the two in step.
function liftMedia() {
    return (tree: Root) => liftFrom(tree);
}

function liftFrom(parent: Root | Element) {
    const children: RootContent[] = [];
    for (const child of parent.children) {
        if (child.type === "element" && child.tagName === "p") {
            children.push(...splitParagraph(child));
        } else {
            if (child.type === "element") liftFrom(child);
            children.push(child);
        }
    }
    parent.children = children as ElementContent[];
}

function isImage(node: ElementContent): node is Element {
    return node.type === "element" && node.tagName === "img";
}

function splitParagraph(paragraph: Element): ElementContent[] {
    if (!paragraph.children.some(isImage)) return [paragraph];

    const parts: ElementContent[] = [];
    let run: ElementContent[] = [];
    const endRun = () => {
        const text = trimBreaks(run);
        if (text.length > 0) parts.push({ ...paragraph, children: text });
        run = [];
    };
    for (const child of paragraph.children) {
        if (isImage(child)) {
            endRun();
            parts.push(figure(child));
        } else {
            run.push(child);
        }
    }
    endRun();
    return parts;
}

// Line breaks and spaces at either end of the text beside an image, left
// over from the image being on its own line.
function trimBreaks(nodes: ElementContent[]) {
    const blank = (node: ElementContent) =>
        (node.type === "element" && node.tagName === "br") ||
        (node.type === "text" && node.value.trim() === "");
    let start = 0;
    let end = nodes.length;
    while (start < end && blank(nodes[start])) start++;
    while (end > start && blank(nodes[end - 1])) end--;
    return nodes.slice(start, end);
}

function figure(image: Element): Element {
    const caption = String(image.properties.alt ?? "");
    const children: ElementContent[] = [image];
    if (caption) {
        children.push({
            type: "element",
            tagName: "figcaption",
            properties: {},
            children: [{ type: "text", value: caption }],
        });
    }
    return { type: "element", tagName: "figure", properties: {}, children };
}

// The language and text of a fenced code block, such as "chart". The <pre>
// holds one <code class="language-chart"> with the text.
function codeBlock(node: ExtraProps["node"]) {
    const code = node?.children[0];
    if (code?.type !== "element" || code.tagName !== "code") return null;
    const classes = code.properties.className;
    const language = Array.isArray(classes)
        ? classes
              .map(String)
              .find((name) => name.startsWith("language-"))
              ?.slice("language-".length)
        : undefined;
    const text = code.children[0];
    if (!language || text?.type !== "text") return null;
    return { language, text: text.value };
}

const components: Components = {
    // Links in posts open in a new tab.
    a: ({ href, children }) => (
        <a href={href} target="_blank" rel="noopener noreferrer">
            {children}
        </a>
    ),
    // Fenced code blocks marked "chart" or "tree" are drawn as a chart or
    // a tree diagram. If one can't be read, it shows as a normal code block
    // so the mistake is visible.
    pre: ({ node, children }) => {
        const block = codeBlock(node);
        if (block?.language === "chart") {
            const spec = parseChartSpec(block.text);
            if (spec) return <Chart spec={spec} />;
        }
        if (block?.language === "tree") {
            const tree = parseTree(block.text);
            if (tree) return <TreeDiagram tree={tree} />;
        }
        return <pre>{children}</pre>;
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
            rehypePlugins={[liftMedia]}
            components={components}
        >
            {markdown}
        </Markdown>
    );
}
