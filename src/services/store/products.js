import { api } from "../api";
import placeholderImage from "../../assets/images/product-tissues.png";

/*
 * المنتجات الحقيقية من السيرفر، بنفس الشكل الذي كانت تقرؤه الشاشات من
 * البيانات الوهمية (name, supplierName, availableQuantity, stockStatus...).
 *
 * المتجر:  GET /api/store/products    (منتجات الموردين المعتمدين)
 * المورد:  GET/POST/PUT/DELETE /api/supplier/products  (منتجاته فقط)
 *
 * نحتفظ بنسخة مخزّنة في الذاكرة ونبلّغ المشتركين عند كل تحديث، فتبقى
 * واجهات الاستدعاء المتزامنة (getStoreProducts) تعمل كما هي.
 */

const STOCK_LABELS = {
  in_stock: "متوفر",
  low_stock: "مخزون منخفض",
  out_of_stock: "نفذ المخزون",
};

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

function endpointFor(role) {
  return role === "supplier" ? "/api/supplier/products" : "/api/store/products";
}

export function normalizeApiProduct(product) {
  const quantity = Number(product.quantity) || 0;
  const supplierName = product.supplier?.company_name ?? "مورد";

  return {
    id: product.id,
    name: product.name ?? "",
    description: product.description ?? "",
    sku: product.sku ?? "",
    supplierId: product.supplier_id ?? product.supplier?.id ?? null,
    supplierName,
    supplier: supplierName,
    categoryId: product.category_id ?? null,
    category: product.category?.name ?? "",
    unitId: product.unit_id ?? null,
    stockUnit: product.unit?.name ?? "وحدة",
    price: Number(product.price) || 0,
    availableQuantity: quantity,
    stockQuantity: quantity,
    quantity,
    fullQuantity: Number(product.full_quantity) || quantity,
    minimumStock: Number(product.minimum_stock) || 0,
    negotiationMinQuantity: Number(product.negotiation_min_quantity) || 0,
    stockStatusKey: product.stock_status,
    stockStatus: STOCK_LABELS[product.stock_status] ?? "متوفر",
    image: product.image_url || placeholderImage,
    createdAt: product.created_at ?? null,
  };
}

function emit() {
  listeners.forEach((listener) => listener(cache));
}

export async function refreshProducts() {
  const role = currentRole();

  if (role !== "store" && role !== "supplier") {
    cache = [];
    loadedFor = role;
    emit();
    return cache;
  }

  if (!inflight) {
    inflight = api
      .get(endpointFor(role))
      .then((res) => {
        cache = (res.data?.data ?? []).map(normalizeApiProduct);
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
    refreshProducts().catch(() => {});
  }
}

export function getStoreProducts() {
  ensureLoaded();
  return cache;
}

// المسار /api/supplier/products يرجّع منتجات المورد الحالي فقط
export function getSupplierProducts() {
  ensureLoaded();
  return cache;
}

export function subscribeStoreProducts(callback) {
  listeners.add(callback);
  ensureLoaded();

  return () => {
    listeners.delete(callback);
  };
}

/**
 * إضافة منتج (multipart). الرمز SKU يولّده السيرفر من الاسم والفئة والوحدة والسعر،
 * ولو طابق منتجاً موجوداً تُضاف الكمية لمخزونه (merged = true).
 */
export async function createStoreProduct({
  name,
  description,
  categoryId,
  unitId,
  price,
  quantity,
  imageFile,
}) {
  const formData = new FormData();
  formData.append("name", name);
  formData.append("description", description);
  formData.append("category_id", categoryId);
  formData.append("unit_id", unitId);
  formData.append("price", price);
  formData.append("quantity", quantity);
  formData.append("image", imageFile);

  const res = await api.post("/api/supplier/products", formData);
  await refreshProducts().catch(() => {});

  return {
    product: normalizeApiProduct(res.data?.data ?? {}),
    merged: Boolean(res.data?.merged),
    message: res.data?.message ?? "",
  };
}

export async function updateStoreProduct(productId, changes) {
  const body = {};

  if (changes.name != null) body.name = changes.name;
  if (changes.description != null) body.description = changes.description;
  if (changes.categoryId != null) body.category_id = changes.categoryId;
  if (changes.unitId != null) body.unit_id = changes.unitId;
  if (changes.price != null) body.price = Number(changes.price);

  const quantity =
    changes.availableQuantity ?? changes.stockQuantity ?? changes.quantity;
  if (quantity != null) body.quantity = Number(quantity);

  const res = await api.put(`/api/supplier/products/${productId}`, body);
  await refreshProducts().catch(() => {});

  return normalizeApiProduct(res.data?.data ?? {});
}

export async function deleteStoreProduct(productId) {
  await api.delete(`/api/supplier/products/${productId}`);
  await refreshProducts().catch(() => {});
  return true;
}

// القوائم التي يختار منها المورد عند الإضافة
export async function fetchProductCategories() {
  const res = await api.get("/api/public/categories");
  return (res.data?.data ?? []).map((row) => ({ value: row.id, label: row.name }));
}

export async function fetchProductUnits() {
  const res = await api.get("/api/supplier/units");
  return (res.data?.data ?? []).map((row) => ({ value: row.id, label: row.name }));
}
