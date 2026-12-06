
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV
    ? "http://localhost:8080"
    : "https://foodxpress-fmpb.onrender.com");

const PURPLE = "#641bc2";
const DARK = "#351078";

const STATUS_OPTIONS = {
  PREPARING: [
    { value: "OUT_FOR_DELIVERY", label: "Out for Delivery" },
    { value: "CANCELLED", label: "Cancel Order" },
  ],
};

const FILTER_OPTIONS = [
  { value: "ALL", label: "All Orders" },
  { value: "PLACED", label: "New Orders" },
  { value: "PREPARING", label: "Preparing" },
  { value: "OUT_FOR_DELIVERY", label: "Out for Delivery" },
  { value: "PICKED_UP", label: "Picked Up" },
  { value: "ON_THE_WAY", label: "On the Way" },
  { value: "DELIVERED", label: "Delivered" },
  { value: "CANCELLED", label: "Cancelled" },
];

const TRACKING_STEPS = [
  {
    status: "OUT_FOR_DELIVERY",
    title: "Out for Delivery",
    description: "The restaurant has sent the order for delivery.",
  },
  {
    status: "PICKED_UP",
    title: "Order Picked Up",
    description: "The delivery partner has collected the order.",
  },
  {
    status: "ON_THE_WAY",
    title: "On the Way",
    description: "The delivery partner is travelling to the customer.",
  },
  {
    status: "DELIVERED",
    title: "Delivered",
    description: "The order has been delivered successfully.",
  },
];

function normalizeStatus(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
}

function firstValue(...values) {
  for (const value of values) {
    if (
      value !== undefined &&
      value !== null &&
      String(value).trim() !== ""
    ) {
      return value;
    }
  }

  return null;
}

function displayValue(value, fallback = "Not available") {
  if (
    value === undefined ||
    value === null ||
    String(value).trim() === ""
  ) {
    return fallback;
  }

  return String(value);
}

function isCodOrder(order) {
  const method = normalizeStatus(
    order?.paymentMethod ??
    order?.paymentType ??
    order?.method ??
    order?.payment?.method ??
    order?.payment?.paymentMethod
  );

  return [
    "COD",
    "CASH",
    "CASH_ON_DELIVERY",
    "CASHDELIVERY",
    "CASH_ON_DELIVERY_PAYMENT",
  ].includes(method);
}

function isPaymentPending(status) {
  return [
    "PENDING_PAYMENT",
    "PAYMENT_PENDING",
    "PENDING",
  ].includes(normalizeStatus(status));
}

function isActionableNewOrder(order) {
  const status = normalizeStatus(order?.status);

  if (
    [
      "PREPARING",
      "OUT_FOR_DELIVERY",
      "PICKED_UP",
      "ON_THE_WAY",
      "DELIVERED",
      "CANCELLED",
    ].includes(status)
  ) {
    return false;
  }

  if (isCodOrder(order)) {
    return [
      "PLACED",
      "NEW",
      "RECEIVED",
      "ORDER_PLACED",
      "PENDING_PAYMENT",
      "PAYMENT_PENDING",
      "PENDING",
      "PAID",
      "PAYMENT_SUCCESS",
      "PAYMENT_COMPLETED",
    ].includes(status);
  }

  return [
    "PLACED",
    "NEW",
    "RECEIVED",
    "ORDER_PLACED",
    "PAID",
    "PAYMENT_SUCCESS",
    "PAYMENT_COMPLETED",
  ].includes(status);
}

function formatStatus(status) {
  const normalized = normalizeStatus(status);

  const labels = {
    PLACED: "New Order",
    NEW: "New Order",
    RECEIVED: "New Order",
    ORDER_PLACED: "New Order",
    PENDING_PAYMENT: "Awaiting Payment",
    PAYMENT_PENDING: "Awaiting Payment",
    PENDING: "Awaiting Payment",
    PAID: "Paid",
    PAYMENT_SUCCESS: "Payment Successful",
    PAYMENT_COMPLETED: "Payment Completed",
    PREPARING: "Preparing",
    OUT_FOR_DELIVERY: "Out for Delivery",
    PICKED_UP: "Picked Up",
    ON_THE_WAY: "On the Way",
    DELIVERED: "Delivered",
    CANCELLED: "Cancelled",
  };

  return (
    labels[normalized] ||
    normalized.toLowerCase()
      .replace(/_/g, " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase())
  );
}

function formatOrderStatus(order) {
  if (
    isCodOrder(order) &&
    isPaymentPending(order?.status)
  ) {
    return "New Order";
  }

  return formatStatus(order?.status);
}

function getStatusClass(status) {
  const normalized = normalizeStatus(status);

  if (
    ["PLACED", "NEW", "RECEIVED", "ORDER_PLACED"].includes(normalized)
  ) {
    return "status-new";
  }

  if (
    ["PENDING_PAYMENT", "PAYMENT_PENDING", "PENDING"].includes(normalized)
  ) {
    return "status-pending";
  }

  if (
    ["PAID", "PAYMENT_SUCCESS", "PAYMENT_COMPLETED"].includes(normalized)
  ) {
    return "status-paid";
  }

  if (normalized === "PREPARING") return "status-preparing";
  if (normalized === "OUT_FOR_DELIVERY") return "status-out";

  if (["PICKED_UP", "ON_THE_WAY"].includes(normalized)) {
    return "status-delivery";
  }

  if (normalized === "DELIVERED") return "status-delivered";
  if (normalized === "CANCELLED") return "status-cancelled";

  return "status-default";
}

function getToken() {
  return (
    localStorage.getItem("restaurantOwnerToken") ||
    sessionStorage.getItem("restaurantOwnerToken")
  );
}

function getOrderId(order) {
  return order?.id ?? order?.orderId ?? order?.orderID;
}

function getItems(order) {
  if (Array.isArray(order?.items)) return order.items;
  if (Array.isArray(order?.orderItems)) return order.orderItems;
  return [];
}

function getFoodName(item) {
  return (
    item?.foodName ||
    item?.foodItemName ||
    item?.name ||
    item?.food?.name ||
    `Food #${item?.foodId ?? ""}`
  );
}

function getQuantity(item) {
  return item?.quantity ?? item?.qty ?? 1;
}

function getItemPrice(item) {
  return Number(
    item?.unitPrice ??
    item?.price ??
    item?.foodPrice ??
    item?.food?.price ??
    0
  );
}

function getItemTotal(item) {
  const quantity = Number(getQuantity(item)) || 0;

  const suppliedTotal = firstValue(
    item?.itemTotal,
    item?.lineTotal,
    item?.totalPrice,
    item?.totalAmount,
    item?.amount
  );

  return suppliedTotal !== null
    ? Number(suppliedTotal)
    : getItemPrice(item) * quantity;
}

function getSubtotal(order) {
  if (order?.subtotal != null) return Number(order.subtotal);
  if (order?.subTotal != null) return Number(order.subTotal);

  return getItems(order).reduce(
    (sum, item) =>
      sum + getItemPrice(item) * Number(getQuantity(item)),
    0
  );
}

function getDiscount(order) {
  return Number(order?.discount ?? order?.discountAmount ?? 0);
}

function getTotal(order) {
  if (order?.grandTotal != null) return Number(order.grandTotal);
  if (order?.finalAmount != null) return Number(order.finalAmount);
  if (order?.totalAmount != null) return Number(order.totalAmount);
  if (order?.total != null) return Number(order.total);

  return getSubtotal(order) - getDiscount(order);
}

function getGst(order) {
  return firstValue(
    order?.gstAmount,
    order?.gst,
    order?.taxAmount,
    order?.tax,
    order?.totalTax,
    order?.gstTotal,
    order?.payment?.gstAmount
  );
}

function getDeliveryFee(order) {
  return firstValue(
    order?.deliveryFee,
    order?.deliveryCharge,
    order?.deliveryCharges,
    order?.shippingFee,
    order?.payment?.deliveryFee
  );
}

function getGrandTotal(order) {
  return firstValue(
    order?.grandTotal,
    order?.finalAmount,
    order?.totalAmount,
    order?.total
  );
}

function formatCurrency(value) {
  if (value === undefined || value === null || value === "") {
    return "Not available";
  }

  const amount = Number(value);

  return Number.isFinite(amount)
    ? `₹${amount.toFixed(2)}`
    : "Not available";
}

/* CUSTOMER DETAILS */

function getCustomerName(order) {
  return displayValue(
    firstValue(
      order?.customerName,
      order?.recipientName,
      order?.fullName,
      order?.name,
      order?.customer?.name,
      order?.customer?.fullName,
      order?.customer?.customerName,
      order?.recipient?.name
    ),
    "Customer name not provided"
  );
}

function getCustomerEmail(order) {
  return displayValue(
    firstValue(
      order?.customerEmail,
      order?.recipientEmail,
      order?.email,
      order?.customer?.email,
      order?.customer?.customerEmail,
      order?.recipient?.email
    )
  );
}

function getCustomerPhone(order) {
  return displayValue(
    firstValue(
      order?.customerPhone,
      order?.deliveryPhone,
      order?.recipientPhone,
      order?.phone,
      order?.mobileNumber,
      order?.phoneNumber,
      order?.customer?.phone,
      order?.customer?.mobileNumber,
      order?.customer?.phoneNumber,
      order?.recipient?.phone
    )
  );
}

function getDeliveryAddress(order) {
  const addressObject = firstValue(
    order?.deliveryAddress,
    order?.address,
    order?.customerAddress,
    order?.recipientAddress,
    order?.deliveryLocation,
    order?.customer?.address,
    order?.recipient?.address
  );

  if (typeof addressObject === "string") {
    return addressObject;
  }

  const address =
    addressObject && typeof addressObject === "object"
      ? addressObject
      : {};

  const parts = [
    firstValue(address?.houseNumber, address?.flatNumber, order?.houseNumber, order?.flatNumber),
    firstValue(address?.buildingName, address?.building, order?.buildingName, order?.building),
    firstValue(address?.addressLine, address?.addressLine1, address?.street, order?.addressLine, order?.addressLine1, order?.street),
    firstValue(address?.addressLine2, address?.area, order?.addressLine2, order?.area),
    firstValue(address?.landmark, order?.landmark),
    firstValue(address?.city, order?.city),
    firstValue(address?.district, order?.district),
    firstValue(address?.state, order?.state),
    firstValue(address?.pincode, address?.postalCode, address?.zipCode, order?.pincode, order?.postalCode, order?.zipCode),
    firstValue(address?.country, order?.country),
  ].filter(
    (value) =>
      value !== null &&
      value !== undefined &&
      String(value).trim()
  );

  return parts.length
    ? parts.join(", ")
    : "Address not provided";
}

function getPaymentMethod(order) {
  return displayValue(
    firstValue(
      order?.paymentMethod,
      order?.paymentType,
      order?.method,
      order?.payment?.method,
      order?.payment?.paymentMethod
    )
  );
}

function getPaymentStatus(order) {
  return displayValue(
    firstValue(
      order?.paymentStatus,
      order?.payment?.status
    )
  );
}

/* DELIVERY PARTNER DETAILS */

function getDeliveryPartner(order) {
  return (
    order?.deliveryPartner ||
    order?.assignedDeliveryPartner ||
    order?.deliveryPartnerDetails ||
    order?.partner ||
    order?.delivery?.deliveryPartner ||
    null
  );
}

function getDeliveryPartnerName(order) {
  const partner = getDeliveryPartner(order);

  return displayValue(
    firstValue(
      order?.deliveryPartnerName,
      order?.partnerName,
      partner?.name,
      partner?.fullName,
      partner?.partnerName,
      partner?.deliveryPartnerName
    ),
    "Not assigned yet"
  );
}

function getDeliveryPartnerId(order) {
  const partner = getDeliveryPartner(order);

  return displayValue(
    firstValue(
      order?.deliveryPartnerId,
      order?.partnerId,
      partner?.id,
      partner?.partnerId,
      partner?.deliveryPartnerId
    )
  );
}

function getDeliveryPartnerPhone(order) {
  const partner = getDeliveryPartner(order);

  return displayValue(
    firstValue(
      order?.deliveryPartnerPhone,
      order?.partnerPhone,
      partner?.phone,
      partner?.mobileNumber,
      partner?.phoneNumber,
      partner?.contactNumber
    )
  );
}

function getDeliveryPartnerEmail(order) {
  const partner = getDeliveryPartner(order);

  return displayValue(
    firstValue(
      order?.deliveryPartnerEmail,
      partner?.email,
      partner?.partnerEmail
    )
  );
}

function getDeliveryPartnerVehicle(order) {
  const partner = getDeliveryPartner(order);

  return displayValue(
    firstValue(
      order?.deliveryPartnerVehicleType,
      order?.deliveryPartnerVehicle,
      order?.vehicleType,
      partner?.vehicleType,
      partner?.vehicle,
      partner?.vehicleName
    )
  );
}

function getDeliveryPartnerVehicleNumber(order) {
  const partner = getDeliveryPartner(order);

  return displayValue(
    firstValue(
      order?.deliveryPartnerVehicleNumber,
      order?.vehicleNumber,
      partner?.vehicleNumber
    )
  );
}

function hasAssignedDeliveryPartner(order) {
  const partner = getDeliveryPartner(order);

  return Boolean(
    firstValue(
      order?.deliveryPartnerId,
      order?.partnerId,
      partner?.id,
      partner?.partnerId,
      partner?.deliveryPartnerId,
      order?.deliveryPartnerName,
      partner?.fullName,
      partner?.name
    )
  );
}

function getTrackingProgress(status) {
  const normalized = normalizeStatus(status);

  return TRACKING_STEPS.findIndex(
    (step) => step.status === normalized
  );
}

function getCreatedAt(order) {
  return (
    order?.createdAt ||
    order?.orderDate ||
    order?.createdDate ||
    null
  );
}

function formatDate(value) {
  if (!value) return "Not available";

  try {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return String(value);
    }

    return date.toLocaleString();
  } catch {
    return String(value);
  }
}

export default function ManageOrders() {
  const navigate = useNavigate();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [updatingOrderId, setUpdatingOrderId] = useState(null);

  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [customerDetails, setCustomerDetails] = useState(null);
  const [customerDetailsLoading, setCustomerDetailsLoading] = useState(false);

  const [deliveryModalOpen, setDeliveryModalOpen] = useState(false);
  const [deliveryDetails, setDeliveryDetails] = useState(null);
  const [deliveryDetailsLoading, setDeliveryDetailsLoading] = useState(false);

  /* FETCH RESTAURANT ORDERS */

  const fetchOrders = useCallback(async () => {
    const token = getToken();

    if (!token) {
      navigate("/restaurant/login");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${API_BASE_URL}/api/restaurant-owners/orders`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        }
      );

      if (response.status === 401 || response.status === 403) {
        localStorage.removeItem("restaurantOwnerToken");
        sessionStorage.removeItem("restaurantOwnerToken");
        navigate("/restaurant/login");
        return;
      }

      if (!response.ok) {
        throw new Error(
          `Failed to fetch orders (${response.status})`
        );
      }

      const data = await response.json();

      let orderList = [];

      if (Array.isArray(data)) {
        orderList = data;
      } else if (Array.isArray(data?.orders)) {
        orderList = data.orders;
      } else if (Array.isArray(data?.restaurantOrders)) {
        orderList = data.restaurantOrders;
      } else if (Array.isArray(data?.content)) {
        orderList = data.content;
      }

      setOrders(orderList);
    } catch (err) {
      console.error("Failed to fetch restaurant orders:", err);
      setError(err?.message || "Unable to load restaurant orders.");
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  /* ESCAPE KEY FOR MODALS */

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setCustomerModalOpen(false);
        setDeliveryModalOpen(false);
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, []);

  /* SEARCH AND FILTER */

  const filteredOrders = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    return orders.filter((order) => {
      const orderId = String(
        getOrderId(order) ?? ""
      ).toLowerCase();

      const itemsText = getItems(order)
        .map(getFoodName)
        .join(" ")
        .toLowerCase();

      const customerText = getCustomerName(order).toLowerCase();

      const matchesSearch =
        !search ||
        orderId.includes(search) ||
        itemsText.includes(search) ||
        customerText.includes(search);

      const status = normalizeStatus(order?.status);

      const matchesStatus =
        statusFilter === "ALL" ||
        status === statusFilter ||
        (
          statusFilter === "PLACED" &&
          ["NEW", "RECEIVED", "ORDER_PLACED", "PLACED"].includes(status)
        );

      return matchesSearch && matchesStatus;
    });
  }, [orders, searchTerm, statusFilter]);

  /* STATISTICS */

  const statistics = useMemo(() => {
    let newOrders = 0;
    let preparing = 0;
    let outForDelivery = 0;
    let delivered = 0;
    let cancelled = 0;

    orders.forEach((order) => {
      const status = normalizeStatus(order?.status);

      if (isActionableNewOrder(order)) {
        newOrders++;
      } else if (status === "PREPARING") {
        preparing++;
      } else if (
        ["OUT_FOR_DELIVERY", "PICKED_UP", "ON_THE_WAY"].includes(status)
      ) {
        outForDelivery++;
      } else if (status === "DELIVERED") {
        delivered++;
      } else if (status === "CANCELLED") {
        cancelled++;
      }
    });

    return {
      total: orders.length,
      newOrders,
      preparing,
      outForDelivery,
      delivered,
      cancelled,
    };
  }, [orders]);

  /* FETCH COMPLETE ORDER DETAILS */

  const fetchOrderDetails = useCallback(async (order) => {
    const token = getToken();

    if (!token) {
      navigate("/restaurant/login");
      return null;
    }

    const orderId = getOrderId(order);

    if (orderId == null) {
      throw new Error("Order ID is missing.");
    }

    const response = await fetch(
      `${API_BASE_URL}/api/restaurant-owners/orders/${orderId}/details`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      }
    );

    if (response.status === 401 || response.status === 403) {
      localStorage.removeItem("restaurantOwnerToken");
      sessionStorage.removeItem("restaurantOwnerToken");
      navigate("/restaurant/login");
      return null;
    }

    if (!response.ok) {
      let message = `Unable to load order details (${response.status})`;

      try {
        const errorData = await response.json();
        message =
          errorData?.message ||
          errorData?.error ||
          message;
      } catch {
        // Keep default error message.
      }

      throw new Error(message);
    }

    const details = await response.json();

    if (!details || typeof details !== "object") {
      throw new Error("The server returned invalid order details.");
    }

    return { ...order, ...details };
  }, [navigate]);

  /* CUSTOMER DETAILS MODAL */

  const openCustomerDetails = async (order) => {
    try {
      setError("");
      setCustomerDetails(null);
      setCustomerDetailsLoading(true);
      setCustomerModalOpen(true);

      const details = await fetchOrderDetails(order);

      if (details) {
        setCustomerDetails(details);
      }
    } catch (err) {
      console.error("Customer details error:", err);
      setCustomerModalOpen(false);
      setError(err?.message || "Unable to load customer details.");
    } finally {
      setCustomerDetailsLoading(false);
    }
  };

  /* DELIVERY TRACKING MODAL */

  const openDeliveryDetails = async (order) => {
    try {
      setError("");
      setDeliveryDetails(null);
      setDeliveryDetailsLoading(true);
      setDeliveryModalOpen(true);

      const details = await fetchOrderDetails(order);

      if (details) {
        setDeliveryDetails(details);
      }
    } catch (err) {
      console.error("Delivery details error:", err);
      setDeliveryModalOpen(false);
      setError(
        err?.message || "Unable to load delivery partner details."
      );
    } finally {
      setDeliveryDetailsLoading(false);
    }
  };

  /* AUTOMATIC TRACKING STATUS REFRESH */

  useEffect(() => {
    if (!deliveryModalOpen || !deliveryDetails) {
      return;
    }

    const orderId = getOrderId(deliveryDetails);

    if (orderId == null) {
      return;
    }

    let requestInProgress = false;

    const refreshTracking = async () => {
      if (requestInProgress) return;

      if (document.visibilityState === "hidden") {
        return;
      }

      requestInProgress = true;

      try {
        const latestDetails = await fetchOrderDetails(deliveryDetails);

        if (!latestDetails) return;

        setDeliveryDetails(latestDetails);

        setOrders((previousOrders) =>
          previousOrders.map((order) =>
            String(getOrderId(order)) === String(orderId)
              ? {
                  ...order,
                  status: latestDetails.status,
                }
              : order
          )
        );
      } catch (err) {
        console.error(
          "Automatic tracking refresh failed:",
          err
        );
      } finally {
        requestInProgress = false;
      }
    };

    const intervalId = window.setInterval(
      refreshTracking,
      5000
    );

    return () => {
      window.clearInterval(intervalId);
    };
  }, [
    deliveryModalOpen,
    deliveryDetails?.orderId,
    deliveryDetails?.id,
    fetchOrderDetails,
  ]);

  /* UPDATE ORDER STATUS */

  const handleStatusChange = async (orderId, newStatus) => {
    if (orderId == null) return;

    const token = getToken();

    if (!token) {
      navigate("/restaurant/login");
      return;
    }

    const currentOrder = orders.find(
      (order) =>
        String(getOrderId(order)) === String(orderId)
    );

    const currentStatus = normalizeStatus(currentOrder?.status);

    if (
      [
        "OUT_FOR_DELIVERY",
        "PICKED_UP",
        "ON_THE_WAY",
        "DELIVERED",
      ].includes(currentStatus)
    ) {
      setError(
        "This order is now controlled by the delivery partner."
      );
      return;
    }

    if (newStatus === "DELIVERED") {
      setError("Restaurant cannot mark an order as delivered.");
      return;
    }

    if (
      newStatus === "CANCELLED" &&
      !window.confirm(
        "Are you sure you want to reject/cancel this order?"
      )
    ) {
      return;
    }

    try {
      setUpdatingOrderId(orderId);
      setError("");
      setSuccess("");

      const response = await fetch(
        `${API_BASE_URL}/api/restaurant-owners/orders/${orderId}/status`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ status: newStatus }),
        }
      );

      if (response.status === 401 || response.status === 403) {
        localStorage.removeItem("restaurantOwnerToken");
        sessionStorage.removeItem("restaurantOwnerToken");
        navigate("/restaurant/login");
        return;
      }

      if (!response.ok) {
        let message = `Failed to update order (${response.status})`;

        try {
          const errorData = await response.json();
          message =
            errorData?.message ||
            errorData?.error ||
            message;
        } catch {
          // Ignore invalid error JSON.
        }

        throw new Error(message);
      }

      if (newStatus === "PREPARING") {
        setSuccess(
          `Order #${orderId} accepted. Food preparation has started.`
        );
      } else if (newStatus === "OUT_FOR_DELIVERY") {
        setSuccess(
          `Order #${orderId} is now out for delivery.`
        );
      } else if (newStatus === "CANCELLED") {
        setSuccess(
          `Order #${orderId} has been rejected or cancelled.`
        );
      } else {
        setSuccess(
          `Order #${orderId} status updated successfully.`
        );
      }

      setOrders((previousOrders) =>
        previousOrders.map((order) =>
          String(getOrderId(order)) === String(orderId)
            ? { ...order, status: newStatus }
            : order
        )
      );

      await fetchOrders();
    } catch (err) {
      console.error("Order status update failed:", err);
      setError(
        err?.message || "Unable to update order status."
      );
    } finally {
      setUpdatingOrderId(null);
    }
  };

  /* ORDER ACTION BUTTONS */

  const renderActionCell = (order) => {
    const orderId = getOrderId(order);
    const status = normalizeStatus(order?.status);

    const isUpdating =
      String(updatingOrderId) === String(orderId);

    const newOrder = isActionableNewOrder(order);
    const paymentPending = isPaymentPending(status);
    const preparing = status === "PREPARING";

    const deliveryControlled = [
      "OUT_FOR_DELIVERY",
      "PICKED_UP",
      "ON_THE_WAY",
    ].includes(status);

    const finalStatus = [
      "DELIVERED",
      "CANCELLED",
    ].includes(status);

    if (orderId == null) {
      return <span className="text-muted">No order ID</span>;
    }

    if (newOrder) {
      return (
        <div className="restaurant-action-buttons">
          <button
            type="button"
            className="btn-accept-order"
            disabled={isUpdating}
            onClick={() =>
              handleStatusChange(orderId, "PREPARING")
            }
          >
            {isUpdating ? "Accepting..." : "✓ Accept Order"}
          </button>

          <button
            type="button"
            className="btn-reject-order"
            disabled={isUpdating}
            onClick={() =>
              handleStatusChange(orderId, "CANCELLED")
            }
          >
            {isUpdating ? "Updating..." : "✕ Reject Order"}
          </button>
        </div>
      );
    }

    if (paymentPending) {
      return (
        <div className="payment-pending-box">
          <span className="badge bg-warning text-dark">
            Awaiting Payment
          </span>

          <small>
            Restaurant action is unavailable until online payment
            is completed.
          </small>
        </div>
      );
    }

    if (preparing) {
      return (
        <div className="status-action-area">
          <select
            className="status-select"
            value=""
            disabled={isUpdating}
            onChange={(event) => {
              if (event.target.value) {
                handleStatusChange(
                  orderId,
                  event.target.value
                );
              }
            }}
          >
            <option value="">
              {isUpdating ? "Updating..." : "Update Status"}
            </option>

            {STATUS_OPTIONS.PREPARING.map((option) => (
              <option
                key={option.value}
                value={option.value}
              >
                {option.label}
              </option>
            ))}
          </select>
        </div>
      );
    }

    if (deliveryControlled) {
      return (
        <div className="delivery-controlled-box">
          <span className="delivery-control-badge">
            Delivery Partner
          </span>

          <small>
            Delivery partner is handling this order.
          </small>
        </div>
      );
    }

    if (finalStatus) {
      return (
        <span className="final-status-text">
          {status === "DELIVERED" ? "Completed" : "Cancelled"}
        </span>
      );
    }

    return (
      <span className="text-muted">
        No action available
      </span>
    );
  };

  return (
    <div className="manage-orders-page">
      <style>{`
        .manage-orders-page {
          min-height: 100vh;
          background: #f7f5fb;
          color: #222;
          font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        }

        .restaurant-navbar {
          background: linear-gradient(135deg, ${DARK}, ${PURPLE});
          color: white;
          padding: 16px 28px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          position: sticky;
          top: 0;
          z-index: 100;
          box-shadow: 0 4px 18px rgba(53, 16, 120, 0.25);
        }

        .brand {
          color: white;
          text-decoration: none;
          font-size: 22px;
          font-weight: 800;
          white-space: nowrap;
        }

        .nav-links {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
        }

        .nav-links button {
          border: none;
          background: transparent;
          color: white;
          padding: 9px 13px;
          border-radius: 8px;
          cursor: pointer;
          font-size: 14px;
          font-weight: 600;
        }

        .nav-links button:hover {
          background: rgba(255, 255, 255, 0.14);
        }

        .page-container {
          width: 100%;
          max-width: 1700px;
          margin: 0 auto;
          padding: 28px;
        }

        .page-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 20px;
          margin-bottom: 24px;
        }

        .page-header h1 {
          margin: 0;
          color: ${DARK};
          font-size: 30px;
        }

        .page-header p {
          margin: 7px 0 0;
          color: #666;
        }

        .refresh-btn {
          border: 1px solid ${PURPLE};
          background: white;
          color: ${PURPLE};
          border-radius: 9px;
          padding: 10px 16px;
          font-weight: 700;
          cursor: pointer;
        }

        .refresh-btn:hover {
          background: ${PURPLE};
          color: white;
        }

        .refresh-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .alert {
          padding: 13px 16px;
          border-radius: 9px;
          margin-bottom: 18px;
          font-weight: 600;
        }

        .alert-error {
          background: #fdecec;
          color: #9d1c1c;
          border: 1px solid #f2bcbc;
        }

        .alert-success {
          background: #ecf9ef;
          color: #176b2d;
          border: 1px solid #b9e3c3;
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(6, minmax(140px, 1fr));
          gap: 14px;
          margin-bottom: 24px;
        }

        .stat-card {
          background: white;
          border-radius: 12px;
          padding: 18px;
          border: 1px solid #e9e3f2;
          box-shadow: 0 4px 14px rgba(53, 16, 120, 0.06);
        }

        .stat-label {
          color: #777;
          font-size: 13px;
          font-weight: 600;
          margin-bottom: 8px;
        }

        .stat-value {
          color: ${DARK};
          font-size: 26px;
          font-weight: 800;
        }

        .filters-card {
          background: white;
          border-radius: 12px;
          padding: 18px;
          border: 1px solid #e9e3f2;
          margin-bottom: 20px;
        }

        .filters-grid {
          display: grid;
          grid-template-columns: minmax(280px, 1.2fr) minmax(240px, 1fr);
          gap: 20px;
        }

        .filter-group label {
          display: block;
          font-size: 14px;
          font-weight: 700;
          color: #333;
          margin-bottom: 8px;
        }

        .filter-input,
        .filter-select {
          width: 100%;
          min-height: 48px;
          border: 1px solid #d8d8df;
          border-radius: 9px;
          padding: 10px 13px;
          font-size: 16px;
          outline: none;
          background: white;
        }

        .filter-input:focus,
        .filter-select:focus {
          border-color: ${PURPLE};
          box-shadow: 0 0 0 3px rgba(100, 27, 194, 0.10);
        }

        .table-card {
          background: white;
          border-radius: 12px;
          border: 1px solid #e9e3f2;
          overflow: hidden;
          box-shadow: 0 4px 14px rgba(53, 16, 120, 0.05);
        }

        .table-wrapper {
          width: 100%;
          overflow-x: auto;
        }

        .manage-orders-page table {
          width: 100%;
          min-width: 1250px;
          border-collapse: collapse;
        }

        .manage-orders-page thead th {
          background: #f7f7f9;
          color: #111;
          font-size: 15px;
          font-weight: 800;
          padding: 16px 14px;
          border-bottom: 1px solid #dddde5;
          text-align: left;
          white-space: nowrap;
        }

        .manage-orders-page tbody td {
          padding: 16px 14px;
          border-bottom: 1px solid #ececf0;
          vertical-align: top;
          font-size: 14px;
        }

        .manage-orders-page tbody tr:hover {
          background: #fcfbff;
        }

        .order-id {
          color: ${DARK};
          font-weight: 800;
        }

        .food-list {
          display: flex;
          flex-direction: column;
          gap: 7px;
          min-width: 180px;
        }

        .food-name {
          font-weight: 700;
          color: #222;
        }

        .food-qty {
          color: #666;
        }

        .amount {
          font-weight: 800;
          white-space: nowrap;
        }

        .discount {
          color: #198754;
          font-weight: 700;
          white-space: nowrap;
        }

        .payment-method {
          font-weight: 800;
          color: ${DARK};
        }

        .payment-status {
          color: #777;
          margin-top: 4px;
          font-size: 13px;
        }

        .status-badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 7px 11px;
          border-radius: 999px;
          font-size: 12px;
          font-weight: 800;
          white-space: nowrap;
        }

        .status-new { background: #e9ddff; color: ${DARK}; }
        .status-pending { background: #fff0b8; color: #7a5a00; }
        .status-paid { background: #dff7e5; color: #176b2d; }
        .status-preparing { background: #e3efff; color: #12569b; }
        .status-out { background: #efe2ff; color: #64259d; }
        .status-delivery { background: #e5f4ff; color: #176a91; }
        .status-delivered { background: #dff7e5; color: #176b2d; }
        .status-cancelled { background: #fde3e3; color: #a51e1e; }
        .status-default { background: #eeeeee; color: #555; }

        .restaurant-action-buttons {
          display: flex;
          flex-direction: column;
          gap: 8px;
          min-width: 145px;
        }

        .restaurant-action-buttons button {
          border: none;
          border-radius: 8px;
          padding: 9px 12px;
          font-weight: 800;
          cursor: pointer;
          white-space: nowrap;
        }

        .restaurant-action-buttons button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .btn-accept-order { background: #198754; color: white; }
        .btn-accept-order:hover:not(:disabled) { background: #157347; }
        .btn-reject-order { background: #dc3545; color: white; }
        .btn-reject-order:hover:not(:disabled) { background: #bb2d3b; }

        .payment-pending-box {
          min-width: 180px;
          display: flex;
          flex-direction: column;
          gap: 7px;
        }

        .payment-pending-box small {
          color: #777;
          line-height: 1.4;
        }

        .status-action-area { min-width: 150px; }

        .status-select {
          width: 100%;
          min-height: 40px;
          border: 1px solid #d4d4dc;
          border-radius: 8px;
          padding: 7px 9px;
          font-weight: 700;
          cursor: pointer;
          background: white;
        }

        .status-select:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .delivery-controlled-box {
          min-width: 165px;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .delivery-control-badge {
          display: inline-block;
          width: fit-content;
          background: #eee7ff;
          color: ${DARK};
          padding: 6px 9px;
          border-radius: 7px;
          font-size: 12px;
          font-weight: 800;
        }

        .delivery-controlled-box small {
          color: #777;
          line-height: 1.4;
        }

        .final-status-text {
          color: #666;
          font-weight: 700;
        }

        .view-btn {
          background: white;
          border: 1px solid ${PURPLE};
          color: ${PURPLE};
          border-radius: 7px;
          padding: 8px 13px;
          font-weight: 700;
          cursor: pointer;
        }

        .view-btn:hover {
          background: ${PURPLE};
          color: white;
        }

        .view-btn.delivery {
          border-color: #198754;
          color: #198754;
          white-space: nowrap;
        }

        .view-btn.delivery:hover {
          background: #198754;
          color: white;
        }

        .empty-state {
          text-align: center;
          padding: 55px 20px;
          color: #777;
        }

        .loading-state {
          text-align: center;
          padding: 55px 20px;
          color: ${DARK};
          font-weight: 700;
        }

        /* MODAL STYLES */

        .order-modal-overlay {
          position: fixed !important;
          inset: 0 !important;
          background: rgba(0, 0, 0, 0.68) !important;
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
          padding: 20px !important;
          z-index: 99999 !important;
          opacity: 1 !important;
          visibility: visible !important;
        }

        .order-details-modal {
          display: block !important;
          position: relative !important;
          width: 100% !important;
          max-width: 650px !important;
          max-height: 90vh !important;
          overflow-y: auto !important;
          background: #fff !important;
          color: #222 !important;
          border-radius: 14px !important;
          opacity: 1 !important;
          visibility: visible !important;
          transform: none !important;
          box-shadow: 0 20px 70px rgba(0, 0, 0, 0.35) !important;
        }

        .order-details-modal-header {
          padding: 18px 20px;
          border-bottom: 1px solid #eee;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          background: #fff;
          position: sticky;
          top: 0;
          z-index: 2;
        }

        .order-details-modal-header h2 {
          margin: 0;
          color: ${DARK};
          font-size: 21px;
        }

        .order-details-modal-body {
          padding: 20px;
          background: #fff;
          color: #222;
        }

        .order-details-modal-footer {
          padding: 16px 20px;
          border-top: 1px solid #eee;
          display: flex;
          justify-content: flex-end;
          background: #fff;
        }

        .order-details-modal .detail-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 15px;
        }

        .order-details-modal .detail-item {
          background: #f8f7fb;
          border-radius: 9px;
          padding: 13px;
          min-width: 0;
        }

        .order-details-modal .detail-label {
          font-size: 12px;
          color: #777;
          font-weight: 700;
          margin-bottom: 6px;
        }

        .order-details-modal .detail-value {
          color: #222;
          font-weight: 700;
          overflow-wrap: anywhere;
          word-break: break-word;
        }

        .bill-section {
          margin-bottom: 20px;
          border: 1px solid #e9e3f2;
          border-radius: 11px;
          overflow: hidden;
          background: #fff;
        }

        .bill-section-title {
          margin: 0;
          padding: 12px 15px;
          color: ${DARK};
          background: #f5f0fc;
          border-bottom: 1px solid #e9e3f2;
          font-size: 15px;
          font-weight: 800;
        }

        .bill-section-content {
          padding: 14px;
        }

        .order-items-table-wrap {
          width: 100%;
          overflow-x: auto;
        }

        .order-details-modal .order-items-table {
          width: 100%;
          min-width: 440px;
          border-collapse: collapse;
        }

        .order-details-modal .order-items-table th,
        .order-details-modal .order-items-table td {
          padding: 11px 9px;
          border-bottom: 1px solid #eeeaf4;
          text-align: left;
          font-size: 13px;
        }

        .order-details-modal .order-items-table th {
          color: ${DARK};
          background: #faf8fd;
          font-weight: 800;
          white-space: nowrap;
        }

        .order-details-modal .order-items-table td:last-child,
        .order-details-modal .order-items-table th:last-child {
          text-align: right;
          white-space: nowrap;
        }

        .bill-summary {
          max-width: 430px;
          margin-left: auto;
        }

        .bill-row {
          display: flex;
          justify-content: space-between;
          gap: 16px;
          padding: 8px 0;
          color: #555;
          font-size: 14px;
        }

        .bill-row strong {
          color: #222;
          text-align: right;
          white-space: nowrap;
        }

        .bill-grand-total {
          margin-top: 7px;
          padding-top: 13px;
          border-top: 2px solid #ded2ef;
          color: ${DARK};
          font-size: 17px;
          font-weight: 900;
        }

        .address-detail {
          color: #333;
          line-height: 1.7;
          overflow-wrap: anywhere;
        }

        .payment-info-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }

        .bill-note {
          margin: 10px 0 0;
          color: #777;
          font-size: 12px;
          line-height: 1.5;
        }

        .order-details-modal .modal-close {
          border: none;
          background: transparent;
          font-size: 27px;
          cursor: pointer;
          color: #555;
          line-height: 1;
        }

        .order-details-modal .modal-close:hover {
          color: ${PURPLE};
        }

        .order-details-modal .close-btn {
          border: none;
          background: ${PURPLE};
          color: white;
          border-radius: 8px;
          padding: 10px 17px;
          font-weight: 800;
          cursor: pointer;
        }

        .order-details-modal .close-btn:hover {
          background: ${DARK};
        }

        .modal-loading {
          text-align: center;
          padding: 35px 15px;
          color: ${DARK};
          font-weight: 700;
        }

        .text-muted {
          color: #777;
          font-weight: 600;
        }

        .badge {
          display: inline-block;
          width: fit-content;
          padding: 6px 9px;
          border-radius: 6px;
          font-size: 12px;
          font-weight: 800;
        }

        .bg-warning { background: #ffc107; }
        .text-dark { color: #212529; }

        /* DELIVERY TRACKING TIMELINE */

        .tracking-section {
          margin-bottom: 20px;
          padding: 18px;
          background: #faf8fd;
          border: 1px solid #e9e3f2;
          border-radius: 11px;
        }

        .tracking-heading {
          color: ${DARK};
          font-size: 17px;
          font-weight: 800;
          margin: 0 0 18px;
        }

        .tracking-current-status {
          display: inline-block;
          margin-bottom: 18px;
          padding: 8px 12px;
          border-radius: 8px;
          color: ${DARK};
          background: #eee7ff;
          font-weight: 800;
          font-size: 13px;
        }

        .tracking-step {
          display: flex;
          gap: 13px;
          position: relative;
          padding-bottom: 22px;
        }

        .tracking-step:last-child {
          padding-bottom: 0;
        }

        .tracking-indicator {
          width: 28px;
          height: 28px;
          min-width: 28px;
          border-radius: 50%;
          border: 2px solid #ccc;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #999;
          background: white;
          font-size: 13px;
          font-weight: 800;
          z-index: 1;
        }

        .tracking-step.completed .tracking-indicator {
          background: #198754;
          border-color: #198754;
          color: white;
        }

        .tracking-step.current .tracking-indicator {
          background: ${PURPLE};
          border-color: ${PURPLE};
          color: white;
          box-shadow: 0 0 0 4px rgba(100, 27, 194, 0.12);
        }

        .tracking-step:not(:last-child)::after {
          content: "";
          position: absolute;
          left: 13px;
          top: 28px;
          height: calc(100% - 28px);
          width: 2px;
          background: #ddd;
        }

        .tracking-step.completed:not(:last-child)::after {
          background: #198754;
        }

        .tracking-step-content {
          padding-top: 3px;
        }

        .tracking-step-title {
          font-weight: 800;
          color: #333;
          margin-bottom: 4px;
        }

        .tracking-step-description {
          color: #777;
          font-size: 13px;
          line-height: 1.5;
        }

        .tracking-waiting {
          background: #fff5df;
          color: #795500;
          border-radius: 9px;
          padding: 13px;
          line-height: 1.6;
          font-weight: 600;
        }

        .tracking-cancelled {
          background: #fdecec;
          color: #9d1c1c;
          border-radius: 9px;
          padding: 13px;
          font-weight: 700;
        }

        .tracking-refresh-note {
          margin: 16px 0 0;
          color: #777;
          font-size: 12px;
          line-height: 1.5;
        }

        @media (max-width: 1100px) {
          .stats-grid {
            grid-template-columns: repeat(3, minmax(140px, 1fr));
          }
        }

        @media (max-width: 800px) {
          .restaurant-navbar {
            padding: 14px 16px;
            flex-direction: column;
            align-items: flex-start;
          }

          .nav-links {
            width: 100%;
          }

          .page-container {
            padding: 18px 14px;
          }

          .page-header {
            flex-direction: column;
            align-items: flex-start;
          }

          .filters-grid {
            grid-template-columns: 1fr;
          }

          .stats-grid {
            grid-template-columns: repeat(2, minmax(120px, 1fr));
          }

          .order-details-modal .detail-grid {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 500px) {
          .stats-grid {
            grid-template-columns: 1fr;
          }

          .page-header h1 {
            font-size: 24px;
          }

          .brand {
            font-size: 19px;
          }

          .nav-links {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            width: 100%;
          }

          .nav-links button {
            width: 100%;
          }

          .order-modal-overlay {
            padding: 10px !important;
          }

          .order-details-modal {
            max-height: 95vh !important;
          }
        }
      `}</style>

      {/* NAVBAR */}

      <nav className="restaurant-navbar">
        <button
          className="brand"
          onClick={() => navigate("/restaurant/dashboard")}
          style={{
            border: "none",
            background: "transparent",
            cursor: "pointer",
          }}
        >
         ♨️ Food Xpress
        </button>

        <div className="nav-links">
          <button
            onClick={() => navigate("/restaurant/dashboard")}
          >
            Back To Dashboard
          </button>
        </div>
      </nav>

      {/* MAIN PAGE */}

      <main className="page-container">
        <div className="page-header">
          <div>
            <h1>Manage Orders</h1>
            <p>
              Accept customer orders, prepare food, and send ready
              orders to the delivery partner.
            </p>
          </div>

          <button
            className="refresh-btn"
            onClick={fetchOrders}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "↻ Refresh Orders"}
          </button>
        </div>

        {error && (
          <div className="alert alert-error">{error}</div>
        )}

        {success && (
          <div className="alert alert-success">{success}</div>
        )}

        {/* STATISTICS */}

        <section className="stats-grid">
          {[
            ["Total Orders", statistics.total],
            ["New Orders", statistics.newOrders],
            ["Preparing", statistics.preparing],
            ["Out for Delivery", statistics.outForDelivery],
            ["Delivered", statistics.delivered],
            ["Cancelled", statistics.cancelled],
          ].map(([label, value]) => (
            <div className="stat-card" key={label}>
              <div className="stat-label">{label}</div>
              <div className="stat-value">{value}</div>
            </div>
          ))}
        </section>

        {/* FILTERS */}

        <section className="filters-card">
          <div className="filters-grid">
            <div className="filter-group">
              <label>Search Orders</label>

              <input
                type="text"
                className="filter-input"
                placeholder="Search by order ID or food name..."
                value={searchTerm}
                onChange={(event) =>
                  setSearchTerm(event.target.value)
                }
              />
            </div>

            <div className="filter-group">
              <label>Filter by status</label>

              <select
                className="filter-select"
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value)
                }
              >
                {FILTER_OPTIONS.map((option) => (
                  <option
                    key={option.value}
                    value={option.value}
                  >
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* ORDERS TABLE */}

        <section className="table-card">
          {loading ? (
            <div className="loading-state">
              Loading restaurant orders...
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="empty-state">
              <h3>No orders found</h3>
              <p>
                There are no orders matching your current search
                or filter.
              </p>
            </div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Order Date</th>
                    <th>Food Items</th>
                    <th>Subtotal</th>
                    <th>Discount</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Payment</th>
                    <th>Customer Details</th>
                    <th>Delivery Partner</th>
                    <th>Order Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredOrders.map((order, index) => {
                    const orderId = getOrderId(order);
                    const status = normalizeStatus(order?.status);
                    const items = getItems(order);

                    return (
                      <tr key={orderId ?? `order-row-${index}`}>
                        <td>
                          <span className="order-id">
                            #{orderId ?? "N/A"}
                          </span>
                        </td>

                        <td>
                          {formatDate(getCreatedAt(order))}
                        </td>

                        <td>
                          <div className="food-list">
                            {items.length > 0 ? (
                              items.map((item, itemIndex) => (
                                <div key={item?.id ?? itemIndex}>
                                  <div className="food-name">
                                    {getFoodName(item)}
                                  </div>

                                  <div className="food-qty">
                                    Qty: {getQuantity(item)} × ₹
                                    {getItemPrice(item).toFixed(2)}
                                  </div>
                                </div>
                              ))
                            ) : (
                              <span>No food items</span>
                            )}
                          </div>
                        </td>

                        <td>
                          <span className="amount">
                            ₹{getSubtotal(order).toFixed(2)}
                          </span>
                        </td>

                        <td>
                          <span className="discount">
                            ₹{getDiscount(order).toFixed(2)}
                          </span>
                        </td>

                        <td>
                          <span className="amount">
                            ₹{getTotal(order).toFixed(2)}
                          </span>
                        </td>

                        <td>
                          <span
                            className={`status-badge ${getStatusClass(status)}`}
                          >
                            {formatOrderStatus(order)}
                          </span>
                        </td>

                        <td>
                          <div className="payment-method">
                            {String(
                              getPaymentMethod(order)
                            ).toUpperCase()}
                          </div>

                          <div className="payment-status">
                            {String(
                              getPaymentStatus(order)
                            ).toUpperCase()}
                          </div>
                        </td>

                        <td>
                          <button
                            type="button"
                            className="view-btn"
                            onClick={() =>
                              openCustomerDetails(order)
                            }
                          >
                            View
                          </button>
                        </td>

                        <td>
                          <button
                            type="button"
                            className="view-btn delivery"
                            onClick={() =>
                              openDeliveryDetails(order)
                            }
                          >
                            Track Delivery
                          </button>
                        </td>

                        <td>
                          {renderActionCell(order)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {/* CUSTOMER BILL DETAILS MODAL */}

      {customerModalOpen && (
        <div
          className="order-modal-overlay"
          onClick={() => setCustomerModalOpen(false)}
        >
          <div
            className="order-details-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-details-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="order-details-modal-header">
              <h2 id="customer-details-title">
                Customer Order Bill
              </h2>

              <button
                type="button"
                className="modal-close"
                aria-label="Close customer bill"
                onClick={() => setCustomerModalOpen(false)}
              >
                ×
              </button>
            </div>

            <div className="order-details-modal-body">
              {customerDetailsLoading || !customerDetails ? (
                <div className="modal-loading">
                  Loading customer bill...
                </div>
              ) : (
                <>
                  <section className="bill-section">
                    <h3 className="bill-section-title">
                      Customer Information
                    </h3>

                    <div className="bill-section-content">
                      <div className="detail-grid">
                        <div className="detail-item">
                          <div className="detail-label">
                            Customer Name
                          </div>
                          <div className="detail-value">
                            {getCustomerName(customerDetails)}
                          </div>
                        </div>

                        <div className="detail-item">
                          <div className="detail-label">
                            Email
                          </div>
                          <div className="detail-value">
                            {getCustomerEmail(customerDetails)}
                          </div>
                        </div>

                        <div className="detail-item">
                          <div className="detail-label">
                            Phone
                          </div>
                          <div className="detail-value">
                            {getCustomerPhone(customerDetails)}
                          </div>
                        </div>

                        <div className="detail-item">
                          <div className="detail-label">
                            Order ID
                          </div>
                          <div className="detail-value">
                            #{getOrderId(customerDetails) ?? "Not available"}
                          </div>
                        </div>
                      </div>
                    </div>
                  </section>

                  <section className="bill-section">
                    <h3 className="bill-section-title">
                      Full Delivery Address
                    </h3>

                    <div className="bill-section-content">
                      <div className="address-detail">
                        {getDeliveryAddress(customerDetails)}
                      </div>
                    </div>
                  </section>

                  <section className="bill-section">
                    <h3 className="bill-section-title">
                      Food Items
                    </h3>

                    <div className="bill-section-content">
                      <div className="order-items-table-wrap">
                        <table className="order-items-table">
                          <thead>
                            <tr>
                              <th>Food Name</th>
                              <th>Quantity</th>
                              <th>Unit Price</th>
                              <th>Item Total</th>
                            </tr>
                          </thead>

                          <tbody>
                            {getItems(customerDetails).length > 0 ? (
                              getItems(customerDetails).map(
                                (item, index) => (
                                  <tr key={item?.id ?? index}>
                                    <td>{getFoodName(item)}</td>
                                    <td>{getQuantity(item)}</td>
                                    <td>
                                      {formatCurrency(
                                        getItemPrice(item)
                                      )}
                                    </td>
                                    <td>
                                      {formatCurrency(
                                        getItemTotal(item)
                                      )}
                                    </td>
                                  </tr>
                                )
                              )
                            ) : (
                              <tr>
                                <td colSpan="4">
                                  No food item details were returned
                                  by the server.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </section>

                  <section className="bill-section">
                    <h3 className="bill-section-title">
                      Bill Summary
                    </h3>

                    <div className="bill-section-content">
                      <div className="bill-summary">
                        <div className="bill-row">
                          <span>Subtotal</span>
                          <strong>
                            {formatCurrency(
                              getSubtotal(customerDetails)
                            )}
                          </strong>
                        </div>

                        <div className="bill-row">
                          <span>Discount</span>
                          <strong>
                            {formatCurrency(
                              getDiscount(customerDetails)
                            )}
                          </strong>
                        </div>

                        <div className="bill-row">
                          <span>GST / Tax</span>
                          <strong>
                            {formatCurrency(
                              getGst(customerDetails)
                            )}
                          </strong>
                        </div>

                        <div className="bill-row">
                          <span>Delivery Fee</span>
                          <strong>
                            {formatCurrency(
                              getDeliveryFee(customerDetails)
                            )}
                          </strong>
                        </div>

                        <div className="bill-row bill-grand-total">
                          <span>Grand Total</span>
                          <strong>
                            {formatCurrency(
                              getGrandTotal(customerDetails)
                            )}
                          </strong>
                        </div>
                      </div>

                      <p className="bill-note">
                        GST and delivery fee show “Not available”
                        when those values are not supplied by the backend.
                      </p>
                    </div>
                  </section>

                  <section className="bill-section">
                    <h3 className="bill-section-title">
                      Payment Information
                    </h3>

                    <div className="bill-section-content">
                      <div className="payment-info-grid">
                        <div className="detail-item">
                          <div className="detail-label">
                            Payment Method
                          </div>
                          <div className="detail-value">
                            {String(
                              getPaymentMethod(customerDetails)
                            ).toUpperCase()}
                          </div>
                        </div>

                        <div className="detail-item">
                          <div className="detail-label">
                            Payment Status
                          </div>
                          <div className="detail-value">
                            {String(
                              getPaymentStatus(customerDetails)
                            ).toUpperCase()}
                          </div>
                        </div>
                      </div>
                    </div>
                  </section>
                </>
              )}
            </div>

            <div className="order-details-modal-footer">
              <button
                type="button"
                className="close-btn"
                onClick={() => setCustomerModalOpen(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELIVERY TRACKING AND PARTNER DETAILS MODAL */}

      {deliveryModalOpen && (
        <div
          className="order-modal-overlay"
          onClick={() => setDeliveryModalOpen(false)}
        >
          <div
            className="order-details-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delivery-details-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="order-details-modal-header">
              <h2 id="delivery-details-title">
                Delivery Tracking
              </h2>

              <button
                type="button"
                className="modal-close"
                aria-label="Close delivery tracking"
                onClick={() => setDeliveryModalOpen(false)}
              >
                ×
              </button>
            </div>

            <div className="order-details-modal-body">
              {deliveryDetailsLoading || !deliveryDetails ? (
                <div className="modal-loading">
                  Loading delivery tracking...
                </div>
              ) : (
                <>
                  {/* TRACKING TIMELINE */}

                  <section className="tracking-section">
                    <h3 className="tracking-heading">
                      Order Delivery Progress
                    </h3>

                    {normalizeStatus(deliveryDetails.status) ===
                    "CANCELLED" ? (
                      <div className="tracking-cancelled">
                        This order has been cancelled.
                      </div>
                    ) : !hasAssignedDeliveryPartner(deliveryDetails) ? (
                      <div className="tracking-waiting">
                        Waiting for a delivery partner to accept
                        this order. Tracking progress will appear
                        once a partner is assigned.
                      </div>
                    ) : (
                      <>
                        <div className="tracking-current-status">
                          Current Status:{" "}
                          {formatOrderStatus(deliveryDetails)}
                        </div>

                        {TRACKING_STEPS.map((step, index) => {
                          const progress = getTrackingProgress(
                            deliveryDetails.status
                          );

                          const completed = progress >= index;
                          const current = progress === index;

                          return (
                            <div
                              key={step.status}
                              className={`tracking-step ${
                                completed ? "completed" : ""
                              } ${current ? "current" : ""}`}
                            >
                              <div className="tracking-indicator">
                                {completed ? "✓" : index + 1}
                              </div>

                              <div className="tracking-step-content">
                                <div className="tracking-step-title">
                                  {step.title}
                                  {current ? " (Current)" : ""}
                                </div>

                                <div className="tracking-step-description">
                                  {step.description}
                                </div>
                              </div>
                            </div>
                          );
                        })}

                        {getTrackingProgress(
                          deliveryDetails.status
                        ) === -1 && (
                          <div className="tracking-waiting">
                            The delivery partner is assigned.
                            Waiting for the delivery status to update.
                          </div>
                        )}
                      </>
                    )}

                    <p className="tracking-refresh-note">
                      <strong>Automatic updates:</strong> This
                      tracking information refreshes every 5 seconds
                      while this popup is open.
                      <br />
                      GPS location tracking will be added when
                      delivery partner location sharing is implemented.
                    </p>
                  </section>

                  {/* DELIVERY PARTNER INFORMATION */}

                  <section className="bill-section">
                    <h3 className="bill-section-title">
                      Delivery Partner Information
                    </h3>

                    <div className="bill-section-content">
                      <div className="detail-grid">
                        <div className="detail-item">
                          <div className="detail-label">
                            Partner Name
                          </div>
                          <div className="detail-value">
                            {getDeliveryPartnerName(deliveryDetails)}
                          </div>
                        </div>

                        <div className="detail-item">
                          <div className="detail-label">
                            Partner ID
                          </div>
                          <div className="detail-value">
                            {getDeliveryPartnerId(deliveryDetails)}
                          </div>
                        </div>

                        <div className="detail-item">
                          <div className="detail-label">
                            Phone Number
                          </div>
                          <div className="detail-value">
                            {getDeliveryPartnerPhone(deliveryDetails)}
                          </div>
                        </div>

                        <div className="detail-item">
                          <div className="detail-label">
                            Email
                          </div>
                          <div className="detail-value">
                            {getDeliveryPartnerEmail(deliveryDetails)}
                          </div>
                        </div>

                        <div className="detail-item">
                          <div className="detail-label">
                            Vehicle Type
                          </div>
                          <div className="detail-value">
                            {getDeliveryPartnerVehicle(deliveryDetails)}
                          </div>
                        </div>

                        <div className="detail-item">
                          <div className="detail-label">
                            Vehicle Number
                          </div>
                          <div className="detail-value">
                            {getDeliveryPartnerVehicleNumber(deliveryDetails)}
                          </div>
                        </div>

                        <div className="detail-item">
                          <div className="detail-label">
                            Order ID
                          </div>
                          <div className="detail-value">
                            #{getOrderId(deliveryDetails) ?? "Not available"}
                          </div>
                        </div>

                        <div className="detail-item">
                          <div className="detail-label">
                            Order Status
                          </div>
                          <div className="detail-value">
                            {formatOrderStatus(deliveryDetails)}
                          </div>
                        </div>
                      </div>

                      {!hasAssignedDeliveryPartner(deliveryDetails) && (
                        <p
                          style={{
                            marginTop: 16,
                            padding: 12,
                            borderRadius: 8,
                            background: "#fff5df",
                            color: "#795500",
                            fontWeight: 600,
                            lineHeight: 1.6,
                          }}
                        >
                          No delivery partner has been assigned to
                          this order yet. Partner details will appear
                          after a delivery partner accepts the order.
                        </p>
                      )}
                    </div>
                  </section>
                </>
              )}
            </div>

            <div className="order-details-modal-footer">
              <button
                type="button"
                className="close-btn"
                onClick={() => setDeliveryModalOpen(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
