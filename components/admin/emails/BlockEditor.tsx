"use client";

import { ArrowDown, ArrowUp, Heading as HeadingIcon, Image as ImageIcon, MousePointerClick, Plus, Trash2, Type } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "./EmailField";
import {
  BROADCAST_ALT_MAX,
  BROADCAST_BUTTON_TEXT_MAX,
  BROADCAST_HEADING_MAX,
  BROADCAST_MAX_BLOCKS,
  BROADCAST_PARAGRAPH_MAX,
  BROADCAST_TOTAL_TEXT_MAX,
} from "./emailConfig";
import { newBlock, textLength, type EditBlock } from "./campaignModel";

const TYPE_LABEL: Record<EditBlock["type"], string> = {
  heading: "Heading",
  paragraph: "Paragraph",
  button: "Button",
  image: "Image",
};

function Counter({ value, max }: { value: string; max: number }) {
  const over = value.length > max;
  return (
    <span className={`text-xs ${over ? "text-red-600 font-semibold" : "text-neutral-500"}`}>
      {value.length} / {max}
    </span>
  );
}

/** A picture that only shows when its address loads, so a wrong link is seen straight away. */
export function Thumb({ url, className }: { url: string; className: string }) {
  const trimmed = url.trim();
  if (!/^https:\/\//i.test(trimmed)) return null;
  return (
    // key: a new address starts a fresh element, so an earlier failed load does not hide it.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={trimmed}
      src={trimmed}
      alt=""
      className={className}
      onError={(e) => (e.currentTarget.style.display = "none")}
    />
  );
}

/**
 * The ordered content blocks. Order is changed with the up and down buttons (they work on a phone and with a
 * keyboard); a block is removed with its bin button.
 */
export function BlockEditor({
  blocks,
  onChange,
}: {
  blocks: EditBlock[];
  onChange: (blocks: EditBlock[]) => void;
}) {
  const patch = (key: string, changes: Partial<EditBlock>) =>
    onChange(blocks.map((b) => (b.key === key ? { ...b, ...changes } : b)));
  const move = (i: number, by: -1 | 1) => {
    const next = [...blocks];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  };
  const total = textLength(blocks);
  const full = blocks.length >= BROADCAST_MAX_BLOCKS;

  return (
    <div className="space-y-3">
      {blocks.length === 0 ? (
        <p className="text-sm text-neutral-500 border border-dashed border-[#914A8C]/30 rounded-2xl p-4">
          No content yet. Add a heading, a paragraph, a button or a picture below.
        </p>
      ) : null}

      <ol className="space-y-3">
        {blocks.map((b, i) => (
          <li
            key={b.key}
            className="rounded-2xl border border-[#914A8C]/15 bg-white p-3 sm:p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-neutral-900">
                {i + 1}. {TYPE_LABEL[b.type]}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                  aria-label={`Move block ${i + 1} up`}
                  className="rounded-xl size-10"
                >
                  <ArrowUp className="w-4 h-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={i === blocks.length - 1}
                  onClick={() => move(i, 1)}
                  aria-label={`Move block ${i + 1} down`}
                  className="rounded-xl size-10"
                >
                  <ArrowDown className="w-4 h-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => onChange(blocks.filter((x) => x.key !== b.key))}
                  aria-label={`Delete block ${i + 1}`}
                  className="rounded-xl size-10 text-red-700"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {b.type === "heading" ? (
              <Field label="Heading text" hint="One line.">
                <Input
                  value={b.text}
                  onChange={(e) => patch(b.key, { text: e.target.value })}
                  className={inputClass}
                  maxLength={BROADCAST_HEADING_MAX}
                />
              </Field>
            ) : b.type === "paragraph" ? (
              <Field label="Text" hint="A blank line starts a new paragraph.">
                <Textarea
                  value={b.text}
                  onChange={(e) => patch(b.key, { text: e.target.value })}
                  rows={5}
                  className="rounded-xl bg-white"
                  maxLength={BROADCAST_PARAGRAPH_MAX}
                />
              </Field>
            ) : b.type === "button" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Button text">
                  <Input
                    value={b.text}
                    onChange={(e) => patch(b.key, { text: e.target.value })}
                    className={inputClass}
                    maxLength={BROADCAST_BUTTON_TEXT_MAX}
                  />
                </Field>
                <Field label="Button link" hint="A plain https:// link.">
                  <Input
                    value={b.url}
                    onChange={(e) => patch(b.key, { url: e.target.value })}
                    className={inputClass}
                    placeholder="https://…"
                  />
                </Field>
              </div>
            ) : (
              <div className="space-y-3">
                <Field label="Picture address" hint="A plain https:// address of a picture.">
                  <Input
                    value={b.url}
                    onChange={(e) => patch(b.key, { url: e.target.value })}
                    className={inputClass}
                    placeholder="https://…"
                  />
                </Field>
                <Thumb
                  url={b.url}
                  className="max-h-40 max-w-full rounded-xl border border-neutral-200 bg-neutral-50 object-contain"
                />
                <Field
                  label="Description (alt text)"
                  hint="Required. Read aloud for people who cannot see the picture, and shown if it does not load."
                >
                  <Input
                    value={b.alt}
                    onChange={(e) => patch(b.key, { alt: e.target.value })}
                    className={inputClass}
                    maxLength={BROADCAST_ALT_MAX}
                  />
                </Field>
                <Field label="Link when clicked (optional)" hint="A plain https:// link.">
                  <Input
                    value={b.linkUrl}
                    onChange={(e) => patch(b.key, { linkUrl: e.target.value })}
                    className={inputClass}
                    placeholder="https://…"
                  />
                </Field>
              </div>
            )}

            {b.type === "heading" ? <Counter value={b.text} max={BROADCAST_HEADING_MAX} /> : null}
            {b.type === "paragraph" ? <Counter value={b.text} max={BROADCAST_PARAGRAPH_MAX} /> : null}
            {b.type === "button" ? <Counter value={b.text} max={BROADCAST_BUTTON_TEXT_MAX} /> : null}
            {b.type === "image" ? <Counter value={b.alt} max={BROADCAST_ALT_MAX} /> : null}
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ["heading", HeadingIcon],
            ["paragraph", Type],
            ["button", MousePointerClick],
            ["image", ImageIcon],
          ] as const
        ).map(([type, Icon]) => (
          <Button
            key={type}
            type="button"
            variant="outline"
            disabled={full}
            onClick={() => onChange([...blocks, newBlock(type)])}
            className="rounded-xl h-9"
          >
            <Plus className="w-4 h-4 mr-1" />
            <Icon className="w-4 h-4 mr-1" aria-hidden="true" />
            {TYPE_LABEL[type]}
          </Button>
        ))}
      </div>
      <p className={`text-xs ${total > BROADCAST_TOTAL_TEXT_MAX ? "text-red-600 font-semibold" : "text-neutral-500"}`}>
        {blocks.length} / {BROADCAST_MAX_BLOCKS} blocks. All the text together: {total} / {BROADCAST_TOTAL_TEXT_MAX}{" "}
        characters.
      </p>
    </div>
  );
}
