import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { Spinner } from "@/components/ui";

// The POS UI is a client-rendered app shell (auth token lives in the browser),
// so dynamic hooks are streamed in behind this boundary.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Spinner className="py-40" />}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
