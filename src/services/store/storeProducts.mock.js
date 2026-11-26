
export const storeProductSummary = [
  {
    id: "purchases",
    label: "إجمالي المشتريات",
    value: "18,450 ₪",
    helper: "+12% عن الشهر الماضي",
    tone: "navy",
  },
  {
    id: "products",
    label: "إجمالي المنتجات",
    value: "1,248",
    helper: "+18% عن الشهر الماضي",
    tone: "green",
  },
  {
    id: "out-of-stock",
    label: "نفذ المخزون",
    value: "86",
    helper: "منتج غير متوفر حالياً",
    tone: "cyan",
  },
  {
    id: "popular",
    label: "الأكثر طلباً",
    value: "540",
    helper: "وحدة مطلوبة",
    tone: "orange",
  },
];

export const storeProductCategories = [
  "أغذية أساسية",
  "مواد غذائية",
  "زيوت",
  "مشروبات",
  "معلبات",
  "تنظيف",
  "تغليف",
  "مستلزمات",
];

export const storeStockStatuses = [
  "متوفر",
  "مخزون منخفض",
  "نفذ المخزون",
];

// الدوال الفعلية تقرأ وتكتب على السيرفر (انظر products.js)
export {
  getStoreProducts,
  getSupplierProducts,
  createStoreProduct,
  updateStoreProduct,
  deleteStoreProduct,
  subscribeStoreProducts,
  refreshProducts,
} from "./products";
