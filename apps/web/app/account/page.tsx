import type { Metadata } from "next";
import { AccountView } from "@/components/account-view";

export const metadata: Metadata = {
  title: "Account",
  description: "Loyalty points and order history.",
};

export default function AccountPage() {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <AccountView />
    </section>
  );
}
