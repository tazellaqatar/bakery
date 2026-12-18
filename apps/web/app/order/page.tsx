import type { Metadata } from "next";
import { OrderForm } from "@/components/order-form";

export const metadata: Metadata = {
  title: "Order",
  description: "Order your bakery favorites for delivery or pickup.",
};

export default function OrderPage() {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-widest text-cocoa-soft">Checkout</p>
      <h1 className="mt-1 font-display text-4xl font-semibold sm:text-5xl">Place an order</h1>
      <p className="mt-3 max-w-xl text-cocoa-soft">
        Get it delivered to your door or pick it up at the bakery. Pay on delivery
        or when you collect.
      </p>
      <div className="mt-8">
        <OrderForm />
      </div>
    </section>
  );
}
