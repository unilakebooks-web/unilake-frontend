import api from "@/app/lib/axios";
import type { ReaderStops } from "@/app/types/readerStats";
import type { StatsRange } from "@/app/types/stats";
import type { CustomRange } from "@/lib/statsRange";
import { statsRangeQuery } from "@/app/actions/stats";

export async function fetchReaderStops(
  comicId: string,
  range: StatsRange,
  custom?: CustomRange
): Promise<ReaderStops> {
  const { data } = await api.get<ReaderStops>(
    `/api/admin/stats/funnel/readers?comicId=${comicId}&${statsRangeQuery(range, custom)}`
  );
  return data;
}
