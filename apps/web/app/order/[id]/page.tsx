import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderStatusView } from "@/components/order-status-view";

export const metadata: Metadata = {
  title: "Order status",
};

async function OrderStatusContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OrderStatusView orderId={id} />;
}

export default function OrderStatusPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <Suspense
        fallback={
          <div className="mx-auto h-64 max-w-2xl animate-pulse rounded-2xl border border-line bg-paper" />
        }
      >
        <OrderStatusContent params={params} />
      </Suspense>
    </section>
  );
}
