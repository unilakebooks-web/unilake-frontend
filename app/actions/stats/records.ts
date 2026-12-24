import api from "@/app/lib/axios";
import type {
  ComicPageFunnel,
  PreviewFigure,
  RevenueRecordKind,
  RevenueRecords,
} from "@/app/types/revenueRecords";
import type { StatsRange } from "@/app/types/stats";
import type { CustomRange } from "@/lib/statsRange";
import { statsRangeQuery } from "@/app/actions/stats";

export const RECORDS_PAGE_SIZE = 20;

export async function fetchRevenueRecords(
  kind: RevenueRecordKind,
  range: StatsRange,
  custom: CustomRange | undefined,
  bucket: PreviewFigure | null,
  page: number
): Promise<RevenueRecords> {
  const { data } = await api.get<RevenueRecords>(
    `/api/admin/stats/records?kind=${kind}&${statsRangeQuery(range, custom)}&page=${page}&pageSize=${RECORDS_PAGE_SIZE}${bucket ? `&bucket=${bucket}` : ""}`
  );
  return data;
}

export async function fetchComicPageFunnel(
  comicId: string,
  range: StatsRange,
  custom?: CustomRange
): Promise<ComicPageFunnel> {
  const { data } = await api.get<ComicPageFunnel>(
    `/api/admin/stats/funnel/pages?comicId=${comicId}&${statsRangeQuery(range, custom)}`
  );
  return data;
}
