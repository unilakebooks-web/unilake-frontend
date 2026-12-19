import { Download } from "lucide-react";
import { toast } from "sonner";
import { useDownloadMyData } from "@/hooks/useMyData";
import { Button } from "@/components/ui/button";
import type { MyDataExport } from "@/app/types/dataRequest";
import { MyDataError } from "./MyDataError";

const SUPPORT_EMAIL = "support@unilakekids.com";

function saveAsFile(bundle: MyDataExport) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "unilake-kids-my-data.json";
  link.click();
  URL.revokeObjectURL(url);
}

export function DownloadDataCard() {
  const download = useDownloadMyData();

  const handleDownload = () => {
    download.mutate(undefined, {
      onSuccess: (bundle) => {
        saveAsFile(bundle);
        toast.success("Your data has been downloaded");
      },
    });
  };

  const notCovered = download.data?.notCovered ?? [];

  return (
    <section className="space-y-4 p-5 sm:p-6 bg-white/70 backdrop-blur-sm rounded-2xl border border-[#914A8C]/20 shadow-sm">
      <div className="space-y-1">
        <h2 className="text-lg font-bold text-[#914A8C]">Download my data</h2>
        <p className="text-sm text-gray-700">
          Get a copy of your account, addresses, books and orders as a file (JSON format). The photo
          links in the file work for 15 minutes only. You can download once a day.
        </p>
      </div>

      <Button
        type="button"
        onClick={handleDownload}
        disabled={download.isPending}
        className="w-full sm:w-auto h-11 px-5 rounded-xl font-bold bg-[#914A8C] hover:bg-[#7a3e75] text-white cursor-pointer"
      >
        <Download size={18} />
        {download.isPending ? "Preparing your file…" : "Download my data"}
      </Button>

      {download.error && (
        <MyDataError error={download.error} fallback="Could not download your data." />
      )}

      {download.data && (notCovered.length > 0 || !download.data.contactMessagesIncluded) && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-sm text-amber-800 space-y-2">
          <p className="font-semibold">
            Your email address is not verified, so some things are not in the file. Write to{" "}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="underline break-all">
              {SUPPORT_EMAIL}
            </a>{" "}
            from that address to get them.
          </p>
          <ul className="list-disc pl-5">
            {(notCovered.length > 0 ? notCovered : ["Contact form messages"]).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
