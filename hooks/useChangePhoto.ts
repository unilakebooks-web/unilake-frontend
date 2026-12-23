import { useMutation, useQueryClient } from "@tanstack/react-query";
import { changePhoto, getPhotoChangeUploadUrl } from "@/app/actions/session";
import { uploadToR2 } from "@/app/lib/r2-upload";

/**
 * Replace the photo of a paid book: ask for an upload address, upload the already framed photo, then tell the
 * server to make the book again from it. The count and the new pages come back with the next read of the book.
 */
export function useChangePhoto(sessionId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (photo: Blob) => {
      const file = new File([photo], "normalized.jpg", { type: "image/jpeg" });
      const { uploadUrl, key } = await getPhotoChangeUploadUrl(sessionId, "jpg");
      await uploadToR2({ uploadUrl, file, contentType: "image/jpeg" });
      return changePhoto(sessionId, key);
    },
    // Also on an error: the book may have moved on (sent to print, changes used up), and the page should say so.
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["session", sessionId] });
    },
  });
}
