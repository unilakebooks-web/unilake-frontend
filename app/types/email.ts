// Reminder emails and the admin broadcast (feature 5). Shapes of the backend responses
// (Unilake-backend src/services/reminderSettings.service.ts, reminder.service.ts, broadcast.service.ts).

export type ReminderKind =
  "PREVIEW_UNFINISHED" | "BOOK_NOT_SENT" | "REVIEW_REQUEST";

export interface ReminderSettings {
  previewEnabled: boolean;
  previewOffsetsHours: number[];
  previewEffectiveFrom: string | null;
  bookEnabled: boolean;
  bookOffsetsHours: number[];
  bookEffectiveFrom: string | null;
  reviewEnabled: boolean;
  reviewOffsetsHours: number[];
  reviewEffectiveFrom: string | null;
  googleReviewUrl: string | null;
  reminderCouponCode: string | null;
  previewDeletionDays: number | null;
  dailyBudget: number;
  reminderReserve: number;
  perRunLimit: number;
  windowStartHour: number;
  windowEndHour: number;
}

/** Every field optional: omitted = unchanged, null clears the nullable ones. */
export type UpdateReminderSettingsPayload = Partial<
  Omit<
    ReminderSettings,
    "previewEffectiveFrom" | "bookEffectiveFrom" | "reviewEffectiveFrom"
  >
>;

export interface ReminderStatus {
  budget: {
    daily: number;
    reserve: number;
    remindersToday: number;
    broadcastToday: number;
  };
  dueNow: Record<ReminderKind, number>;
  today: { kind: ReminderKind; status: string; count: number }[];
  /** The report card: the last `days` days. */
  recent: {
    days: number;
    sentPreviewReminders: number;
    /** An unfinished-preview reminder was sent, then the customer started an order that is now paid. */
    boughtAfterReminder: number;
    refused: number;
    /** All addresses that have unsubscribed, ever. */
    optedOutTotal: number;
  };
}

/** Why a sending campaign is waiting: a code, a plain sentence to show, and the numbers behind it. */
export interface WaitingReason {
  code: "OUTSIDE_WINDOW" | "RECENT_PROMOTION" | "DAILY_ALLOWANCE";
  message: string;
  pending: number;
  heldRecently: number;
  waitingForAllowance: number;
}

export type BroadcastStatus =
  | "DRAFT"
  | "SCHEDULED"
  | "SENDING"
  | "SENT"
  | "CANCELLED";
export type BroadcastAudience = "OPTED_IN_ONLY" | "OPTED_IN_AND_CUSTOMERS";

/** Audience filters computed from existing data; see the segments answer for the exact counts. */
export type BroadcastSegment =
  | "CONFIRMED_SUBSCRIBERS"
  | "CUSTOMERS"
  | "PREVIEW_NOT_PAID"
  | "BOUGHT_COMIC"
  | "BIRTH_MONTH";

export type BroadcastBlock =
  | { type: "heading"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "button"; text: string; url: string }
  | { type: "image"; url: string; alt: string; linkUrl?: string };

export interface Broadcast {
  id: string;
  subject: string;
  heading: string;
  message: string;
  buttonText: string | null;
  buttonUrl: string | null;
  audience: BroadcastAudience;
  status: BroadcastStatus;
  recipientCount: number;
  sentCount: number;
  failedCount: number;
  createdByEmail: string;
  /** The campaign name used in link tags, set by the server. */
  slug: string | null;
  /** Null on an old style broadcast (heading, message, button). */
  blocks: BroadcastBlock[] | null;
  headerImageUrl: string | null;
  preheader: string | null;
  segment: BroadcastSegment | null;
  segmentComicId: string | null;
  scheduledAt: string | null;
  /** A plain sentence, set when a scheduled campaign was cancelled automatically. */
  cancelReason: string | null;
  sendStartedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
}

export interface BroadcastDetail extends Broadcast {
  progress: {
    pending: number;
    claimed: number;
    sent: number;
    failed: number;
    /** Why a sending campaign is waiting; absent when it is not. */
    waitingReason?: WaitingReason | string | null;
  };
  /** The same may also come on the broadcast itself. */
  waitingReason?: WaitingReason | string | null;
}

/** Create sends what it has; an update may send any of these (null clears the nullable ones). */
export interface BroadcastPayload {
  subject: string;
  blocks: BroadcastBlock[];
  headerImageUrl?: string | null;
  preheader?: string | null;
  segment?: BroadcastSegment | null;
  segmentComicId?: string | null;
  audience?: BroadcastAudience;
}

/** What a campaign may send in a day and the email plan's limits. */
export interface BroadcastCapacity {
  dailyBudget: number;
  reminderReserve: number;
  dailyCapacity: number;
  planName: string;
  planDailyLimit: number;
  planMonthlyLimit: number;
  keepDays: number;
}

export interface BroadcastSegments {
  segments: Record<BroadcastSegment, number | null>;
  optedInOnly: number;
  optedInAndCustomers: number;
  capacity: BroadcastCapacity;
}

export type CapacityWarning =
  | "MORE_THAN_ONE_DAY"
  | "OVER_KEEP_LIMIT"
  | "OVER_PLAN_LIMIT"
  | "NO_ROOM";

/** The exact count for one saved draft, right now, with the capacity warning. */
export interface BroadcastDraftAudience {
  count: number;
  capacity: BroadcastCapacity;
  daysToFinish: number;
  warning: CapacityWarning | null;
}

export interface BroadcastStats {
  recipientCount: number;
  queued: number;
  sent: number;
  delivered: number;
  bounced: number;
  complained: number;
  failed: number;
  unsubscribedAfter: number;
  clicks: number;
  uniqueClickers: number;
  links: { url: string; clicks: number }[];
  opensTracked: false;
  waitingReason?: WaitingReason | string | null;
}

export interface BroadcastSender {
  fromAddress: string;
  fromName: string;
  verifiedDomains: string[];
  isDefault: boolean;
}

export interface AudienceCounts {
  optedInOnly: number;
  optedInAndCustomers: number;
  /** What a broadcast may send in a day at the current limits (budget minus the reminders' reserve). */
  dailyCapacity: number;
}

/** The checkout box: whether it is ticked, and whether this account's address can be trusted to tick it. */
export interface MarketingConsent {
  optedIn: boolean;
  canTick: boolean;
}

export interface BroadcastPreview {
  subject: string;
  /** A full document: shown in a frame at 640 px (desktop) or 375 px (phone). */
  html: string;
  /** The plain text part. */
  text: string;
  fromName: string;
  fromAddress: string;
}

export type BroadcastTestResult =
  { sent: true } | { sent: false; reason: string };

/** What an unsubscribe link does: stop all promotions and review requests, or one order's reminders. */
export type UnsubscribeScope = "GLOBAL" | "ORDER_REMINDER";

/** What the public unsubscribe page learns about a link. The address is never included. */
export interface UnsubscribeInfo {
  found: boolean;
  scope: UnsubscribeScope | null;
}

/** The child's age range a subscriber may share, so offers can fit. Optional. */
export type NewsletterAgeBand = "0-2" | "3-5" | "6-8" | "9-12" | "13+";

export interface SubscribeNewsletterPayload {
  email: string;
  firstName?: string;
  ageBand?: NewsletterAgeBand;
  /** Where the form sits ("footer", "home" or "blog"); stored with the consent. */
  sourcePage: string;
  /** The hidden spam-trap field, always sent empty (a bot that fills it gets a normal answer and nothing is saved). */
  confirm_ref: "";
  /** Milliseconds the form had been open; the server drops posts sent faster than a person can type. */
  formAgeMs: number;
}

/** What the public confirmation page learns about a link. The address is never included. */
export interface NewsletterConfirmInfo {
  state: "READY" | "ALREADY_CONFIRMED" | "EXPIRED" | "NOT_FOUND";
}
