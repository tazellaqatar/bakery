import type { BoxOrder } from "@bakery/shared";
import { pushOrderToShipday } from "@/lib/shipday";
import { getOrderById, type AdminSupabase } from "@/lib/orders-server";

export interface ShipdaySyncResult {
  attempted: boolean;
  ok: boolean;
  orderId?: string;
  error?: string;
  order: BoxOrder;
}

/**
 * Pushes a delivery order to Shipday and records the result on the order row.
 * With `force` false, an order that already has a Shipday id is left alone.
 */
export async function syncOrderToShipday(
  supabase: AdminSupabase,
  order: BoxOrder,
  options: { force?: boolean } = {}
): Promise<ShipdaySyncResult> {
  if (order.shipdayOrderId && !options.force) {
    return { attempted: false, ok: true, orderId: order.shipdayOrderId, order };
  }
  if (order.fulfillment !== "delivery") {
    return {
      attempted: false,
      ok: false,
      error: "Only delivery orders go to Shipday.",
      order,
    };
  }

  const result = await pushOrderToShipday(order);
  const now = new Date().toISOString();

  if (result.ok) {
    await supabase
      .from("orders")
      .update({
        shipday_order_id: result.orderId ?? "created",
        shipday_status: result.status ?? "created",
        shipday_pushed_at: now,
        shipday_error: null,
        updated_at: now,
      })
      .eq("id", order.id);
  } else {
    await supabase
      .from("orders")
      .update({ shipday_error: result.error ?? "Shipday push failed.", updated_at: now })
      .eq("id", order.id);
  }

  const fresh = (await getOrderById(supabase, order.id)) ?? order;
  return {
    attempted: true,
    ok: result.ok,
    orderId: result.orderId,
    error: result.error,
    order: fresh,
  };
}
