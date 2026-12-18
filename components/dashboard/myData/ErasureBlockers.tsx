import Link from "next/link";
import type { ErasureBlocker } from "@/app/types/dataRequest";

interface ErasureBlockersProps {
  title: string;
  blockers: ErasureBlocker[];
}

export function ErasureBlockers({ title, blockers }: ErasureBlockersProps) {
  return (
    <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-sm text-amber-800 space-y-2">
      <p className="font-semibold">{title}</p>
      <ul className="list-disc pl-5 space-y-1">
        {blockers.map((blocker, index) => (
          <li key={index}>
            {blocker.message}
            {blocker.orderId && (
              <>
                {" "}
                <Link href={`/dashboard/orders/${blocker.orderId}`} className="font-semibold underline">
                  View order
                </Link>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
