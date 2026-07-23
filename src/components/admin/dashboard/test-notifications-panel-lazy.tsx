"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

const Panel = dynamic(
  () =>
    import("@/components/admin/dashboard/test-notifications-panel").then(
      (m) => m.TestNotificationsPanel,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="surface-card h-40 animate-pulse bg-muted/40" aria-hidden />
    ),
  },
);

export function TestNotificationsPanelLazy(
  props: ComponentProps<typeof Panel>,
) {
  return <Panel {...props} />;
}
