import { api } from "../api";
import placeholderImage from "../../assets/images/product-tissues.png";

/*
 * سلة المتجر محفوظة على السيرفر (/api/store/cart)، فالطلب يُنشأ منها مباشرة.
 * id في عناصر الواجهة هو رقم المنتج (كما كانت الشاشات تتوقع)، و cartItemId
 * هو رقم سطر السلة على السيرفر.
 */

function normalizeCartItem(item) {
  const supplierName = item.supplier?.company_name ?? "مورد";

  return {
    id: item.product_id,
    cartItemId: item.id,
    productId: item.product_id,
    name: item.name,
    sku: item.sku ?? "",
    price: Number(item.price) || 0,
    quantity: Number(item.quantity) || 1,
    availableQuantity: Number(item.available_quantity) || 0,
    stockUnit: item.stock_unit ?? "وحدة",
    negotiationMinQuantity: Number(item.negotiation_min_quantity) || 0,
    supplierId: item.supplier_id,
    supplierName,
    supplier: supplierName,
    image: item.image_url || placeholderImage,
  };
}

export async function fetchCart() {
  const res = await api.get("/api/store/cart");
  return (res.data?.data?.items ?? []).map(normalizeCartItem);
}

export async function addCartItem(productId, quantity = 1) {
  await api.post("/api/store/cart/add", { product_id: productId, quantity });
  return fetchCart();
}

export async function setCartItemQuantity(cartItemId, quantity) {
  await api.put(`/api/store/cart/item/${cartItemId}`, { quantity });
  return fetchCart();
}

export async function deleteCartItem(cartItemId) {
  await api.delete(`/api/store/cart/item/${cartItemId}`);
  return fetchCart();
}
