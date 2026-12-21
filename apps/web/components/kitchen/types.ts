import type { BoxOrder, Customer, MenuData, StoreSettings } from "@bakery/shared";

export interface PaymentsSummary {
  configured: boolean;
  mode: "test" | "live";
  currencyIso: string;
  shipdayConfigured: boolean;
}

export interface SettingsResponse {
  ok: true;
  settings: StoreSettings;
  payments: PaymentsSummary;
}

export interface PaymentsResponse {
  ok: true;
  configured: boolean;
  mode: "test" | "live";
  currencyIso: string;
  shipdayConfigured: boolean;
}

export interface MenuResponse {
  ok: true;
  menu: MenuData;
}

export interface OrdersResponse {
  ok: true;
  orders: BoxOrder[];
  /** Server time just before the query; send it back as `since` on the next poll. */
  syncedAt?: string;
}

export interface ShipdayInfo {
  attempted: boolean;
  ok: boolean;
  orderId?: string;
  error?: string;
}

export interface OrderPatchResponse {
  ok: true;
  order: BoxOrder;
  shipday?: ShipdayInfo;
}

export interface OrderCreateResponse {
  ok: true;
  order: BoxOrder;
  duplicate?: boolean;
  shipday?: ShipdayInfo;
}

export interface AdminCustomer extends Customer {
  ordersCount: number;
  paidTotal: number;
  lastOrderAt: string | null;
}

export interface CustomersResponse {
  ok: true;
  customers: AdminCustomer[];
}

export interface TestResponse {
  ok: true;
  message: string;
}
