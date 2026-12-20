'use client';

import { Fragment, type ReactNode } from 'react';

const inlinePattern = /(\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)|\*\*([\s\S]+?)\*\*|__([\s\S]+?)__|~~([\s\S]+?)~~|`([^`]+)`|\*([^*\n]+?)\*|_([^_\n]+?)_)/g;

function safeMarkdownHref(value: string): string | null {
  const href = value.trim();
  return /^(https?:\/\/|mailto:)/i.test(href) || /^\/(?!\/)/.test(href) || href.startsWith('#')
    ? href
    : null;
}

function renderInline(value: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = new RegExp(inlinePattern.source, 'g');
  let cursor = 0;
  let index = 0;

  for (const match of value.matchAll(pattern)) {
    const token = match[0];
    const start = match.index ?? cursor;
    if (start > cursor) nodes.push(value.slice(cursor, start));

    let rendered: ReactNode;
    if (match[2] !== undefined && match[3] !== undefined) {
      const href = safeMarkdownHref(match[3]);
      rendered = href
        ? <a className="font-medium text-primary underline underline-offset-2" href={href}>{renderInline(match[2])}</a>
        : renderInline(match[2]);
    } else if (match[4] !== undefined || match[5] !== undefined) {
      rendered = <strong className="font-semibold">{renderInline(match[4] ?? match[5] ?? '')}</strong>;
    } else if (match[6] !== undefined) {
      rendered = <del>{renderInline(match[6])}</del>;
    } else if (match[7] !== undefined) {
      rendered = <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.9em]">{match[7]}</code>;
    } else {
      rendered = <em>{renderInline(match[8] ?? match[9] ?? '')}</em>;
    }

    nodes.push(<Fragment key={`inline-${index++}`}>{rendered}</Fragment>);
    cursor = start + token.length;
  }

  if (cursor < value.length) nodes.push(value.slice(cursor));
  return nodes;
}

function isHeading(line: string) {
  return /^\s{0,3}#{1,6}\s+/.test(line);
}

function isUnorderedItem(line: string) {
  return /^\s*[-+*]\s+/.test(line);
}

function isOrderedItem(line: string) {
  return /^\s*\d+[.)]\s+/.test(line);
}

function isBlockStart(lines: string[], index: number) {
  const line = lines[index];
  return (
    isHeading(line) ||
    isUnorderedItem(line) ||
    isOrderedItem(line) ||
    /^\s*```/.test(line) ||
    /^\s*>/.test(line) ||
    /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)
  );
}

function renderMarkdownBlocks(markdown: string): ReactNode[] {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let index = 0;
  let blockIndex = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      index += 1;
      continue;
    }

    if (/^\s*```/.test(line)) {
      index += 1;
      const codeLines: string[] = [];
      while (index < lines.length && !/^\s*```\s*$/.test(lines[index])) {
        codeLines.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push(
        <pre className="my-2 overflow-x-auto rounded-md bg-muted p-3 text-xs leading-5" key={`block-${blockIndex++}`}>
          <code className="font-mono">{codeLines.join('\n')}</code>
        </pre>,
      );
      continue;
    }

    const heading = line.match(/^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/);
    if (heading) {
      blocks.push(
        <h3 className="my-2 font-semibold leading-6" key={`block-${blockIndex++}`}>
          {renderInline(heading[1])}
        </h3>,
      );
      index += 1;
      continue;
    }

    if (/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      blocks.push(<hr className="my-3 border-border" key={`block-${blockIndex++}`} />);
      index += 1;
      continue;
    }

    if (/^\s*>/.test(line)) {
      const quoteLines: string[] = [];
      while (index < lines.length && /^\s*>/.test(lines[index])) {
        quoteLines.push(lines[index].replace(/^\s*>\s?/, ''));
        index += 1;
      }
      blocks.push(
        <blockquote className="my-2 border-l-2 border-primary/40 pl-3 text-muted-foreground" key={`block-${blockIndex++}`}>
          {renderMarkdownBlocks(quoteLines.join('\n'))}
        </blockquote>,
      );
      continue;
    }

    if (isUnorderedItem(line) || isOrderedItem(line)) {
      const ordered = isOrderedItem(line);
      const items: string[] = [];
      while (index < lines.length) {
        const item = ordered
          ? lines[index].match(/^\s*\d+[.)]\s+(.+)$/)
          : lines[index].match(/^\s*[-+*]\s+(.+)$/);
        if (!item) break;
        items.push(item[1]);
        index += 1;
      }
      const List = ordered ? 'ol' : 'ul';
      blocks.push(
        <List className={`my-2 space-y-1 pl-5 ${ordered ? 'list-decimal' : 'list-disc'}`} key={`block-${blockIndex++}`}>
          {items.map((item, itemIndex) => (
            <li className="pl-0.5" key={`item-${itemIndex}`}>{renderInline(item)}</li>
          ))}
        </List>,
      );
      continue;
    }

    const paragraph: string[] = [];
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines, index)) {
      paragraph.push(lines[index].trimEnd());
      index += 1;
    }
    blocks.push(
      <p className="my-2 whitespace-pre-wrap first:mt-0 last:mb-0" key={`block-${blockIndex++}`}>
        {paragraph.map((part, partIndex) => (
          <Fragment key={`line-${partIndex}`}>
            {partIndex > 0 && <br />}
            {renderInline(part)}
          </Fragment>
        ))}
      </p>,
    );
  }

  return blocks;
}

export function AiChatMessageBody({ content }: { content: string }) {
  return <div className="break-words">{renderMarkdownBlocks(content)}</div>;
}
