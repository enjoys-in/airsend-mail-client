"use client";

import type { ReactNode } from "react";
import { usePendingCheckout } from "@tasks/_hooks/use-pending-checkout";

export default function DashboardLayoutComponent({ children }: { children: ReactNode }) {
  usePendingCheckout();

  return children;
}
