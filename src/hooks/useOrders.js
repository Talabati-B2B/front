import { useSyncExternalStore } from "react";

import { getOrdersSnapshot, subscribeOrders } from "../services/order/order";

/** طلبات صاحب الحساب الحالي من السيرفر، وتتحدث تلقائياً. */
export function useOrders() {
  return useSyncExternalStore(subscribeOrders, getOrdersSnapshot);
}
