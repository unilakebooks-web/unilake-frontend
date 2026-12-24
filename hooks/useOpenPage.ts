import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

/**
 * For a row or menu item that opens a page built on the server. The first click waits on the server, so
 * `pendingHref` names the page being opened from the click until it arrives, and the row can show it is working.
 */
export function useOpenPage() {
  const router = useRouter();
  const [isOpening, startOpening] = useTransition();
  const [target, setTarget] = useState<string | null>(null);

  const open = (href: string) => {
    setTarget(href);
    startOpening(() => router.push(href));
  };

  return { open, pendingHref: isOpening ? target : null };
}
