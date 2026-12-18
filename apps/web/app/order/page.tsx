import type { Metadata } from "next";
import { OrderForm } from "@/components/order-form";

export const metadata: Metadata = {
  title: "Order for pickup",
  description: "Order your bakery favorites online and pick them up in store.",
};

export default function OrderPage() {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-widest text-cocoa-soft">Checkout</p>
      <h1 className="mt-1 font-display text-4xl font-semibold sm:text-5xl">Order for pickup</h1>
      <p className="mt-3 max-w-xl text-cocoa-soft">
        Choose a time, tell us who you are, and pay when you collect.
      </p>
      <div className="mt-8">
        <OrderForm />
      </div>
    </section>
  );
}
