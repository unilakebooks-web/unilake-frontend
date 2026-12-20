import api from "@/app/lib/axios";
import type { UnreadCounts, UnreadSection } from "@/app/types/unread";

export async function fetchUnreadCounts(): Promise<UnreadCounts> {
  const { data } = await api.get<UnreadCounts>("/api/admin/unread");
  return data;
}

export async function markSectionSeen(section: UnreadSection): Promise<void> {
  await api.post(`/api/admin/unread/${section}/seen`);
}
