import api from "@/app/lib/axios";
import { AppliedCoupon, CouponOffer } from "@/app/types/coupon";
import {
  CreateSessionResponse,
  GenerateResponse,
  PhotoChangeResponse,
  PhotoConfirmResponse,
  PhotoUploadUrlResponse,
  RegenerateResponse,
  SessionSnapshot,
  SessionStatus,
  CheckoutResponse,
  SendToPrintSelection,
  SendToPrintResponse,
} from "@/app/types/session";

export async function createSession(comicId: string): Promise<CreateSessionResponse> {
  const { data } = await api.post<CreateSessionResponse>("/api/public/sessions", { comicId });
  return data;
}

export async function updateSession(
  sessionId: string,
  payload: {
    childName?: string;
    age?: number;
    birthMonth?: string;
    pronounKey?: string;
    notificationEmail?: string;
    coverType?: "HARDCOVER" | "SOFTCOVER";
    shippingName?: string;
    shippingLine1?: string;
    shippingLine2?: string;
    shippingCity?: string;
    shippingState?: string;
    shippingZip?: string;
    shippingCountry?: string;
    shippingPhone?: string;
  }
): Promise<SessionSnapshot> {
  const { data } = await api.patch<SessionSnapshot>(`/api/public/sessions/${sessionId}`, payload);
  return data;
}

// `cookie` is only for a page built on the server: it passes on the visitor's own login cookie, because the
// backend shows the address, phone and email of a session to its signed-in owner only.
export async function getSession(sessionId: string, cookie?: string): Promise<SessionSnapshot> {
  const { data } = await api.get<SessionSnapshot>(`/api/public/sessions/${sessionId}`, {
    headers: cookie ? { Cookie: cookie } : undefined,
  });
  return data;
}

export async function getPhotoUploadUrl(sessionId: string, fileExtension: string): Promise<PhotoUploadUrlResponse> {
  const { data } = await api.post<PhotoUploadUrlResponse>(`/api/public/sessions/${sessionId}/photo/upload-url`, { fileExtension });
  return data;
}

export async function confirmPhoto(sessionId: string, key: string): Promise<SessionSnapshot> {
  const { data } = await api.post<PhotoConfirmResponse>(`/api/public/sessions/${sessionId}/photo/confirm`, { key });
  // The API returns { success: true, data: { session: { ... } } }
  // Axios unwraps to { session: { ... } }
  return data.session;
}

export async function triggerGeneration(sessionId: string): Promise<GenerateResponse> {
  const { data } = await api.post<GenerateResponse>(`/api/public/sessions/${sessionId}/generate`);
  return data;
}

export async function regeneratePage(sessionId: string, pageNumber: number): Promise<RegenerateResponse> {
  const { data } = await api.post<RegenerateResponse>(`/api/public/sessions/${sessionId}/pages/${pageNumber}/regenerate`);
  return data;
}

export async function attachUser(sessionId: string): Promise<void> {
  await api.patch(`/api/public/sessions/${sessionId}/attach-user`);
}

// couponCode: undefined keeps the order as it is (no body, exactly as before),
// a code applies or replaces its coupon, null removes it.
export async function initiateCheckout(
  sessionId: string,
  couponCode?: string | null
): Promise<CheckoutResponse> {
  const { data } = await api.post<CheckoutResponse>(
    `/api/public/sessions/${sessionId}/checkout`,
    couponCode === undefined ? undefined : { couponCode }
  );
  return data;
}

export interface PaymentConfirmation {
  status: SessionStatus;
  confirmed: boolean;
}

// Asks our server whether the payment was received (the server asks the payment provider itself
// and marks the order paid), so the page does not depend on the provider's webhook arriving.
export async function confirmPayment(sessionId: string): Promise<PaymentConfirmation> {
  const { data } = await api.post<PaymentConfirmation>(
    `/api/public/sessions/${sessionId}/confirm-payment`
  );
  return data;
}

// What would I pay with this code? Read-only; needs the logged-in owner of the session.
export async function previewCoupon(sessionId: string, code: string): Promise<AppliedCoupon> {
  const { data } = await api.post<AppliedCoupon>(
    `/api/public/sessions/${sessionId}/coupon-preview`,
    { code }
  );
  return data;
}

// Coupons that fit this order right now. Read-only; needs the logged-in owner of the session.
export async function fetchCouponOffers(sessionId: string): Promise<CouponOffer[]> {
  const { data } = await api.get<{ offers: CouponOffer[] }>(
    `/api/public/sessions/${sessionId}/coupon-offers`
  );
  return data.offers;
}

// Unlike everything else in this file, this one lives under /api/user - it needs
// the logged-in user for the ownership check, so an expired cookie 401s here.
export async function sendToPrint(
  sessionId: string,
  selections: SendToPrintSelection[]
): Promise<SendToPrintResponse> {
  const { data } = await api.post<SendToPrintResponse>(
    `/api/user/sessions/${sessionId}/send-to-print`,
    { selections }
  );
  return data;
}

// Changing the photo of a paid book. Under /api/user like sendToPrint: the owner is checked on the server.
export async function getPhotoChangeUploadUrl(sessionId: string, fileExtension: string): Promise<PhotoUploadUrlResponse> {
  const { data } = await api.post<PhotoUploadUrlResponse>(
    `/api/user/sessions/${sessionId}/photo-change/upload-url`,
    { fileExtension }
  );
  return data;
}

export async function changePhoto(sessionId: string, key: string): Promise<PhotoChangeResponse> {
  const { data } = await api.post<PhotoChangeResponse>(
    `/api/user/sessions/${sessionId}/photo-change`,
    { key }
  );
  return data;
}
