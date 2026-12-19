import type { Metadata } from "next";
import { AccountView } from "@/components/account-view";

export const metadata: Metadata = {
  title: "Cult Card",
  description:
    "The Pudding Cult loyalty card — earn a point for every dollar, redeem free pudding, and see your box history.",
};

export default function AccountPage() {
  return <AccountView />;
}
