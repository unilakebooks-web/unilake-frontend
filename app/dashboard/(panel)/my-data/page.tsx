"use client";

import { DeleteDataCard } from "@/components/dashboard/myData/DeleteDataCard";
import { DownloadDataCard } from "@/components/dashboard/myData/DownloadDataCard";

export default function MyDataPage() {
  return (
    <div className="space-y-6 max-w-4xl mx-auto py-2 font-poppins">
      <div className="space-y-1 p-6 bg-white/50 backdrop-blur-sm rounded-[24px] border border-[#914A8C]/20 shadow-sm">
        <h1 className="text-2xl font-black text-[#914A8C] uppercase tracking-wide">My Data</h1>
        <p className="text-[#914A8C] font-medium text-sm">
          Download a copy of your data or ask us to delete it
        </p>
      </div>
      <DownloadDataCard />
      <DeleteDataCard />
    </div>
  );
}
