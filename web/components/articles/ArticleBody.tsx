import Link from "@/shared/navigation/Link";
import type { ReactNode } from "react";
import type { Block } from "@/lib/articles";
import { Figure } from "./Figure";

const INLINE = /(\[[^\]]+\]\([^)\s]+\)|\*\*[^*]+\*\*|`[^`]+`)/g;

/** Paragraph text with [links](/path), **bold**, and `code`. Nothing else is parsed. */
export function Inline({ text }: { text: string }) {
  const parts = text.split(INLINE).filter(Boolean);
  return (
    <>
      {parts.map((part, index) => {
        const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
        if (link) {
          const [, label, href] = link;
          const className = "font-semibold underline decoration-2 underline-offset-4 hover:bg-sun";
          return href!.startsWith("/") || href!.startsWith("#") ? (
            <Link key={index} href={href!} className={className}>
              {label}
            </Link>
          ) : (
            <a key={index} href={href} className={className} rel="noopener">
              {label}
            </a>
          );
        }
        if (part.startsWith("**") && part.endsWith("**")) {
          return <strong key={index}>{part.slice(2, -2)}</strong>;
        }
        if (part.startsWith("`") && part.endsWith("`")) {
          return (
            <code key={index} className="border border-ink/30 bg-white/70 px-1 font-mono text-[0.9em]">
              {part.slice(1, -1)}
            </code>
          );
        }
        return part;
      })}
    </>
  );
}

function BlockView({ block }: { block: Block }): ReactNode {
  if (typeof block === "string") {
    return (
      <p>
        <Inline text={block} />
      </p>
    );
  }
  if ("list" in block) {
    const items = block.list.map((item) => (
      <li key={item} className="pl-1">
        <Inline text={item} />
      </li>
    ));
    return block.ordered ? (
      <ol className="list-decimal space-y-2 pl-6 marker:font-display marker:font-semibold">{items}</ol>
    ) : (
      <ul className="list-disc space-y-2 pl-6">{items}</ul>
    );
  }
  if ("table" in block) {
    const { caption, head, rows } = block.table;
    return (
      <div className="overflow-x-auto border-2 border-ink">
        <table className="w-full border-collapse text-left text-base">
          {caption ? (
            <caption className="caption-bottom border-t-2 border-ink bg-white/50 px-3 py-2 text-left text-sm">
              {caption}
            </caption>
          ) : null}
          <thead className="bg-ink text-cream">
            <tr>
              {head.map((cell, index) => (
                <th key={index} scope="col" className="px-3 py-2 font-display font-semibold">
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex} className="border-t border-ink/30 odd:bg-white/40 align-top">
                {row.map((cell, cellIndex) =>
                  cellIndex === 0 ? (
                    <th key={cellIndex} scope="row" className="px-3 py-2 font-semibold">
                      <Inline text={cell} />
                    </th>
                  ) : (
                    <td key={cellIndex} className="px-3 py-2">
                      <Inline text={cell} />
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  if ("figure" in block) {
    return <Figure id={block.figure} caption={block.caption} />;
  }
  return (
    <aside className="border-2 border-ink bg-mint/60 p-4">
      {block.label ? (
        <p className="font-display text-sm font-semibold uppercase tracking-[0.14em]">{block.label}</p>
      ) : null}
      <p className="mt-1">
        <Inline text={block.callout} />
      </p>
    </aside>
  );
}

export function Blocks({ blocks }: { blocks: readonly Block[] }) {
  return (
    <>
      {blocks.map((block, index) => (
        <BlockView key={index} block={block} />
      ))}
    </>
  );
}
