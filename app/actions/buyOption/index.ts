import api from "@/app/lib/axios";
import type {
  BuyOptionCard,
  BuyOptionKey,
  BuyOptionUploadUrlResponse,
  UpdateBuyOptionPayload,
} from "@/app/types/buyOption";

export async function fetchPublicBuyOptions(): Promise<BuyOptionCard[]> {
  const { data } = await api.get<BuyOptionCard[]>("/api/public/buy-options");
  return data;
}

export async function fetchAdminBuyOptions(): Promise<BuyOptionCard[]> {
  const { data } = await api.get<BuyOptionCard[]>("/api/admin/buy-options");
  return data;
}

export async function requestBuyOptionUploadUrl(
  fileName: string,
  contentType: string
): Promise<BuyOptionUploadUrlResponse> {
  const { data } = await api.post<BuyOptionUploadUrlResponse>("/api/admin/buy-options/upload-url", {
    fileName,
    contentType,
  });
  return data;
}

export async function saveBuyOption(
  key: BuyOptionKey,
  payload: UpdateBuyOptionPayload
): Promise<BuyOptionCard> {
  const { data } = await api.put<BuyOptionCard>(`/api/admin/buy-options/${key}`, payload);
  return data;
}
