// Response shape of GET /api/admin/stats/funnel: books started per comic and how
// far they got. Each count includes the books that went further.

import type { StatsRange } from "@/app/types/stats";

export interface FunnelCounts {
  started: number;
  photoUploaded: number;
  previewRequested: number;
  previewProduced: number;
  signedIn: number;
  deliveryFilled: number;
  checkoutStarted: number;
  paid: number;
  shipped: number;
  delivered: number;
}

export interface FunnelRow extends FunnelCounts {
  comicId: string;
  title: string;
}

export interface FunnelStats {
  range: StatsRange | "custom";
  from?: string;
  to?: string;
  /** Only comics with a book started in the range. */
  comics: FunnelRow[];
}
