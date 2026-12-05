// A tree diagram drawn from indented text, written in a post as a fenced
// code block marked "tree" (see post-body.tsx):
//
//   ```tree
//   Planner (Opus 5.5): plans, reviews, talks to me
//     Splitter (Sonnet 5.5): breaks a feature into tasks
//       Leaf (Haiku 5.5): one small task
//     Splitter (Sonnet 5.5)
//
//   An optional caption, after a blank line
//   ```
//
// Each line is a box, and a line indented further than the one above it is
// its child. Text after the first ": " is shown smaller, under the name.
// The tree is drawn top down, like an org chart (see theme.css).
//
// Plain HTML and CSS. JavaScript (tree-view.tsx) adds the rest: it
// shrinks a tree that is too wide to fit, and opens it full screen to drag
// and zoom. Without JavaScript a tree too wide to fit scrolls sideways. The
// compose page's preview draws the same HTML (see compose.html): keep the
// two in step.

import TreeView from "./tree-view";

export type TreeNode = {
    name: string;
    detail?: string;
    children: TreeNode[];
};

export type Tree = {
    roots: TreeNode[];
    caption?: string;
};

// Returns null if there is no tree to draw, so the block shows as plain
// code instead.
export function parseTree(source: string): Tree | null {
    const lines = source.replace(/\t/g, "    ").split("\n");
    while (lines.length > 0 && lines[0].trim() === "") lines.shift();

    // Everything after the first blank line is the caption.
    const blank = lines.findIndex((line) => line.trim() === "");
    const treeLines = blank === -1 ? lines : lines.slice(0, blank);
    const caption =
        blank === -1
            ? ""
            : lines
                  .slice(blank + 1)
                  .map((line) => line.trim())
                  .filter(Boolean)
                  .join(" ");

    const roots: TreeNode[] = [];
    // The nodes a new line could belong to, with how far each is indented.
    const open: { indent: number; node: TreeNode }[] = [];
    for (const line of treeLines) {
        const indent = line.length - line.trimStart().length;
        const text = line.trim();
        const split = text.indexOf(": ");
        const node: TreeNode =
            split === -1
                ? { name: text, children: [] }
                : {
                      name: text.slice(0, split).trim(),
                      detail: text.slice(split + 2).trim(),
                      children: [],
                  };

        while (open.length > 0 && open[open.length - 1].indent >= indent) {
            open.pop();
        }
        const parent = open[open.length - 1];
        (parent ? parent.node.children : roots).push(node);
        open.push({ indent, node });
    }

    if (roots.length === 0) return null;
    return caption ? { roots, caption } : { roots };
}

function TreeItem({ node }: { node: TreeNode }) {
    return (
        <li>
            <span className="tree-node">
                <span className="tree-name">{node.name}</span>
                {node.detail && (
                    <span className="tree-detail">{node.detail}</span>
                )}
            </span>
            {node.children.length > 0 && (
                <ul>
                    {node.children.map((child, i) => (
                        <TreeItem key={i} node={child} />
                    ))}
                </ul>
            )}
        </li>
    );
}

export default function TreeDiagram({ tree }: { tree: Tree }) {
    return (
        <figure className="tree">
            <TreeView>
                <ul>
                    {tree.roots.map((node, i) => (
                        <TreeItem key={i} node={node} />
                    ))}
                </ul>
            </TreeView>
            {tree.caption && (
                <figcaption className="caption">{tree.caption}</figcaption>
            )}
        </figure>
    );
}
