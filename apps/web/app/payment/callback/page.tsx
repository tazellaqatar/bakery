"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useKitchenStore } from "@/lib/store";

function CallbackInner() {
  const params = useSearchParams();
  const paymentId = params.get("paymentId") || params.get("Id") || params.get("invoiceId") || "";
  const orderCode = params.get("order") || "";
  const statusParam = (params.get("status") || "").toLowerCase();
  const updateOrder = useKitchenStore((s) => s.updateOrder);
  const [done, setDone] = useState(false);

  const success = statusParam ? statusParam === "paid" || statusParam === "success" : true;

  useEffect(() => {
    if (!orderCode) {
      setDone(true);
      return;
    }
    updateOrder(orderCode, {
      paymentStatus: success ? "paid" : "failed",
      paymentId: paymentId || undefined,
    });
    setDone(true);
    // only once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderCode]);

  return (
    <main className="min-h-[70vh] bg-cream px-5 py-16 text-ink sm:px-8">
      <div className="mx-auto max-w-xl rounded-[32px] bg-paper p-8 shadow-[0_20px_60px_rgba(61,35,29,0.08)] ring-1 ring-ink/5">
        <p className="micro text-raspberry-ink">{success ? "Payment received" : "Payment issue"}</p>
        <h1 className="display mt-3 text-4xl leading-none tracking-[-0.03em]">
          {success ? "You’re in." : "Payment didn’t go through."}
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-ink-soft">
          {success
            ? `Your order ${orderCode ? `(${orderCode}) ` : ""}is confirmed and sent to the kitchen.`
            : `We couldn’t confirm payment for ${orderCode || "this order"}. You can try again from the shop.`}
        </p>
        {paymentId ? (
          <p className="mt-4 rounded-2xl bg-blush px-4 py-3 text-xs text-ink-soft">
            Payment reference: <span className="font-semibold text-ink">{paymentId}</span>
          </p>
        ) : null}
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/account" className="btn btn-dark">
            See your boxes
          </Link>
          <Link href="/shop" className="btn btn-outline">
            Back to shop
          </Link>
        </div>
        {!done ? <p className="mt-4 text-xs text-ink-soft">Updating your order...</p> : null}
      </div>
    </main>
  );
}

export default function PaymentCallbackPage() {
  return (
    <Suspense fallback={<main className="min-h-[70vh] bg-cream" />}>
      <CallbackInner />
    </Suspense>
  );
}
