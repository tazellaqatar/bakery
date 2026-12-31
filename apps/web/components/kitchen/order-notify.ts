"use client";

import { formatQarCents, orderTotalCents, type BoxOrder } from "@bakery/shared";

/** Phone notification settings for new orders (per browser). */

const ORDER_NOTIFY_KEY = "gotta-love-dough-order-notify";
const notifyListeners = new Set<() => void>();

export type OrderNotifyPermission = NotificationPermission | "unsupported";

export function subscribeOrderNotify(listener: () => void): () => void {
  notifyListeners.add(listener);
  return () => {
    notifyListeners.delete(listener);
  };
}

export function readOrderNotify(): boolean {
  try {
    return window.localStorage.getItem(ORDER_NOTIFY_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeOrderNotify(value: boolean): void {
  try {
    window.localStorage.setItem(ORDER_NOTIFY_KEY, value ? "1" : "0");
  } catch {
    // The switch still works for this page view.
  }
  for (const listener of notifyListeners) listener();
}

export function orderNotifySupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export function readOrderNotifyPermission(): OrderNotifyPermission {
  if (!orderNotifySupported()) return "unsupported";
  try {
    return Notification.permission;
  } catch {
    return "unsupported";
  }
}

/** Ask the browser for permission. Call this from a click or tap. */
export async function requestOrderNotifyPermission(): Promise<OrderNotifyPermission> {
  if (!orderNotifySupported()) return "unsupported";
  try {
    return await Notification.requestPermission();
  } catch {
    return readOrderNotifyPermission();
  }
}

let swRegistration: Promise<ServiceWorkerRegistration | null> | null = null;

/**
 * Android Chrome only shows notifications through a service worker. Other
 * browsers can show them directly, so a missing worker is not an error.
 */
function getServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return Promise.resolve(null);
  }
  if (!swRegistration) {
    swRegistration = navigator.serviceWorker
      .register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      .catch(() => {
        swRegistration = null;
        return null;
      });
  }
  return swRegistration;
}

function showDirectNotification(title: string, options: NotificationOptions): void {
  try {
    const note = new Notification(title, options);
    note.onclick = () => {
      window.focus();
      note.close();
    };
    window.setTimeout(() => note.close(), 30_000);
  } catch {
    // Some browsers reject notifications that do not come from a worker.
  }
}

export function showOrderNotification(order: BoxOrder): void {
  if (!orderNotifySupported() || !readOrderNotify()) return;
  if (Notification.permission !== "granted") return;

  const title = `New order ${order.code}`;
  const options: NotificationOptions = {
    body: `${order.name} · ${order.fulfillment === "delivery" ? "Delivery" : "Pickup"} · ${formatQarCents(
      orderTotalCents(order.price, order.deliveryFee ?? 0)
    )}`,
    tag: `gld-order-${order.id}`,
    icon: "/logo.png",
    badge: "/logo.png",
  };

  void getServiceWorker().then((registration) => {
    if (!registration) {
      showDirectNotification(title, options);
      return;
    }
    registration.showNotification(title, options).catch(() => {
      showDirectNotification(title, options);
    });
  });
}
