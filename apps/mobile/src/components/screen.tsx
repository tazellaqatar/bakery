import type { ReactNode } from "react";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";
import { Colors } from "@/constants/theme";

/** Safe-area + cream background wrapper used by every screen. */
export function Screen({
  children,
  edges = ["top"],
}: {
  children: ReactNode;
  edges?: Edge[];
}) {
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: Colors.cream }}>
      {children}
    </SafeAreaView>
  );
}
