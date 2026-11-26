import { api } from "../api";

/*
 * الطلبات الحقيقية من السيرفر.
 *
 * المتجر: GET /api/store/order/my-orders ، الإنشاء POST /api/store/order/checkout
 *         (من السلة المحفوظة على السيرفر، وطلب مستقل لكل مورد)
 * المورد: GET /api/supplier/orders ، القبول/الرفض PUT /api/supplier/orders/{id}/status
 *
 * الواجهة تستخدم ثلاث حالات فقط؛ حالات السيرفر تُطوى عليها هنا.
 */

export const ORDER_STATUS = Object.freeze({
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
});

export const ORDER_STATUS_LABELS = Object.freeze({
  [ORDER_STATUS.PENDING]: "قيد المراجعة",
  [ORDER_STATUS.APPROVED]: "مقبول",
  [ORDER_STATUS.REJECTED]: "مرفوض",
});

export const orderStatuses = Object.values(ORDER_STATUS);

export const orderStatusTransitions = {
  [ORDER_STATUS.PENDING]: {
    accept: ORDER_STATUS.APPROVED,
    reject: ORDER_STATUS.REJECTED,
  },
};

const SERVER_TO_UI = {
  pending: ORDER_STATUS.PENDING,
  accepted: ORDER_STATUS.APPROVED,
  preparing: ORDER_STATUS.APPROVED,
  shipped: ORDER_STATUS.APPROVED,
  delivered: ORDER_STATUS.APPROVED,
  canceled: ORDER_STATUS.REJECTED,
};

const UI_TO_SERVER = {
  [ORDER_STATUS.APPROVED]: "accepted",
  [ORDER_STATUS.REJECTED]: "canceled",
};

const SUPPLIER_COLORS = [
  "bg-[#40577B]",
  "bg-[#36965D]",
  "bg-[#F2762E]",
  "bg-[#4F92AE]",
  "bg-[#8B5CF6]",
];

function formatOrderDate(date) {
  try {
    return new Intl.DateTimeFormat("ar", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function formatOrderTime(date) {
  try {
    return new Intl.DateTimeFormat("ar", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  } catch {
    return "";
  }
}

export function normalizeApiOrder(order) {
  const createdAt = order.created_at ?? new Date().toISOString();
  const createdDate = new Date(createdAt);
  const supplierName = order.supplier?.company_name ?? "مورد";
  const supplierId = order.supplier?.id ?? null;

  const items = (order.items ?? []).map((item) => ({
    productId: item.product_id,
    name: item.name || "منتج",
    sku: item.sku || "",
    quantity: Number(item.quantity) || 0,
    unitPrice: Number(item.unit_price) || 0,
    price: Number(item.unit_price) || 0,
    subtotal: Number(item.subtotal) || 0,
    image: item.image_url || "",
  }));

  return {
    id: order.id,
    orderNumber: order.order_number ?? `#${order.id}`,
    storeId: order.store?.id ?? null,
    storeName: order.store?.store_name ?? "متجر",
    supplierId,
    supplierName,
    supplier: supplierName,
    supplierInitial: supplierName.trim().charAt(0) || "م",
    supplierClass: SUPPLIER_COLORS[Number(supplierId ?? 0) % SUPPLIER_COLORS.length],
    items,
    total: Number(order.total_price) || 0,
    serverStatus: order.status,
    status: SERVER_TO_UI[order.status] ?? ORDER_STATUS.PENDING,
    createdAt,
    date: createdAt.slice(0, 10),
    dateLabel: formatOrderDate(createdDate),
    timeLabel: formatOrderTime(createdDate),
    paymentStatus: order.payment_status === "paid" ? "مدفوع" : "غير مدفوع",
    deliveryAddress: order.delivery_address ?? "",
    rejectionReason: null,
  };
}

let cache = [];
let loadedFor = null;
let inflight = null;
const listeners = new Set();

function currentRole() {
  try {
    return JSON.parse(localStorage.getItem("user") ?? "null")?.role ?? null;
  } catch {
    return null;
  }
}

function emit() {
  listeners.forEach((listener) => listener(cache));
}

export async function refreshOrders() {
  const role = currentRole();
  const endpoint =
    role === "store"
      ? "/api/store/order/my-orders"
      : role === "supplier"
        ? "/api/supplier/orders"
        : null;

  if (!endpoint) {
    cache = [];
    loadedFor = role;
    emit();
    return cache;
  }

  if (!inflight) {
    inflight = api
      .get(endpoint)
      .then((res) => {
        cache = (res.data?.data ?? []).map(normalizeApiOrder);
        loadedFor = role;
        emit();
        return cache;
      })
      .finally(() => {
        inflight = null;
      });
  }

  return inflight;
}

function ensureLoaded() {
  if (loadedFor !== currentRole() && !inflight) {
    refreshOrders().catch(() => {});
  }
}

export function getOrderStatusLabel(status) {
  return ORDER_STATUS_LABELS[SERVER_TO_UI[status] ?? status] || String(status || "");
}

export function getOrders() {
  ensureLoaded();
  return cache;
}

// السيرفر يرجّع طلبات صاحب الحساب فقط، فلا حاجة للفلترة هنا
export function getOrdersForStore() {
  return getOrders();
}

export function getOrdersForSupplier() {
  return getOrders();
}

/** تحويل سلة المتجر (المحفوظة على السيرفر) إلى طلبات: طلب لكل مورد. */
export async function createOrdersFromCart() {
  const res = await api.post("/api/store/order/checkout");
  const created = (res.data?.data ?? []).map(normalizeApiOrder);
  await refreshOrders().catch(() => {});
  return created;
}

/** قبول/رفض الطلب من المورد. القبول يخصم المخزون على السيرفر. */
export async function updateOrderStatus(orderId, nextStatus) {
  const status = UI_TO_SERVER[nextStatus];
  if (!status) return null;

  const res = await api.put(`/api/supplier/orders/${orderId}/status`, { status });
  const updated = normalizeApiOrder(res.data?.data ?? {});

  cache = cache.map((order) => (String(order.id) === String(updated.id) ? updated : order));
  emit();

  return updated;
}

export function subscribeOrders(callback) {
  listeners.add(callback);
  ensureLoaded();

  return () => {
    listeners.delete(callback);
  };
}

// لقطة الذاكرة كما هي (لـ useSyncExternalStore)
export function getOrdersSnapshot() {
  return cache;
}

const numberFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

/** بطاقات الطلبات الواردة للمورد من طلباته الحقيقية. */
export function buildOrderStats(orderList) {
  const count = (status) => orderList.filter((order) => order.status === status).length;
  const today = new Date().toISOString().slice(0, 10);

  return [
    { id: "total", label: "إجمالي الطلبات الواردة", value: String(orderList.length), icon: "total" },
    {
      id: "pending",
      label: "بانتظار القبول",
      value: String(count(ORDER_STATUS.PENDING)),
      icon: "pending",
      badge: count(ORDER_STATUS.PENDING) > 0 ? { text: "تنبيه", tone: "warning" } : null,
    },
    { id: "processing", label: "طلبات مقبولة", value: String(count(ORDER_STATUS.APPROVED)), icon: "processing" },
    {
      id: "completed",
      label: "مقبولة اليوم",
      value: String(
        orderList.filter((order) => order.status === ORDER_STATUS.APPROVED && order.date === today).length,
      ),
      icon: "completed",
    },
  ];
}

/** أكثر المتاجر طلباً من المورد (حسب قيمة الطلبات غير المرفوضة). */
export function buildTopStores(orderList, limit = 5) {
  const byStore = new Map();

  orderList
    .filter((order) => order.status !== ORDER_STATUS.REJECTED)
    .forEach((order) => {
      const key = String(order.storeId ?? order.storeName);
      const row = byStore.get(key) ?? { id: key, name: order.storeName, activeOrders: 0, total: 0 };
      row.activeOrders += 1;
      row.total += order.total;
      byStore.set(key, row);
    });

  const rows = [...byStore.values()].sort((a, b) => b.total - a.total).slice(0, limit);
  const max = rows[0]?.total || 1;

  return rows.map((row) => ({
    ...row,
    revenue: numberFormatter.format(row.total),
    progress: Math.round((row.total / max) * 100),
  }));
}

/** آخر النشاطات من حالات الطلبات. */
export function buildRecentActivities(orderList, limit = 6) {
  return orderList.slice(0, limit).map((order) => ({
    id: order.id,
    title:
      order.status === ORDER_STATUS.PENDING
        ? `طلب جديد ${order.orderNumber} من ${order.storeName}`
        : order.status === ORDER_STATUS.APPROVED
          ? `تم قبول الطلب ${order.orderNumber}`
          : `تم رفض الطلب ${order.orderNumber}`,
    time: `${order.dateLabel} ${order.timeLabel}`.trim(),
    type:
      order.status === ORDER_STATUS.PENDING
        ? "pending"
        : order.status === ORDER_STATUS.APPROVED
          ? "accepted"
          : "rejected",
  }));
}
