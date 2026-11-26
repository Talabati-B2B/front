import { useCallback, useEffect, useMemo, useState } from "react";

import { Outlet, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../../context/AuthContext";
import { useNotifications } from "../../hooks/useNotifications";
import { getApiErrorMessage } from "../../utils/apiError";
import {
  addCartItem,
  deleteCartItem,
  fetchCart,
  setCartItemQuantity,
} from "../../services/store/cart";

import StoreSidebar from "../store/StoreSidebar";
import StoreTopbar from "../store/StoreTopbar";

import {
  getStoreProducts,
  subscribeStoreProducts,
} from "../../services/store/storeProducts.mock";

import { storeSuppliers } from "../../services/store/storeSuppliers.mock";

import {
  createOrdersFromCart as createSharedOrdersFromCart,
  getOrdersForStore,
  subscribeOrders,
} from "../../services/order/order";

import {
  fetchAccountProfile,
  saveAccountProfile,
  uploadAccountAvatar,
} from "../../services/profileService/accountProfile";



const STORE_TITLES = {
  "/store": "لوحة التحكم",
  "/store/suppliers": "الموردون",
  "/store/products": "المنتجات",
  "/store/cart": "السلة",
  "/store/orders": "الطلبات",
  "/store/reports": "التقارير",
  "/store/settings": "الإعدادات",
  "/store/profile": "ملف الشخصي",
};



export default function StoreLayout() {
  const location = useLocation();
  const navigate = useNavigate();

  const { user, refreshUser } = useAuth();

  /*
   * --------------------------------------------------
   * STORE ID
   * --------------------------------------------------
   */


  const userId = user?.id ?? null;

  const userStoreId = user?.store?.id ?? user?.storeId ?? null;

  const storeId = userStoreId ?? userId ?? null;

  /*
   * --------------------------------------------------
   * GENERAL STATE
   * --------------------------------------------------
   */

  const [searchValue, setSearchValue] = useState("");

  const [products, setProducts] = useState(() => getStoreProducts());

  // السلة على السيرفر
  const [cartItems, setCartItems] = useState([]);
  const [cartError, setCartError] = useState("");

  // بيانات المتجر الحقيقية كما سجّلها صاحبه (تُقرأ من /api/user/profile)
  const [storeProfile, setStoreProfile] = useState(() => ({
    firstName: user?.first_name ?? "",
    lastName: user?.last_name ?? "",
    ownerName: [user?.first_name, user?.last_name].filter(Boolean).join(" "),
    email: user?.email ?? "",
    storeName: user?.store?.store_name ?? "",
    avatarSrc: user?.avatar_url ?? "",
    officialDocuments: [],
  }));
  const [profileLoaded, setProfileLoaded] = useState(false);

  useEffect(() => {
    let active = true;

    fetchAccountProfile()
      .then((profile) => {
        if (active) setStoreProfile(profile);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setProfileLoaded(true);
      });

    return () => {
      active = false;
    };
  }, []);

  // التنبيهات الحقيقية (قبول/رفض الطلبات، قرارات الحساب)
  const {
    notifications,
    markRead: markNotificationRead,
    markAllRead: markAllNotificationsRead,
  } = useNotifications();

  const [profileActions, setProfileActions] = useState(null);

  /*
   * --------------------------------------------------
   * ORDER REVISION
   * --------------------------------------------------
   *
   * لا نخزن الطلبات نفسها في state.
   *
   * فقط نرفع revision عند أي تغيير،
   * وبعدها نعيد قراءتها من المصدر المشترك.
   */

  const [ordersRevision, setOrdersRevision] = useState(0);

  /*
   * --------------------------------------------------
   * SHARED STORE ORDERS
   * --------------------------------------------------
   */

  const storeOrders = useMemo(() => {
    if (storeId == null) {
      return [];
    }

    return getOrdersForStore(storeId);
  }, [storeId, ordersRevision]);

  const currentOrders = useMemo(
    // الحالية: بانتظار موافقة المورد، والسابقة: ما قرّر فيه المورد
    () => storeOrders.filter((order) => order.status === "pending"),
    [storeOrders],
  );

  const previousOrders = useMemo(
    () => storeOrders.filter((order) => order.status !== "pending"),
    [storeOrders],
  );

  /*
   * --------------------------------------------------
   * PROFILE ACTIONS
   * --------------------------------------------------
   */

  const registerProfileActions = useCallback((actions) => {
    setProfileActions(() => actions);
  }, []);

  /*
   * --------------------------------------------------
   * PRODUCTS SUBSCRIPTION
   * --------------------------------------------------
   */

  useEffect(() => {
    return subscribeStoreProducts(setProducts);
  }, []);

  /*
   * --------------------------------------------------
   * ORDERS SUBSCRIPTION
   * --------------------------------------------------
   *
   * create / accept / reject
   * كلها تعمل event من order.js.
   *
   * نحن فقط نعيد render وبعدها نقرأ
   * أحدث نسخة من getOrdersForStore().
   */

  useEffect(() => {
    const handleOrdersChange = () => {
      setOrdersRevision((revision) => revision + 1);
    };

    return subscribeOrders(handleOrdersChange);
  }, []);

  /*
   * --------------------------------------------------
   * LOCAL STORAGE
   * --------------------------------------------------
   */

  useEffect(() => {
    let active = true;

    fetchCart()
      .then((items) => active && setCartItems(items))
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const runCartAction = (request) =>
    request
      .then((items) => {
        setCartItems(items);
        setCartError("");
        return true;
      })
      .catch((error) => {
        setCartError(getApiErrorMessage(error));
        fetchCart().then(setCartItems).catch(() => {});
        return false;
      });


  /*
   * --------------------------------------------------
   * PAGE TITLE
   * --------------------------------------------------
   */

  const title = STORE_TITLES[location.pathname] ?? "المتجر";

  const isProfilePage = location.pathname === "/store/profile";

  /*
   * --------------------------------------------------
   * ADD TO CART
   * --------------------------------------------------
   */

  const addToCart = (product, quantity = 1) => {
    if (!product || product.availableQuantity <= 0) {
      return false;
    }

    runCartAction(addCartItem(product.id, quantity));

    return true;
  };

  const findCartItem = (productId) =>
    cartItems.find((item) => String(item.id) === String(productId));

  const updateCartItemQuantity = (productId, nextQuantity) => {
    const item = findCartItem(productId);
    if (!item) return;

    const quantity = Math.min(
      item.availableQuantity,
      Math.max(1, Number(nextQuantity) || 1),
    );

    // تحديث فوري للعرض ثم المزامنة مع السيرفر
    setCartItems((current) =>
      current.map((row) => (row === item ? { ...row, quantity } : row)),
    );
    runCartAction(setCartItemQuantity(item.cartItemId, quantity));
  };

  const removeCartItem = (productId) => {
    const item = findCartItem(productId);
    if (!item) return;

    setCartItems((current) => current.filter((row) => row !== item));
    runCartAction(deleteCartItem(item.cartItemId));
  };

  /*
   * --------------------------------------------------
   * REORDER
   * --------------------------------------------------
   */

  const reorderItems = (orderItems = []) => {
    let unavailableCount = 0;

    const availableProducts = orderItems.reduce((available, orderItem) => {
      const currentProduct = products.find(
        (product) => String(product.id) === String(orderItem.productId),
      );

      if (!currentProduct || currentProduct.availableQuantity <= 0) {
        unavailableCount += 1;

        return available;
      }

      available.push({
        ...currentProduct,

        quantity: Math.min(
          currentProduct.availableQuantity,

          Math.max(1, Number(orderItem.quantity) || 1),
        ),
      });

      return available;
    }, []);

    if (availableProducts.length === 0) {
      return {
        addedCount: 0,
        unavailableCount,
      };
    }

    // نضيفها للسلة على السيرفر واحداً تلو الآخر
    availableProducts
      .reduce(
        (chain, product) =>
          chain.then(() => addCartItem(product.id, product.quantity).catch(() => null)),
        Promise.resolve(),
      )
      .then(() => fetchCart())
      .then(setCartItems)
      .catch(() => {});

    return {
      addedCount: availableProducts.length,

      unavailableCount,
    };
  };

  /*
   * --------------------------------------------------
   * CREATE ORDERS
   * --------------------------------------------------
   */

  const createOrdersFromCart = async () => {
    if (cartItems.length === 0) {
      return [];
    }

    try {
      const createdOrders = await createSharedOrdersFromCart();
      setCartItems([]);
      setCartError("");
      setOrdersRevision((revision) => revision + 1);
      return createdOrders;
    } catch (error) {
      setCartError(getApiErrorMessage(error));
      fetchCart().then(setCartItems).catch(() => {});
      return [];
    }
  };

  /*
   * --------------------------------------------------
   * PROFILE
   * --------------------------------------------------
   */

  const saveStoreProfile = async (nextProfile) => {
    const saved = await saveAccountProfile({ ...storeProfile, ...nextProfile });
    setStoreProfile(saved);
    refreshUser().catch(() => {});
    return saved;
  };

  const uploadStoreAvatar = async (file) => {
    const saved = await uploadAccountAvatar(file);
    setStoreProfile((current) => ({ ...current, avatarSrc: saved.avatarSrc }));
    refreshUser().catch(() => {});
    return saved;
  };

  /*
   * --------------------------------------------------
   * NOTIFICATIONS
   * --------------------------------------------------
   */


  const handleNotificationSelect = (notification) => {
    markNotificationRead(notification.id);

    if (notification.orderNumber) {
      navigate("/store/orders", {
        state: {
          orderNumber: notification.orderNumber,
        },
      });
    }
  };

  /*
   * --------------------------------------------------
   * GLOBAL SEARCH
   * --------------------------------------------------
   */

  const globalSearchResults = useMemo(() => {
    const query = searchValue.trim().toLowerCase();

    if (!query) {
      return [];
    }

    /*
     * PRODUCTS
     */

    const productResults = products
      .filter((product) =>
        [product.name, product.sku, product.supplier].some((value) =>
          String(value ?? "")
            .toLowerCase()
            .includes(query),
        ),
      )
      .slice(0, 3)
      .map((product) => ({
        id: `product-${product.id}`,

        type: "product",

        label: product.name,

        meta: product.supplier,

        value: product,
      }));

    /*
     * SUPPLIERS
     */

    const supplierResults = storeSuppliers
      .filter((supplier) =>
        [supplier.name, supplier.description, supplier.location].some((value) =>
          String(value ?? "")
            .toLowerCase()
            .includes(query),
        ),
      )
      .slice(0, 2)
      .map((supplier) => ({
        id: `supplier-${supplier.id}`,

        type: "supplier",

        label: supplier.name,

        meta: supplier.location,

        value: supplier,
      }));

    /*
     * ORDERS
     */

    const orderResults = [...currentOrders, ...previousOrders]
      .filter((order) =>
        [order.orderNumber, order.supplier, order.status].some((value) =>
          String(value ?? "")
            .toLowerCase()
            .includes(query),
        ),
      )
      .slice(0, 2)
      .map((order) => ({
        id: `order-${order.id}`,

        type: "order",

        label: order.orderNumber,

        meta: order.supplier,

        value: order,
      }));

    return [...productResults, ...supplierResults, ...orderResults];
  }, [currentOrders, previousOrders, products, searchValue]);

  /*
   * --------------------------------------------------
   * GLOBAL SEARCH SELECT
   * --------------------------------------------------
   */

  const handleGlobalSearchSelect = (result) => {
    if (result.type === "product") {
      navigate("/store/products", {
        state: {
          searchTerm: result.value.name,
        },
      });
    } else if (result.type === "supplier") {
      navigate("/store/suppliers", {
        state: {
          supplierId: result.value.id,
        },
      });
    } else if (result.type === "order") {
      navigate("/store/orders", {
        state: {
          orderNumber: result.value.orderNumber,
        },
      });
    }

    setSearchValue("");
  };

  /*
   * --------------------------------------------------
   * UI
   * --------------------------------------------------
   */

  return (
    <div dir="rtl" className="flex h-screen overflow-hidden bg-[#F7F8FA]">
      <StoreSidebar
        storeName={storeProfile.storeName}
        cartCount={cartItems.reduce((total, item) => total + item.quantity, 0)}
        onNavigate={() => setSearchValue("")}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <StoreTopbar
          title={title}
          variant={isProfilePage ? "profile" : "default"}
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          searchResults={globalSearchResults}
          onSearchResultSelect={handleGlobalSearchSelect}
          storeName={
            storeProfile.ownerName || storeProfile.storeName
          }
          storeRole={storeProfile.businessType || "متجر"}
          avatarSrc={storeProfile.avatarSrc}
          notifications={notifications}
          onMarkAllNotificationsRead={markAllNotificationsRead}
          onNotificationSelect={handleNotificationSelect}
          onProfileClick={() => {
            setSearchValue("");

            navigate("/store/profile");
          }}
          onProfileSave={profileActions?.onSave}
          onProfileCancel={profileActions?.onCancel}
          profileHasChanges={Boolean(profileActions?.hasChanges)}
        />

        <main className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto bg-white">
          <Outlet
            context={{
              searchValue,
              setSearchValue,

              products,

              cartItems,
              addToCart,
              updateCartItemQuantity,
              removeCartItem,

              reorderItems,

              createOrdersFromCart,
              cartError,

              currentOrders,
              previousOrders,

              storeProfile,
              profileLoaded,
              saveStoreProfile,
              uploadStoreAvatar,

              registerProfileActions,
            }}
          />
        </main>
      </div>
    </div>
  );
}
