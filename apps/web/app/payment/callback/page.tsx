"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { PickupLocationCard } from "@/components/pickup-location";
import { useMenu } from "@/lib/menu";
import { useKitchenStore } from "@/lib/store";

type Result = "checking" | "paid" | "failed" | "pending";

function CallbackInner() {
  const params = useSearchParams();
  const orderId = params.get("order") || "";
  const resultParam = (params.get("result") || "").toLowerCase();
  const updateOrder = useKitchenStore((s) => s.updateOrder);
  const menu = useMenu();
  const [result, setResult] = useState<Result>(() =>
    !orderId ? "failed" : resultParam === "failed" ? "failed" : "checking"
  );
  const [orderCode, setOrderCode] = useState("");
  const [paymentRef, setPaymentRef] = useState("");
  const [pickup, setPickup] = useState(false);
  const [error, setError] = useState<string | null>(() =>
    orderId ? null : "Missing order reference."
  );

  useEffect(() => {
    if (!orderId) return;
    let cancelled = false;
    // Always confirm with the server (which checks MyFatoorah). The query
    // string on this page is never trusted.
    void fetch(`/api/myfatoorah/verify?order=${encodeURIComponent(orderId)}`, {
      cache: "no-store",
    })
      .then(async (response) => {
        const data = (await response.json().catch(() => null)) as {
          ok?: boolean;
          status?: string;
          code?: string;
          error?: string;
          order?: { paymentId?: string; fulfillment?: string };
        } | null;
        if (cancelled) return;
        if (data?.code) setOrderCode(data.code);
        if (data?.order?.paymentId) setPaymentRef(data.order.paymentId);
        if (!response.ok || !data?.ok) {
          setResult("pending");
          setError(data?.error || "We couldn't confirm the payment yet. Check your boxes shortly.");
          return;
        }
        if (data.status === "paid") {
          setResult("paid");
          setPickup(data.order?.fulfillment === "pickup");
          updateOrder(orderId, { paymentStatus: "paid", paymentId: data.order?.paymentId });
        } else if (data.status === "failed") {
          setResult("failed");
          updateOrder(orderId, { paymentStatus: "failed" });
        } else {
          setResult("pending");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResult("pending");
          setError("Couldn't reach the kitchen server. Check your boxes shortly.");
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  const success = result === "paid";
  const heading =
    result === "checking"
      ? "Confirming payment..."
      : success
        ? "You're in."
        : result === "failed"
          ? "Payment didn't go through."
          : "Payment is still pending.";

  return (
    <section className="min-h-[70vh] bg-cream px-5 py-16 text-ink sm:px-8">
      <div className="mx-auto max-w-xl rounded-[32px] bg-paper p-8 shadow-[0_20px_60px_rgba(61,35,29,0.08)] ring-1 ring-ink/5">
        <p className="micro text-raspberry-ink">
          {success
            ? "Payment received"
            : result === "checking"
              ? "One moment"
              : result === "failed"
                ? "Payment issue"
                : "Payment pending"}
        </p>
        <h1 className="display mt-3 text-4xl leading-none tracking-[-0.03em]">{heading}</h1>
        <p className="mt-4 text-sm leading-relaxed text-ink-soft">
          {result === "checking"
            ? "We're checking your payment with MyFatoorah."
            : success
              ? `Your order ${orderCode ? `(${orderCode}) ` : ""}is confirmed and sent to the kitchen.`
              : result === "failed"
                ? `We couldn't confirm payment for ${orderCode || "this order"}. You can try again from the shop.`
                : error ||
                  `We're still waiting for confirmation for ${orderCode || "this order"}. It will show up in your boxes once paid.`}
        </p>
        {paymentRef ? (
          <p className="mt-4 rounded-2xl bg-blush px-4 py-3 text-xs text-ink-soft">
            Payment reference: <span className="font-semibold text-ink">{paymentRef}</span>
          </p>
        ) : null}
        {success && pickup ? (
          <div className="mt-4">
            <PickupLocationCard
              name={menu.pickupName}
              address={menu.pickupAddress}
              phone={menu.pickupPhone}
              lat={menu.pickupLat}
              lng={menu.pickupLng}
            />
          </div>
        ) : null}
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/account" className="btn btn-dark">
            See your boxes
          </Link>
          <Link href="/shop" className="btn btn-outline">
            Back to shop
          </Link>
        </div>
      </div>
    </section>
  );
}

export default function PaymentCallbackPage() {
  return (
    <Suspense fallback={<div className="min-h-[70vh] bg-cream" />}>
      <CallbackInner />
    </Suspense>
  );
}
