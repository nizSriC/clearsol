import React, { Suspense } from "react";
import { SolanaProviders } from "@/components/SolanaProviders";
import { ClearSolApp } from "@/components/ClearSolApp";

function LoadingShell() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F7F4] text-sm font-medium text-slate-600">
      Loading ClearSol…
    </div>
  );
}

export default function HomePage() {
  return (
    <SolanaProviders>
      <Suspense fallback={<LoadingShell />}>
        <ClearSolApp />
      </Suspense>
    </SolanaProviders>
  );
}
