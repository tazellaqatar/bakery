import type { Customer, DeliveryAddress, Tables } from "@bakery/shared";

export type CustomerRow = Tables<"customers">;
export type AddressRow = Tables<"customer_addresses">;
export type CustomerWithAddresses = CustomerRow & { customer_addresses: AddressRow[] | null };

/** Database row (with addresses) -> the Customer shape the apps use. */
export function toCustomer(row: CustomerWithAddresses): Customer {
  const addresses: DeliveryAddress[] = [...(row.customer_addresses ?? [])]
    .sort((a, b) => Number(b.is_default) - Number(a.is_default))
    .map((address) => ({
      label: address.label,
      street: address.street,
      city: address.city,
      zip: address.zip ?? "",
      instructions: address.instructions ?? undefined,
      lat: address.lat ?? undefined,
      lng: address.lng ?? undefined,
    }));
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone ?? undefined,
    points: row.points,
    joinedAt: row.joined_at,
    addresses,
    avatar: row.avatar ?? undefined,
  };
}
