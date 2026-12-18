import { OrdersTable } from "@/components/admin/orders-table";

export default function AdminOrdersPage() {
  return (
    <div>
      <h2 className="mb-4 font-display text-2xl font-semibold">Orders</h2>
      <OrdersTable />
    </div>
  );
}
