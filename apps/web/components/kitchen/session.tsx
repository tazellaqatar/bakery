"use client";

import { createContext, useContext } from "react";

export type ToastTone = "ok" | "error";

export interface KitchenSession {
  notify: (message: string, tone?: ToastTone) => void;
  unauthorized: () => void;
  simulateOrder: () => Promise<void>;
}

export const KitchenSessionContext = createContext<KitchenSession>({
  notify: () => {},
  unauthorized: () => {},
  simulateOrder: async () => {},
});

export function useKitchenSession(): KitchenSession {
  return useContext(KitchenSessionContext);
}
