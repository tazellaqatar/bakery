"use client";

import { useState } from "react";
import {
  formatQarCents,
  orderTotalCents,
  qatarDayLabel,
  qatarTimeLabel,
  qatarTodayKey,
  type BoxOrder,
} from "@bakery/shared";

const PAYMENT_STYLE: Record<
  NonNullable<BoxOrder["paymentStatus"]>,
  { label: string; className: string }
> = {
  paid: { label: "Paid", className: "bg-leaf-soft text-leaf" },
  pending: { label: "Payment pending", className: "bg-butter text-ink" },
  failed: { label: "Payment failed", className: "bg-raspberry/25 text-raspberry-ink" },
  unpaid: { label: "Unpaid", className: "bg-ink/5 text-ink/60" },
};

interface DriverBucket {
  key: string;
  label: string;
  pickup: boolean;
  total: number;
  orders: BoxOrder[];
}

function orderTotal(order: BoxOrder): number {
  return orderTotalCents(order.price, order.deliveryFee ?? 0);
}

function sumTotals(orders: BoxOrder[]): number {
  return orders.reduce((sum, order) => sum + orderTotal(order), 0);
}

function StatCard({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  tone: "cash" | "paid" | "online" | "open";
}) {
  const toneClass =
    tone === "cash"
      ? "bg-butter/70 text-ink"
      : tone === "paid"
        ? "bg-leaf-soft text-leaf"
        : tone === "online"
          ? "bg-pink/60 text-ink"
          : "bg-paper text-ink-soft ring-1 ring-ink/5";
  return (
    <div className="rounded-[24px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5">
      <p className="micro text-ink/45">{label}</p>
      <p className="display mt-2 text-3xl text-ink sm:text-4xl">{value}</p>
      <p className="mt-2 text-xs leading-relaxed text-ink-soft">{detail}</p>
      <span
        className={`mt-3 inline-flex rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.1em] ${toneClass}`}
      >
        {tone === "cash"
          ? "Cash due"
          : tone === "paid"
            ? "Collected"
            : tone === "online"
              ? "Online"
              : "Awaiting"}
      </span>
    </div>
  );
}

function DriverAssignment({
  order,
  onSetDriver,
}: {
  order: BoxOrder;
  onSetDriver: (orderId: string, driver: string) => Promise<void>;
}) {
  const current = order.driver ?? "";
  const [value, setValue] = useState(current);
  const [saving, setSaving] = useState(false);

  const change = async () => {
    setSaving(true);
    try {
      await onSetDriver(order.id, value.trim());
    } finally {
      setSaving(false);
    }
  };

  const unchanged = value.trim() === current;

  return (
    <div className="flex items-center gap-1.5">
      <input
        className="field min-w-0 flex-1 py-1.5 text-xs"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        list="accounting-driver-names"
        placeholder="Assign driver"
        aria-label={`Driver for ${order.code}`}
        maxLength={80}
      />
      <button
        type="button"
        onClick={() => void change()}
        disabled={saving || unchanged}
        className="btn btn-dark btn-sm shrink-0"
      >
        {saving ? "Saving..." : "Save"}
      </button>
    </div>
  );
}

function CashOrderRow({
  order,
  clock,
  onSetDriver,
}: {
  order: BoxOrder;
  clock: Date;
  onSetDriver: (orderId: string, driver: string) => Promise<void>;
}) {
  const meta = PAYMENT_STYLE[order.paymentStatus ?? "unpaid"];
  return (
    <li className="rounded-2xl bg-cream px-3.5 py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-ink px-2.5 py-1 font-mono text-[11px] font-bold text-cream">
              {order.code}
            </span>
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${meta.className}`}>
              {meta.label}
            </span>
            <span className="rounded-full bg-paper px-2.5 py-1 text-[10px] font-extrabold text-ink/60">
              {order.fulfillment === "delivery" ? "Delivery" : "Pickup"}
            </span>
          </div>
          <p className="mt-1.5 truncate text-sm font-extrabold text-ink">
            {order.name}{" "}
            <span className="font-semibold text-ink-soft">· {order.contact}</span>
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
            {qatarDayLabel(order.fulfillmentDate || qatarTodayKey(clock), clock)} ·{" "}
            {order.window}
            {order.fulfillment === "delivery" && order.suburb ? ` · ${order.suburb}` : ""}
          </p>
        </div>
        <div className="text-right">
          <p className="display text-2xl text-ink">{formatQarCents(orderTotal(order))}</p>
          <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-ink-soft">
            Cash to collect
          </p>
        </div>
      </div>
      {order.fulfillment === "delivery" ? (
        <div className="mt-2.5">
          <DriverAssignment
            key={order.driver ?? ""}
            order={order}
            onSetDriver={onSetDriver}
          />
        </div>
      ) : null}
    </li>
  );
}

export function AccountingView({
  orders,
  drivers: configuredDrivers,
  clock,
  onSetDriver,
}: {
  orders: BoxOrder[];
  drivers: string[];
  clock: Date;
  onSetDriver: (orderId: string, driver: string) => Promise<void>;
}) {
  const activeOrders = orders.filter((order) => order.status !== "cancelled");

  const cashOrders = activeOrders.filter((order) => order.paymentMethod === "cash");
  const onlineOrders = activeOrders.filter((order) => order.paymentMethod !== "cash");
  const cashUnpaid = cashOrders.filter((order) => order.paymentStatus !== "paid");
  const cashPaid = cashOrders.filter((order) => order.paymentStatus === "paid");
  const onlinePaid = onlineOrders.filter((order) => order.paymentStatus === "paid");
  const onlineOpen = onlineOrders.filter((order) => order.paymentStatus !== "paid");

  const dueBuckets = (() => {
    const buckets = new Map<string, DriverBucket>();
    for (const order of cashUnpaid) {
      const pickup = order.fulfillment === "pickup";
      const label = pickup ? "Pickup counter" : order.driver?.trim() || "Unassigned";
      const key = pickup ? "__pickup" : `driver:${label}`;
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = { key, label, pickup, total: 0, orders: [] };
        buckets.set(key, bucket);
      }
      bucket.total += orderTotal(order);
      bucket.orders.push(order);
    }
    const rank = (bucket: DriverBucket): number => {
      if (bucket.label === "Unassigned") return 0;
      if (bucket.pickup) return 2;
      return 1;
    };
    return [...buckets.values()].sort(
      (a, b) =>
        rank(a) - rank(b) ||
        a.label.localeCompare(b.label) ||
        a.key.localeCompare(b.key)
    );
  })();

  const drivers = (() => {
    const names = new Set<string>(configuredDrivers);
    for (const order of activeOrders) {
      const name = order.driver?.trim();
      if (name) names.add(name);
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  })();

  const totalRevenue = sumTotals(activeOrders);
  const cashUnpaidTotal = sumTotals(cashUnpaid);
  const cashPaidTotal = sumTotals(cashPaid);
  const onlinePaidTotal = sumTotals(onlinePaid);
  const onlineOpenTotal = sumTotals(onlineOpen);
  // Count real drivers only: the pickup counter and unassigned deliveries are
  // not drivers.
  const driverBuckets = dueBuckets.filter((bucket) => !bucket.pickup);
  const driverCount = driverBuckets.filter((bucket) => bucket.label !== "Unassigned").length;
  const unassignedCount = driverBuckets.length - driverCount;
  const pickupCount = dueBuckets.filter((bucket) => bucket.pickup).length;

  return (
    <div>
      <datalist id="accounting-driver-names">
        {drivers.map((driver) => (
          <option key={driver} value={driver} />
        ))}
      </datalist>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="micro text-raspberry-ink">Accounting</p>
          <h1 className="display mt-2 text-[clamp(2rem,4vw,3rem)] text-ink">
            Cash &amp; online totals.
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
            Every non-cancelled order, split by how the customer pays. Cash still to collect is
            grouped by driver so each driver knows exactly what to bring back; assign drivers
            below. Updated {qatarTimeLabel(clock)}.
          </p>
        </div>
        <span className="rounded-full bg-paper px-3.5 py-1.5 text-xs font-extrabold text-ink/65 ring-1 ring-ink/5">
          {activeOrders.length} order{activeOrders.length === 1 ? "" : "s"} ·{" "}
          {formatQarCents(totalRevenue)} total
        </span>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Cash to collect"
          value={formatQarCents(cashUnpaidTotal)}
          detail={`${cashUnpaid.length} unpaid cash order${
            cashUnpaid.length === 1 ? "" : "s"
          } across ${driverCount} driver${driverCount === 1 ? "" : "s"}${
            unassignedCount
              ? `, ${unassignedCount} unassigned deliver${unassignedCount === 1 ? "y" : "ies"}`
              : ""
          }${pickupCount ? " and the pickup counter" : ""}.`}
          tone="cash"
        />
        <StatCard
          label="Cash collected"
          value={formatQarCents(cashPaidTotal)}
          detail={`${cashPaid.length} cash order${cashPaid.length === 1 ? "" : "s"} marked paid.`}
          tone="paid"
        />
        <StatCard
          label="Online paid"
          value={formatQarCents(onlinePaidTotal)}
          detail={`${onlinePaid.length} online order${
            onlinePaid.length === 1 ? "" : "s"
          } confirmed through MyFatoorah.`}
          tone="online"
        />
        <StatCard
          label="Online awaiting payment"
          value={formatQarCents(onlineOpenTotal)}
          detail={`${onlineOpen.length} online order${
            onlineOpen.length === 1 ? "" : "s"
          } not marked paid yet.`}
          tone="open"
        />
      </div>

      <section className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="micro text-raspberry-ink">Cash due by driver &amp; counter</p>
            <h2 className="display mt-1.5 text-2xl text-ink sm:text-3xl">
              Who owes what in cash.
            </h2>
          </div>
          <span className="rounded-full bg-butter px-3.5 py-1.5 text-xs font-extrabold text-ink">
            {formatQarCents(cashUnpaidTotal)} outstanding
          </span>
        </div>
        <p className="mt-2 max-w-2xl text-xs leading-relaxed text-ink-soft">
          Only unpaid cash orders are listed. Pickup cash is collected at the counter; delivery cash
          is grouped under the assigned driver. Once money is handed in, mark the order paid from
          its Details drawer in Orders.
        </p>

        {dueBuckets.length === 0 ? (
          <div className="mt-4 rounded-[28px] border-2 border-dashed border-ink/10 bg-paper/60 px-6 py-10 text-center">
            <p className="display text-2xl text-ink">No cash to collect right now.</p>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
              New unpaid cash orders will show up here, grouped by driver or pickup counter.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {dueBuckets.map((bucket) => (
              <section
                key={bucket.key}
                className="rounded-[26px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5"
                aria-label={`Cash due from ${bucket.label}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="micro text-ink/45">
                      {bucket.pickup
                        ? "Pickup counter"
                        : bucket.label === "Unassigned"
                          ? "Delivery · needs driver"
                          : "Delivery driver"}
                    </p>
                    <h3 className="display mt-1 text-2xl text-ink">{bucket.label}</h3>
                  </div>
                  <div className="text-right">
                    <p className="display text-3xl text-ink">{formatQarCents(bucket.total)}</p>
                    <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink-soft">
                      {bucket.orders.length} order{bucket.orders.length === 1 ? "" : "s"}
                    </p>
                  </div>
                </div>
                <ul className="mt-3.5 space-y-2">
                  {bucket.orders.map((order) => (
                    <CashOrderRow
                      key={order.id}
                      order={order}
                      clock={clock}
                      onSetDriver={onSetDriver}
                    />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </section>

      {onlineOpen.length > 0 ? (
        <section className="mt-8 rounded-[26px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="micro text-raspberry-ink">Online not paid yet</p>
              <h2 className="display mt-1 text-2xl text-ink">Awaiting MyFatoorah</h2>
            </div>
            <span className="rounded-full bg-cream px-3 py-1 text-xs font-extrabold text-ink/65">
              {formatQarCents(onlineOpenTotal)} · {onlineOpen.length} order
              {onlineOpen.length === 1 ? "" : "s"}
            </span>
          </div>
          <ul className="mt-3 flex flex-wrap gap-2">
            {onlineOpen.map((order) => {
              const meta = PAYMENT_STYLE[order.paymentStatus ?? "unpaid"];
              return (
                <li
                  key={order.id}
                  className="flex items-center gap-2 rounded-full bg-cream px-3 py-1.5 text-xs font-semibold text-ink"
                >
                  <span className="font-mono font-bold">{order.code}</span>
                  <span className="text-ink-soft">{order.name}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${meta.className}`}>
                    {meta.label}
                  </span>
                  <span className="font-bold">{formatQarCents(orderTotal(order))}</span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
