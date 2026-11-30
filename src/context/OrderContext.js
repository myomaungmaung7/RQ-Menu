import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { MENU_ITEMS, RESTAURANT } from "../data/menu";
import { createOrder } from "../api/orderApi";

const OrderContext = createContext(null);

// Helper functions
function getTableFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const queryTable = params.get("table");
  const pathSegments = window.location.pathname.split("/").filter(Boolean);
  const pathTable = pathSegments[pathSegments.length - 1];

  const rawTable = queryTable || pathTable;
  const table = Number(rawTable);

  return Number.isFinite(table) && table > 0 ? table : RESTAURANT.defaultTable;
}

// Helper function to generate a unique key for each cart line based on item ID, spice level, and note
function lineKey(itemId, spice, note) {
  return `${itemId}__${spice || "none"}__${(note || "").trim().toLowerCase()}`;
}

// OrderProvider component that manages the order state and provides it to child components
export function OrderProvider({ children }) {
  const [tableNumber] = useState(getTableFromUrl);
  const [cart, setCart] = useState([]);
  const [orders, setOrders] = useState([]);
  const [orderStatus, setOrderStatus] = useState(null);
  const [billRequested, setBillRequested] = useState(false);
  const [view, setView] = useState("menu");
  const [cartOpen, setCartOpen] = useState(false);
  const [customizeItem, setCustomizeItem] = useState(null);
  const [billModalOpen, setBillModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState(null);

  // Show a temporary toast message to the user
  const showToast = useCallback((message) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2200);
  }, []);

  // Add an item to the cart, merging with existing lines if necessary
  const addToCart = useCallback((item, extras = {}) => {
    const spice = extras.spice || (item.spiceable ? "medium" : null);
    const note = extras.note?.trim() || "";
    const qty = extras.qty || 1;
    const key = lineKey(item.id, spice, note);

    setCart((prev) => {
      const existing = prev.find((line) => line.key === key);
      if (existing) {
        return prev.map((line) =>
          line.key === key ? { ...line, qty: line.qty + qty } : line
        );
      }
      return [
        ...prev,
        {
          key,
          itemId: item.id,
          name: item.name,
          image: item.image,
          price: item.price,
          spice,
          note,
          qty,
        },
      ];
    });
    showToast(`${item.name} added to cart`);
  }, [showToast]);

  // Update the quantity of a cart line, removing it if the quantity drops to zero
  const updateQty = useCallback((key, delta) => {
    setCart((prev) =>
      prev
        .map((line) =>
          line.key === key ? { ...line, qty: line.qty + delta } : line
        )
        .filter((line) => line.qty > 0)
    );
  }, []);

  // Remove a line from the cart based on its unique key
  const removeLine = useCallback((key) => {
    setCart((prev) => prev.filter((line) => line.key !== key));
  }, []);

  // Calculate the total number of items in the cart
  const cartCount = useMemo(
    () => cart.reduce((sum, line) => sum + line.qty, 0),
    [cart]
  );

  // Calculate the total price of items in the cart
  const cartTotal = useMemo(
    () => cart.reduce((sum, line) => sum + line.price * line.qty, 0),
    [cart]
  );

  // Flatten all ordered items from the orders array for easy access
  const orderedItems = useMemo(
    () => orders.flatMap((order) => order.items),
    [orders]
  );

  // Calculate the total price of all ordered items
  const orderedTotal = useMemo(
    () =>
      orderedItems.reduce((sum, line) => sum + line.price * line.qty, 0),
    [orderedItems]
  );

  // Place an order by sending the cart data to the server and updating the state accordingly
  // Place an order by sending the cart data to the server and updating the state accordingly
  const placeOrder = useCallback(async () => {
    if (!cart.length || isSubmitting) return;

    const orderPayload = {
      tableId: Number(tableNumber),
      items: cart
        .map((line) => {
          const numericItemId = Number(line.itemId ?? line.menuItemId ?? line.id);
          const numericQty = Number(line.qty ?? line.quantity);
          return {
            itemId: numericItemId,
            quantity: numericQty,
          };
        })
        .filter(
          (item) =>
            Number.isInteger(item.itemId) &&
            item.itemId > 0 &&
            Number.isInteger(item.quantity) &&
            item.quantity > 0
        ),
    };

    if (!orderPayload.items.length) {
      showToast("Invalid menu item ID in cart.");
      return;
    }

    setIsSubmitting(true);
    try {
      const savedOrder = await createOrder(orderPayload);

      const newOrder = {
        id: savedOrder?.id
          ? `ORD-${savedOrder.id}`
          : `ORD-${Date.now().toString().slice(-6)}`,
        placedAt: new Date().toISOString(),
        items: cart,
        total:
          savedOrder?.totalAmount != null
            ? Number(savedOrder.totalAmount)
            : cartTotal,
      };

      setOrders((prev) => [...prev, newOrder]);
      setCart([]);
      setCartOpen(false);
      setOrderStatus("sent");
      setView("status");
      showToast(`Table ${tableNumber} order placed`);
    } catch (err) {
      showToast(err?.message || "Could not place order");
    } finally {
      setIsSubmitting(false);
    }
  }, [cart, cartTotal, isSubmitting, tableNumber, showToast]);

  // Request the bill by updating the state to indicate that the bill has been requested and opening the bill modal
  const requestBill = useCallback(() => {
    setBillRequested(true);
    setBillModalOpen(true);
  }, []);

  // Prepare the context value with all state and functions to be provided to child components
  const value = {
    restaurant: RESTAURANT,
    tableNumber,
    menuItems: MENU_ITEMS,
    cart,
    cartCount,
    cartTotal,
    orders,
    orderedItems,
    orderedTotal,
    orderStatus,
    billRequested,
    view,
    setView,
    cartOpen,
    setCartOpen,
    customizeItem,
    setCustomizeItem,
    billModalOpen,
    setBillModalOpen,
    isSubmitting,
    toast,
    addToCart,
    updateQty,
    removeLine,
    placeOrder,
    requestBill,
    hasActiveDining: orders.length > 0,
  };

  return (
    <OrderContext.Provider value={value}>{children}</OrderContext.Provider>
  );
}

// Custom hook to access the order context
export function useOrder() {
  const ctx = useContext(OrderContext);
  if (!ctx) {
    throw new Error("useOrder must be used within OrderProvider");
  }
  return ctx;
}