import type {
  Broadcast,
  BroadcastAudience,
  BroadcastBlock,
  BroadcastPayload,
  BroadcastSegment,
  BroadcastStatus,
} from "@/app/types/email";
import { getErrorMessage } from "@/lib/utils";
import {
  BROADCAST_ALT_MAX,
  BROADCAST_BUTTON_TEXT_MAX,
  BROADCAST_HEADING_MAX,
  BROADCAST_MAX_BLOCKS,
  BROADCAST_PARAGRAPH_MAX,
  BROADCAST_PREHEADER_MAX,
  BROADCAST_SUBJECT_MAX,
  BROADCAST_TOTAL_TEXT_MAX,
} from "./emailConfig";

export const STATUS_STYLE: Record<BroadcastStatus, string> = {
  DRAFT: "bg-neutral-100 text-neutral-700",
  SCHEDULED: "bg-blue-100 text-blue-800",
  SENDING: "bg-amber-100 text-amber-800",
  SENT: "bg-green-100 text-green-800",
  CANCELLED: "bg-red-100 text-red-700",
};
export const STATUS_TEXT: Record<BroadcastStatus, string> = {
  DRAFT: "Draft",
  SCHEDULED: "Scheduled",
  SENDING: "Sending",
  SENT: "Sent",
  CANCELLED: "Cancelled",
};

/** A block as edited: every field a text box can hold, plus a key that stays with the block when it moves. */
export interface EditBlock {
  key: string;
  type: BroadcastBlock["type"];
  text: string;
  url: string;
  alt: string;
  linkUrl: string;
}

let nextKey = 0;
export const newBlock = (type: EditBlock["type"]): EditBlock => ({
  key: `b${nextKey++}`,
  type,
  text: "",
  url: "",
  alt: "",
  linkUrl: "",
});

export const toEditBlocks = (blocks: BroadcastBlock[]): EditBlock[] =>
  blocks.map((b) => ({
    ...newBlock(b.type),
    text: "text" in b ? b.text : "",
    url: "url" in b ? b.url : "",
    alt: b.type === "image" ? b.alt : "",
    linkUrl: b.type === "image" ? (b.linkUrl ?? "") : "",
  }));

function toBlock(b: EditBlock): BroadcastBlock {
  const text = b.text.trim();
  switch (b.type) {
    case "heading":
    case "paragraph":
      return { type: b.type, text };
    case "button":
      return { type: "button", text, url: b.url.trim() };
    case "image":
      return {
        type: "image",
        url: b.url.trim(),
        alt: b.alt.trim(),
        ...(b.linkUrl.trim() && { linkUrl: b.linkUrl.trim() }),
      };
  }
}

/** The choices in the audience picker: the two older ones (no segment) and the five segments. */
export type AudienceKey = BroadcastAudience | BroadcastSegment;

export interface CampaignForm {
  subject: string;
  preheader: string;
  headerImageUrl: string;
  blocks: EditBlock[];
  audience: AudienceKey;
  comicId: string;
}

export const EMPTY_FORM: CampaignForm = {
  subject: "",
  preheader: "",
  headerImageUrl: "",
  blocks: [],
  audience: "OPTED_IN_ONLY",
  comicId: "",
};

const LEGACY: AudienceKey[] = ["OPTED_IN_ONLY", "OPTED_IN_AND_CUSTOMERS"];
export const isLegacyAudience = (a: AudienceKey): a is BroadcastAudience =>
  LEGACY.includes(a);

/**
 * Cuts a long text into paragraphs of at most `max` characters, at blank lines first, then at a line break,
 * then at a space, and only as a last resort in the middle of a word.
 */
export function splitParagraphs(text: string, max: number): string[] {
  const out: string[] = [];
  let current = "";
  const flush = () => {
    if (current.trim() !== "") out.push(current);
    current = "";
  };
  for (const part of text.trim().split(/\n\s*\n/)) {
    let rest = part.trim();
    if (rest === "") continue;
    if (current !== "" && current.length + 2 + rest.length > max) flush();
    if (current === "" && rest.length <= max) {
      current = rest;
      continue;
    }
    if (current !== "") {
      current += "\n\n" + rest;
      continue;
    }
    // One paragraph that is itself too long.
    while (rest.length > max) {
      const window = rest.slice(0, max);
      const cut = Math.max(window.lastIndexOf("\n"), window.lastIndexOf(" "));
      const at = cut > 0 ? cut : max;
      out.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    current = rest;
  }
  flush();
  return out;
}

export function fromBroadcast(b: Broadcast): CampaignForm {
  // An old style broadcast (heading, message, button) is edited as the same three blocks.
  const blocks: BroadcastBlock[] =
    b.blocks ??
    [
      { type: "heading", text: b.heading } as BroadcastBlock,
      ...splitParagraphs(b.message, BROADCAST_PARAGRAPH_MAX).map(
        (text) => ({ type: "paragraph", text }) as BroadcastBlock,
      ),
      ...(b.buttonText && b.buttonUrl
        ? [{ type: "button", text: b.buttonText, url: b.buttonUrl } as BroadcastBlock]
        : []),
    ];
  return {
    subject: b.subject,
    preheader: b.preheader ?? "",
    headerImageUrl: b.headerImageUrl ?? "",
    blocks: toEditBlocks(blocks),
    audience: b.segment ?? b.audience,
    comicId: b.segmentComicId ?? "",
  };
}

/** `forUpdate` sends null for what is cleared; a create leaves those out. */
export function toPayload(f: CampaignForm, forUpdate: boolean): BroadcastPayload {
  const header = f.headerImageUrl.trim();
  const pre = f.preheader.trim();
  const legacy = isLegacyAudience(f.audience);
  return {
    subject: f.subject.trim(),
    blocks: f.blocks.map(toBlock),
    ...(header ? { headerImageUrl: header } : forUpdate && { headerImageUrl: null }),
    ...(pre ? { preheader: pre } : forUpdate && { preheader: null }),
    ...(legacy
      ? {
          audience: f.audience as BroadcastAudience,
          ...(forUpdate && { segment: null, segmentComicId: null }),
        }
      : {
          segment: f.audience as BroadcastSegment,
          ...(f.audience === "BOUGHT_COMIC"
            ? { segmentComicId: f.comicId }
            : forUpdate && { segmentComicId: null }),
        }),
  };
}

const isHttps = (value: string): boolean => {
  try {
    const u = new URL(value.trim());
    return u.protocol === "https:" && !u.username && !u.password;
  } catch {
    return false;
  }
};

export const textLength = (blocks: EditBlock[]): number =>
  blocks.reduce((n, b) => n + b.text.trim().length + (b.type === "image" ? b.alt.trim().length : 0), 0);

/** Mirrors the server rules in the API notes; the server checks again and its message is shown too. */
export function problemsOf(f: CampaignForm): string[] {
  const p: string[] = [];
  if (f.subject.trim() === "") p.push("Add a subject.");
  if (/[\r\n]/.test(f.subject)) p.push("The subject must be one line.");
  if (f.subject.length > BROADCAST_SUBJECT_MAX)
    p.push(`The subject is too long (${BROADCAST_SUBJECT_MAX} characters at most).`);
  if (f.preheader.length > BROADCAST_PREHEADER_MAX)
    p.push(`The preview line is too long (${BROADCAST_PREHEADER_MAX} characters at most).`);
  if (f.headerImageUrl.trim() !== "" && !isHttps(f.headerImageUrl))
    p.push("The header image address must be a plain https:// link.");
  if (f.blocks.length === 0) p.push("Add at least one block.");
  if (f.blocks.length > BROADCAST_MAX_BLOCKS)
    p.push(`Use ${BROADCAST_MAX_BLOCKS} blocks at most.`);
  f.blocks.forEach((b, i) => {
    const n = `Block ${i + 1}`;
    const t = b.text.trim();
    if (b.type === "heading") {
      if (t === "") p.push(`${n} (heading) is empty.`);
      if (/[\r\n]/.test(b.text)) p.push(`${n} (heading) must be one line.`);
      if (b.text.length > BROADCAST_HEADING_MAX)
        p.push(`${n} (heading) is too long (${BROADCAST_HEADING_MAX} characters at most).`);
    } else if (b.type === "paragraph") {
      if (t === "") p.push(`${n} (paragraph) is empty.`);
      if (b.text.length > BROADCAST_PARAGRAPH_MAX)
        p.push(`${n} (paragraph) is too long (${BROADCAST_PARAGRAPH_MAX} characters at most).`);
    } else if (b.type === "button") {
      if (t === "") p.push(`${n} (button) needs text.`);
      if (b.text.length > BROADCAST_BUTTON_TEXT_MAX)
        p.push(`${n} (button) text is too long (${BROADCAST_BUTTON_TEXT_MAX} characters at most).`);
      if (!isHttps(b.url)) p.push(`${n} (button) needs a plain https:// link.`);
    } else {
      if (!isHttps(b.url)) p.push(`${n} (image) needs a plain https:// address.`);
      if (b.alt.trim() === "")
        p.push(`${n} (image) needs a description (alt text) for people who cannot see it.`);
      if (b.alt.length > BROADCAST_ALT_MAX)
        p.push(`${n} (image) description is too long (${BROADCAST_ALT_MAX} characters at most).`);
      if (b.linkUrl.trim() !== "" && !isHttps(b.linkUrl))
        p.push(`${n} (image) link must be a plain https:// link.`);
    }
  });
  if (textLength(f.blocks) > BROADCAST_TOTAL_TEXT_MAX)
    p.push(`All the text together is too long (${BROADCAST_TOTAL_TEXT_MAX} characters at most).`);
  if (f.audience === "BOUGHT_COMIC" && f.comicId === "")
    p.push("Choose the book for “bought this book”.");
  return p;
}

/** The server's message as it is, without a leading "Validation failed" (and the dash or colon after it). */
export function emailErrorMessage(error: unknown, fallback: string): string {
  const message = getErrorMessage(error, fallback);
  const cleaned = message.replace(/^\s*Validation failed\s*[-:\u2013\u2014]?\s*/i, "").trim();
  return cleaned === "" ? fallback : cleaned;
}

/**
 * A sentence from a field that should be text. Takes a string, or an object that carries a `message`, and
 * answers null for anything else, so an unexpected shape can never be handed to the page as an object.
 */
export function plainSentence(value: unknown): string | null {
  if (typeof value === "string") return value.trim() === "" ? null : value;
  if (value && typeof value === "object" && "message" in value) {
    const message = (value as { message?: unknown }).message;
    if (typeof message === "string" && message.trim() !== "") return message;
  }
  return null;
}
