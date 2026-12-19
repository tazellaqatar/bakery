import type { Metadata } from "next";
import { AccountView } from "@/components/account-view";

export const metadata: Metadata = {
  title: "Profile",
  description:
    "Gotta Love Dough profile - earn points, save your delivery address, redeem free treats, and see your box history.",
};

export default function AccountPage() {
  return <AccountView />;
}
