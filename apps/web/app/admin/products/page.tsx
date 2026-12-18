import { ProductsTable } from "@/components/admin/products-table";

export default function AdminProductsPage() {
  return (
    <div>
      <h2 className="mb-1 font-display text-2xl font-semibold">Products</h2>
      <p className="mb-4 text-sm text-cocoa-soft">
        Toggle availability and edit prices. Changes apply across the site instantly.
      </p>
      <ProductsTable />
    </div>
  );
}
