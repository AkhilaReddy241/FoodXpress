
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";

const API_URL = import.meta.env.DEV
  ? "http://localhost:8080"
  : "https://foodxpress-fmpb.onrender.com";

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
const GOOGLE_MAPS_SCRIPT_ID = "foodxpress-google-maps";
const GOOGLE_MAP_ID = "FOOD_XPRESS_LOCATION_MAP";

const PURPLE = "#641bc2";
const DARK = "#351078";
const REFRESH_INTERVAL = 5000;

const NON_CANCELLABLE_STATUSES = [
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "PICKED_UP",
  "ON_THE_WAY",
  "DELIVERED",
  "CANCELLED",
  "REJECTED",
];

const ACTIVE_TRACKING_STATUSES = [
  "OUT_FOR_DELIVERY",
  "PICKED_UP",
  "ON_THE_WAY",
];

function normalizeStatus(status) {
  return String(status || "UNKNOWN")
    .trim()
    .toUpperCase()
    .replaceAll(" ", "_");
}

function parseResponse(response) {
  return response.text().then((text) => {
    if (!text) return {};

    try {
      return JSON.parse(text);
    } catch {
      return { message: text };
    }
  });
}

function getPaymentMethod(order) {
  return String(order?.paymentMethod || "RAZORPAY").toUpperCase();
}

function getPaymentStatus(order) {
  return String(order?.paymentStatus || "PENDING").toUpperCase();
}

function getRefundStatus(order) {
  return String(order?.refundStatus || "").toUpperCase();
}

function formatPrice(amount) {
  return `₹${Number(amount || 0).toFixed(2)}`;
}

function formatDate(date) {
  if (!date) return "Date unavailable";

  const parsed = new Date(date);

  return Number.isNaN(parsed.getTime())
    ? "Date unavailable"
    : parsed.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      });
}

function formatStatus(status) {
  const labels = {
    PLACED: "Order Placed",
    PENDING_PAYMENT: "Payment Pending",
    PENDING: "Payment Pending",
    PAID: "Payment Confirmed",
    PREPARING: "Preparing",
    OUT_FOR_DELIVERY: "Out for Delivery",
    PICKED_UP: "Picked Up",
    ON_THE_WAY: "On the Way",
    DELIVERED: "Delivered",
    CANCELLED: "Cancelled",
    REJECTED: "Rejected",
  };

  const normalized = normalizeStatus(status);

  return labels[normalized] || normalized.replaceAll("_", " ");
}

function getStatusColor(status) {
  switch (normalizeStatus(status)) {
    case "DELIVERED":
    case "PAID":
      return {
        background: "#dcfce7",
        color: "#15803d",
      };

    case "PREPARING":
      return {
        background: "#dbeafe",
        color: "#1d4ed8",
      };

    case "OUT_FOR_DELIVERY":
    case "PICKED_UP":
    case "ON_THE_WAY":
      return {
        background: "#ede9fe",
        color: DARK,
      };

    case "CANCELLED":
    case "REJECTED":
      return {
        background: "#f3f4f6",
        color: "#4b5563",
      };

    default:
      return {
        background: "#fef3c7",
        color: "#92400e",
      };
  }
}

/* ============================================================
   REFUND HELPERS
============================================================ */

function isRefunded(order) {
  const paymentStatus = getPaymentStatus(order);
  const refundStatus = getRefundStatus(order);

  return (
    paymentStatus === "REFUNDED" ||
    refundStatus === "PROCESSED"
  );
}

function isRefundPending(order) {
  const paymentStatus = getPaymentStatus(order);
  const refundStatus = getRefundStatus(order);

  return (
    paymentStatus === "REFUND_PENDING" ||
    refundStatus === "PENDING" ||
    refundStatus === "CREATED"
  );
}

function isRefundFailed(order) {
  const paymentStatus = getPaymentStatus(order);
  const refundStatus = getRefundStatus(order);

  return (
    paymentStatus === "REFUND_FAILED" ||
    refundStatus === "FAILED"
  );
}

function getRefundLabel(order) {
  if (isRefunded(order)) return "Refunded";
  if (isRefundFailed(order)) return "Refund Failed";
  if (isRefundPending(order)) return "Refund Pending";

  return null;
}

function getRefundBadgeStyle(order) {
  if (isRefunded(order)) {
    return {
      background: "#dcfce7",
      color: "#15803d",
    };
  }

  if (isRefundFailed(order)) {
    return {
      background: "#fee2e2",
      color: "#b91c1c",
    };
  }

  return {
    background: "#fef3c7",
    color: "#92400e",
  };
}

/* ============================================================
   PAYMENT HELPERS
============================================================ */

function getPaymentLabel(order) {
  const method = getPaymentMethod(order);
  const paymentStatus = getPaymentStatus(order);

  if (isRefunded(order)) return "Payment refunded";
  if (isRefundPending(order)) return "Refund pending";
  if (isRefundFailed(order)) return "Refund failed";

  if (paymentStatus === "PAID") {
    return method === "COD" ? "Cash collected" : "Paid";
  }

  if (method === "COD") {
    return "Pay when your order arrives";
  }

  return "Payment pending";
}

function getOrderId(order) {
  return order?.orderId ?? order?.id;
}

function getOrderItemId(item) {
  return item?.orderItemId ?? item?.id;
}

/* ============================================================
   ORDER TIMELINE
============================================================ */

function getOrderSteps(order) {
  const method = getPaymentMethod(order);
  const paymentStatus = getPaymentStatus(order);
  const status = normalizeStatus(order?.status);

  const steps = [
    {
      id: "PLACED",
      title: "Order Placed",
      description: "Your order was placed successfully.",
    },
  ];

  if (method !== "COD") {
    steps.push({
      id: "PAID",
      title: "Payment Confirmed",
      description:
        paymentStatus === "PAID"
          ? "Your online payment was received."
          : paymentStatus === "REFUNDED"
          ? "Your online payment was refunded."
          : paymentStatus === "REFUND_PENDING"
          ? "Your refund is being processed."
          : paymentStatus === "REFUND_FAILED"
          ? "Your payment was received, but the refund failed."
          : "Waiting for payment confirmation.",
    });
  }

  if (method === "COD") {
    steps.push({
      id: "CASH_COLLECTED",
      title: "Cash Collected",
      description:
        paymentStatus === "PAID"
          ? "Cash was collected successfully by the delivery partner."
          : "Pay the delivery partner when your order arrives.",
    });
  }

  steps.push(
    {
      id: "PREPARING",
      title: "Preparing",
      description: "The restaurant is preparing your food.",
    },
    {
      id: "OUT_FOR_DELIVERY",
      title: "Out for Delivery",
      description: "Your order is on its way.",
    },
    {
      id: "DELIVERED",
      title: "Delivered",
      description: "Enjoy your meal!",
    }
  );

  let currentIndex = 0;

  if (status === "CANCELLED" || status === "REJECTED") {
    currentIndex = -1;
  } else if (status === "DELIVERED") {
    currentIndex = steps.length - 1;
  } else if (
    status === "OUT_FOR_DELIVERY" ||
    status === "PICKED_UP" ||
    status === "ON_THE_WAY"
  ) {
    currentIndex = steps.findIndex(
      (step) => step.id === "OUT_FOR_DELIVERY"
    );
  } else if (status === "PREPARING") {
    currentIndex = steps.findIndex(
      (step) => step.id === "PREPARING"
    );
  } else if (method === "COD") {
    if (paymentStatus === "PAID") {
      currentIndex = steps.findIndex(
        (step) => step.id === "CASH_COLLECTED"
      );
    }
  } else if (paymentStatus === "PAID") {
    currentIndex = steps.findIndex(
      (step) => step.id === "PAID"
    );
  }

  return {
    steps,
    currentIndex,
  };
}

/* ============================================================
   ADDRESS
============================================================ */

function getAddress(order) {
  const line = [
    order?.addressLine,
    order?.city,
    order?.state,
    order?.pincode,
  ]
    .filter(Boolean)
    .join(", ");

  return {
    label: order?.addressLabel || "",
    name: order?.recipientName || "",
    phone: order?.deliveryPhone || "",
    address: line,
  };
}

/* ============================================================
   GPS HELPERS
============================================================ */

function isValidCoordinate(latitude, longitude) {
  const lat = Number(latitude);
  const lng = Number(longitude);

  return (
    latitude !== null &&
    latitude !== undefined &&
    longitude !== null &&
    longitude !== undefined &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function getCoordinatePosition(location) {
  if (!location) return null;

  const latitude =
    location.latitude ?? location.lat;

  const longitude =
    location.longitude ?? location.lng ?? location.long;

  if (!isValidCoordinate(latitude, longitude)) {
    return null;
  }

  return {
    lat: Number(latitude),
    lng: Number(longitude),
  };
}

/* ============================================================
   GOOGLE MAPS SCRIPT LOADER
   Reuses the same script used by LocationPicker.jsx.
============================================================ */

function loadGoogleMaps() {
  return new Promise((resolve, reject) => {
    if (window.google?.maps?.Map) {
      resolve(window.google.maps);
      return;
    }

    if (!GOOGLE_MAPS_API_KEY) {
      reject(
        new Error(
          "Google Maps API key is missing. Add VITE_GOOGLE_MAPS_API_KEY to your frontend .env file."
        )
      );
      return;
    }

    let script = document.getElementById(
      GOOGLE_MAPS_SCRIPT_ID
    );

    if (script) {
      const handleLoad = () => {
        if (window.google?.maps?.Map) {
          resolve(window.google.maps);
        } else {
          reject(
            new Error("Google Maps could not be initialized.")
          );
        }
      };

      const handleError = () => {
        reject(new Error("Unable to load Google Maps."));
      };

      script.addEventListener("load", handleLoad, {
        once: true,
      });

      script.addEventListener("error", handleError, {
        once: true,
      });

      if (window.google?.maps?.Map) {
        resolve(window.google.maps);
      }

      return;
    }

    script = document.createElement("script");
    script.id = GOOGLE_MAPS_SCRIPT_ID;
    script.async = true;
    script.defer = true;
    script.src =
      `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
        GOOGLE_MAPS_API_KEY
      )}&libraries=marker`;

    script.onload = () => {
      if (window.google?.maps?.Map) {
        resolve(window.google.maps);
      } else {
        reject(
          new Error("Google Maps could not be initialized.")
        );
      }
    };

    script.onerror = () => {
      reject(new Error("Unable to load Google Maps."));
    };

    document.head.appendChild(script);
  });
}

/* ============================================================
   LIVE TRACKING MAP
============================================================ */

function LiveTrackingMap({ tracking }) {
  const mapElementRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);

  const [mapError, setMapError] = useState("");
  const [mapReady, setMapReady] = useState(false);

  const destination = tracking?.destination || {};
  const partnerLocation = tracking?.partnerLocation || null;
  const pickupPoints = Array.isArray(tracking?.pickupPoints)
    ? tracking.pickupPoints
    : [];

  const destinationPosition =
    getCoordinatePosition(destination);

  const partnerPosition =
    getCoordinatePosition(partnerLocation);

  const validPickupPoints = pickupPoints
    .map((point) => ({
      ...point,
      position: getCoordinatePosition(point),
    }))
    .filter((point) => point.position);

  const destinationAddress =
    destination.formattedAddress ||
    [
      destination.addressLine,
      destination.city,
      destination.state,
      destination.pincode,
    ]
      .filter(Boolean)
      .join(", ");

  useEffect(() => {
    let cancelled = false;

    const initializeMap = async () => {
      try {
        setMapError("");

        const maps = await loadGoogleMaps();

        if (cancelled || !mapElementRef.current) return;

        if (!mapRef.current) {
          mapRef.current = new maps.Map(
            mapElementRef.current,
            {
              center: {
                lat: 0,
                lng: 0,
              },
              zoom: 2,
              mapId: GOOGLE_MAP_ID,
              streetViewControl: false,
              mapTypeControl: false,
              fullscreenControl: true,
              clickableIcons: false,
            }
          );
        }

        if (!cancelled) {
          setMapReady(true);
        }
      } catch (error) {
        console.error("Tracking map error:", error);

        if (!cancelled) {
          setMapError(
            error.message || "Unable to load Google Maps."
          );
        }
      }
    };

    initializeMap();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!mapReady || !mapRef.current || !window.google?.maps) {
      return;
    }

    const maps = window.google.maps;
    const map = mapRef.current;

    markersRef.current.forEach((marker) => {
      if (marker.map !== undefined) {
        marker.map = null;
      } else if (marker.setMap) {
        marker.setMap(null);
      }
    });

    markersRef.current = [];

    const bounds = new maps.LatLngBounds();
    let markerCount = 0;

    const addMarker = (position, title, color, label) => {
      if (!position) return;

      let marker;

      if (maps.marker?.AdvancedMarkerElement) {
        const markerElement = document.createElement("div");

        markerElement.style.width = "34px";
        markerElement.style.height = "34px";
        markerElement.style.borderRadius = "50%";
        markerElement.style.background = color;
        markerElement.style.border = "3px solid white";
        markerElement.style.boxShadow =
          "0 2px 8px rgba(0,0,0,0.35)";
        markerElement.style.display = "flex";
        markerElement.style.alignItems = "center";
        markerElement.style.justifyContent = "center";
        markerElement.style.color = "white";
        markerElement.style.fontWeight = "bold";
        markerElement.style.fontSize = "14px";
        markerElement.textContent = label;

        marker = new maps.marker.AdvancedMarkerElement({
          map,
          position,
          title,
          content: markerElement,
        });
      } else {
        marker = new maps.Marker({
          map,
          position,
          title,
          label,
          icon: {
            path: maps.SymbolPath.CIRCLE,
            scale: 11,
            fillColor: color,
            fillOpacity: 1,
            strokeColor: "#ffffff",
            strokeWeight: 3,
          },
        });
      }

      markersRef.current.push(marker);
      bounds.extend(position);
      markerCount += 1;
    };

    validPickupPoints.forEach((point, index) => {
      addMarker(
        point.position,
        point.restaurantName || point.name || "Restaurant pickup",
        "#2563eb",
        `R${index + 1}`
      );
    });

    if (partnerPosition) {
      addMarker(
        partnerPosition,
        "Delivery partner's current location",
        "#16a34a",
        "D"
      );
    }

    if (destinationPosition) {
      addMarker(
        destinationPosition,
        "Customer delivery address",
        "#dc2626",
        "C"
      );
    }

    if (markerCount > 1) {
      map.fitBounds(bounds, 55);
    } else if (markerCount === 1) {
      map.setCenter(bounds.getCenter());
      map.setZoom(15);
    }
  }, [
    mapReady,
    tracking,
    destinationPosition?.lat,
    destinationPosition?.lng,
    partnerPosition?.lat,
    partnerPosition?.lng,
    validPickupPoints.length,
  ]);

  return (
    <div>
      <div
        className="d-flex flex-wrap gap-3 mb-3"
        style={{ fontSize: 13 }}
      >
        {validPickupPoints.length > 0 && (
          <span className="d-flex align-items-center gap-2">
            <span
              style={{
                width: 11,
                height: 11,
                borderRadius: "50%",
                background: "#2563eb",
                display: "inline-block",
              }}
            />
            Restaurant pickup
          </span>
        )}

        {partnerPosition && (
          <span className="d-flex align-items-center gap-2">
            <span
              style={{
                width: 11,
                height: 11,
                borderRadius: "50%",
                background: "#16a34a",
                display: "inline-block",
              }}
            />
            Delivery partner
          </span>
        )}

        {destinationPosition && (
          <span className="d-flex align-items-center gap-2">
            <span
              style={{
                width: 11,
                height: 11,
                borderRadius: "50%",
                background: "#dc2626",
                display: "inline-block",
              }}
            />
            Your location
          </span>
        )}
      </div>

      {mapError ? (
        <div className="alert alert-warning mb-0">
          {mapError}
        </div>
      ) : (
        <div
          ref={mapElementRef}
          style={{
            width: "100%",
            height: 380,
            borderRadius: 13,
            background: "#f1f1f1",
            overflow: "hidden",
          }}
        />
      )}

      <div className="mt-3">
        <div className="fw-semibold" style={{ color: DARK }}>
          Delivery destination
        </div>

        <div className="small text-muted mt-1">
          {destinationAddress ||
            "The saved delivery address is available, but no formatted address was returned."}
        </div>

        {!destinationPosition && (
          <div className="small text-warning mt-2">
            Destination GPS coordinates are not available for this order. The map will not guess a location.
          </div>
        )}

        {validPickupPoints.length > 0 && (
          <div className="mt-3">
            <div className="fw-semibold" style={{ color: DARK }}>
              Restaurant pickup points
            </div>

            {validPickupPoints.map((point, index) => (
              <div className="small text-muted mt-1" key={point.id ?? index}>
                {index + 1}. {point.restaurantName || point.name || "Restaurant"}
              </div>
            ))}
          </div>
        )}

        {partnerPosition ? (
          <div className="small text-success mt-3">
            <strong>● Live partner location received</strong>

            {partnerLocation.locationUpdatedAt && (
              <span className="text-muted">
                {" "}· Updated {formatDate(partnerLocation.locationUpdatedAt)}
              </span>
            )}
          </div>
        ) : (
          <div className="small text-muted mt-3">
            Waiting for the delivery partner's first GPS update. The partner marker will appear when their real location is received.
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================
   FOOD IMAGE
============================================================ */

function FoodImage({ item }) {
  const image =
    item?.imageUrl ||
    item?.foodImage ||
    item?.image;

  if (image) {
    return (
      <img
        src={image}
        alt={item?.foodName || "Ordered food"}
        style={{
          width: 132,
          height: 116,
          objectFit: "cover",
          borderRadius: 14,
          flexShrink: 0,
        }}
        onError={(event) => {
          event.currentTarget.style.display = "none";
        }}
      />
    );
  }

  return (
    <div
      className="d-flex align-items-center justify-content-center"
      style={{
        width: 132,
        height: 116,
        borderRadius: 14,
        background: "#f1e8ff",
        fontSize: 48,
        flexShrink: 0,
      }}
    >
      🍔
    </div>
  );
}

/* ============================================================
   SECTION CARD
============================================================ */

function SectionCard({
  title,
  icon,
  children,
  className = "",
}) {
  return (
    <section
      className={`bg-white ${className}`}
      style={{
        border: "1px solid #eee7ff",
        borderRadius: 16,
        boxShadow: "0 5px 20px rgba(68, 29, 130, 0.045)",
        overflow: "hidden",
      }}
    >
      <div
        className="d-flex align-items-center gap-2 px-3 px-md-4 py-3"
        style={{
          borderBottom: "1px solid #f0eafa",
        }}
      >
        <span
          style={{
            fontSize: 21,
            color: PURPLE,
          }}
        >
          {icon}
        </span>

        <h5
          className="mb-0 fw-bold"
          style={{
            color: DARK,
            fontSize: 16,
          }}
        >
          {title}
        </h5>
      </div>

      <div className="p-3 p-md-4">
        {children}
      </div>
    </section>
  );
}

/* ============================================================
   MAIN COMPONENT
============================================================ */

function CustomerOrders() {
  const navigate = useNavigate();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedOrderId, setSelectedOrderId] = useState(null);

  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [cancelSuccess, setCancelSuccess] = useState("");

  /* ==========================================================
     LIVE TRACKING STATE
  ========================================================== */

  const [liveTracking, setLiveTracking] = useState(null);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState("");

  /* ==========================================================
     INDIVIDUAL FOOD REVIEW STATE
  ========================================================== */

  const [itemReviews, setItemReviews] = useState({});
  const [itemReviewLoading, setItemReviewLoading] = useState({});
  const [itemReviewChecking, setItemReviewChecking] = useState({});
  const [itemReviewErrors, setItemReviewErrors] = useState({});

  const reviewCheckStartedRef = useRef(new Set());

  /* ==========================================================
     AUTH FAILURE
  ========================================================== */

  const handleAuthenticationFailure = useCallback(() => {
    sessionStorage.removeItem("customerToken");
    sessionStorage.removeItem("customerLoggedIn");
    sessionStorage.removeItem("customerName");
    sessionStorage.removeItem("customerEmail");

    navigate("/customer/login", {
      replace: true,
      state: {
        from: "/customer/orders",
      },
    });
  }, [navigate]);

  /* ==========================================================
     FETCH ORDERS
  ========================================================== */

  const fetchOrders = useCallback(
    async (showLoading = true) => {
      const token = sessionStorage.getItem("customerToken");

      if (!token) {
        setLoading(false);
        handleAuthenticationFailure();
        return;
      }

      if (showLoading) {
        setLoading(true);
      }

      setError("");

      try {
        const response = await fetch(
          `${API_URL}/api/orders`,
          {
            method: "GET",
            cache: "no-store",
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
              "Cache-Control": "no-cache",
            },
          }
        );

        const data = await parseResponse(response);

        if (
          response.status === 401 ||
          response.status === 403
        ) {
          handleAuthenticationFailure();
          return;
        }

        if (!response.ok) {
          throw new Error(
            data.message ||
              `Unable to load orders (${response.status}).`
          );
        }

        if (!Array.isArray(data)) {
          throw new Error(
            "Invalid order data received from the backend."
          );
        }

        setOrders(
          data.map((order) => ({
            ...order,
            status: normalizeStatus(order.status),
            paymentMethod: getPaymentMethod(order),
          }))
        );
      } catch (err) {
        console.error("Order history error:", err);

        setError(
          err.message || "Unable to load your orders."
        );
      } finally {
        if (showLoading) {
          setLoading(false);
        }
      }
    },
    [handleAuthenticationFailure]
  );

  /* ==========================================================
     INITIAL FETCH + AUTO REFRESH
  ========================================================== */

  useEffect(() => {
    fetchOrders(true);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchOrders(false);
      }
    }, REFRESH_INTERVAL);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchOrders(false);
      }
    };

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    return () => {
      window.clearInterval(intervalId);

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );
    };
  }, [fetchOrders]);

  /* ==========================================================
     SELECTED ORDER
  ========================================================== */

  const selectedOrder = useMemo(
    () =>
      orders.find(
        (order) =>
          String(getOrderId(order)) ===
          String(selectedOrderId)
      ),
    [orders, selectedOrderId]
  );

  const selectedOrderStatus = normalizeStatus(
    selectedOrder?.status
  );

  /* ==========================================================
     FETCH LIVE TRACKING
     Only poll when the selected order is active.
  ========================================================== */

  const fetchLiveTracking = useCallback(
    async (orderId, showLoading = false) => {
      const token = sessionStorage.getItem("customerToken");

      if (!token) {
        handleAuthenticationFailure();
        return;
      }

      if (showLoading) {
        setTrackingLoading(true);
      }

      try {
        const response = await fetch(
          `${API_URL}/api/orders/${encodeURIComponent(orderId)}/tracking`,
          {
            method: "GET",
            cache: "no-store",
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
              "Cache-Control": "no-cache",
            },
          }
        );

        const data = await parseResponse(response);

        if (
          response.status === 401 ||
          response.status === 403
        ) {
          handleAuthenticationFailure();
          return;
        }

        if (!response.ok) {
          throw new Error(
            data.message ||
              `Unable to load live tracking (${response.status}).`
          );
        }

        setLiveTracking(data);
        setTrackingError("");
      } catch (err) {
        console.error("Live tracking error:", err);

        setTrackingError(
          err.message || "Unable to load live tracking."
        );
      } finally {
        if (showLoading) {
          setTrackingLoading(false);
        }
      }
    },
    [handleAuthenticationFailure]
  );

  /* ==========================================================
     LIVE TRACKING POLLING
  ========================================================== */

  useEffect(() => {
    const orderId = selectedOrderId;

    if (
      !orderId ||
      !ACTIVE_TRACKING_STATUSES.includes(selectedOrderStatus)
    ) {
      setLiveTracking(null);
      setTrackingError("");
      setTrackingLoading(false);
      return undefined;
    }

    let isActive = true;
    let requestInProgress = false;

    const refreshTracking = async (showLoading = false) => {
      if (!isActive || requestInProgress) return;

      requestInProgress = true;

      try {
        await fetchLiveTracking(orderId, showLoading);
      } finally {
        requestInProgress = false;
      }
    };

    refreshTracking(true);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        refreshTracking(false);
      }
    }, REFRESH_INTERVAL);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshTracking(false);
      }
    };

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    return () => {
      isActive = false;
      window.clearInterval(intervalId);

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );
    };
  }, [
    selectedOrderId,
    selectedOrderStatus,
    fetchLiveTracking,
  ]);

  /* ==========================================================
     OPEN DETAILS
  ========================================================== */

  const openOrderDetails = (order) => {
    setSelectedOrderId(getOrderId(order));

    setCancelError("");
    setCancelSuccess("");
    setLiveTracking(null);
    setTrackingError("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  /* ==========================================================
     BACK TO ORDERS
  ========================================================== */

  const goBackToOrders = () => {
    setSelectedOrderId(null);

    setCancelError("");
    setCancelSuccess("");
    setLiveTracking(null);
    setTrackingError("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  /* ==========================================================
     CHECK EXISTING FOOD ITEM REVIEW
  ========================================================== */

  const checkItemReview = useCallback(
    async (orderItemId) => {
      const token = sessionStorage.getItem("customerToken");

      if (!token) {
        handleAuthenticationFailure();
        return;
      }

      setItemReviewChecking((previous) => ({
        ...previous,
        [orderItemId]: true,
      }));

      try {
        const response = await fetch(
          `${API_URL}/api/reviews/check-item?orderItemId=${encodeURIComponent(
            orderItemId
          )}`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
          }
        );

        if (
          response.status === 401 ||
          response.status === 403
        ) {
          handleAuthenticationFailure();
          return;
        }

        const data = await parseResponse(response);

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to check review status."
          );
        }

        setItemReviews((previous) => ({
          ...previous,
          [orderItemId]: {
            ...previous[orderItemId],
            alreadyReviewed: data === true,
          },
        }));
      } catch (err) {
        console.error(
          `Review status error for item ${orderItemId}:`,
          err
        );

        setItemReviewErrors((previous) => ({
          ...previous,
          [orderItemId]: err.message,
        }));
      } finally {
        setItemReviewChecking((previous) => ({
          ...previous,
          [orderItemId]: false,
        }));
      }
    },
    [handleAuthenticationFailure]
  );

  /* ==========================================================
     LOAD REVIEW STATUS FOR DELIVERED ORDER ITEMS
  ========================================================== */

  useEffect(() => {
    orders.forEach((order) => {
      if (
        normalizeStatus(order.status) !== "DELIVERED" ||
        !Array.isArray(order.items)
      ) {
        return;
      }

      order.items.forEach((item) => {
        const itemId = getOrderItemId(item);

        if (!itemId) return;

        const key = String(itemId);

        if (reviewCheckStartedRef.current.has(key)) {
          return;
        }

        reviewCheckStartedRef.current.add(key);

        checkItemReview(itemId);
      });
    });
  }, [orders, checkItemReview]);

  /* ==========================================================
     UPDATE FOOD ITEM RATING
  ========================================================== */

  const updateItemRating = (orderItemId, rating) => {
    setItemReviews((previous) => ({
      ...previous,
      [orderItemId]: {
        ...previous[orderItemId],
        rating,
      },
    }));

    setItemReviewErrors((previous) => ({
      ...previous,
      [orderItemId]: "",
    }));
  };

  /* ==========================================================
     UPDATE FOOD ITEM FEEDBACK
  ========================================================== */

  const updateItemFeedback = (orderItemId, feedback) => {
    setItemReviews((previous) => ({
      ...previous,
      [orderItemId]: {
        ...previous[orderItemId],
        feedback,
      },
    }));

    setItemReviewErrors((previous) => ({
      ...previous,
      [orderItemId]: "",
    }));
  };

  /* ==========================================================
     SUBMIT INDIVIDUAL FOOD ITEM REVIEW
  ========================================================== */

  const submitFoodItemReview = async (order, item) => {
    const orderId = getOrderId(order);
    const orderItemId = getOrderItemId(item);

    if (!orderId || !orderItemId) {
      setItemReviewErrors((previous) => ({
        ...previous,
        [orderItemId || "unknown"]:
          "Order ID or food item ID is missing.",
      }));
      return;
    }

    if (normalizeStatus(order.status) !== "DELIVERED") {
      return;
    }

    const review = itemReviews[orderItemId] || {};

    if (!review.rating || review.rating < 1 || review.rating > 5) {
      setItemReviewErrors((previous) => ({
        ...previous,
        [orderItemId]: "Please select a rating from 1 to 5 stars.",
      }));
      return;
    }

    if (!review.feedback?.trim()) {
      setItemReviewErrors((previous) => ({
        ...previous,
        [orderItemId]: "Please write your feedback.",
      }));
      return;
    }

    if (review.feedback.trim().length < 3) {
      setItemReviewErrors((previous) => ({
        ...previous,
        [orderItemId]: "Feedback must contain at least 3 characters.",
      }));
      return;
    }

    if (review.feedback.trim().length > 1000) {
      setItemReviewErrors((previous) => ({
        ...previous,
        [orderItemId]: "Feedback cannot exceed 1000 characters.",
      }));
      return;
    }

    if (review.alreadyReviewed) {
      setItemReviewErrors((previous) => ({
        ...previous,
        [orderItemId]: "You have already reviewed this food item.",
      }));
      return;
    }

    const token = sessionStorage.getItem("customerToken");

    if (!token) {
      handleAuthenticationFailure();
      return;
    }

    setItemReviewLoading((previous) => ({
      ...previous,
      [orderItemId]: true,
    }));

    setItemReviewErrors((previous) => ({
      ...previous,
      [orderItemId]: "",
    }));

    try {
      const response = await fetch(
        `${API_URL}/api/reviews`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            orderId,
            orderItemId,
            rating: review.rating,
            feedback: review.feedback.trim(),
          }),
        }
      );

      const data = await parseResponse(response);

      if (
        response.status === 401 ||
        response.status === 403
      ) {
        handleAuthenticationFailure();
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.message ||
            data.error ||
            `Unable to submit review (${response.status}).`
        );
      }

      setItemReviews((previous) => ({
        ...previous,
        [orderItemId]: {
          ...previous[orderItemId],
          alreadyReviewed: true,
          savedReview: data,
        },
      }));

      setItemReviewErrors((previous) => ({
        ...previous,
        [orderItemId]: "",
      }));
    } catch (err) {
      console.error("Food item review submission error:", err);

      setItemReviewErrors((previous) => ({
        ...previous,
        [orderItemId]:
          err.message || "Unable to submit your review.",
      }));
    } finally {
      setItemReviewLoading((previous) => ({
        ...previous,
        [orderItemId]: false,
      }));
    }
  };

  /* ==========================================================
     FOOD ITEM REVIEW UI
  ========================================================== */

  const renderFoodItemReview = (order, item) => {
    const orderItemId = getOrderItemId(item);

    if (
      normalizeStatus(order.status) !== "DELIVERED" ||
      !orderItemId
    ) {
      return null;
    }

    const review = itemReviews[orderItemId] || {};
    const isChecking = !!itemReviewChecking[orderItemId];
    const isSubmitting = !!itemReviewLoading[orderItemId];
    const reviewError = itemReviewErrors[orderItemId];

    return (
      <div
        className="mt-3 p-3"
        style={{
          background: "#faf7ff",
          border: "1px solid #e8dcff",
          borderRadius: 13,
        }}
      >
        <div
          className="fw-bold mb-2"
          style={{ color: DARK }}
        >
          ⭐ Rate this food item
        </div>

        {isChecking ? (
          <div className="small text-muted">
            Checking review status...
          </div>
        ) : review.alreadyReviewed ? (
          <div
            className="p-2"
            style={{
              background: "#dcfce7",
              color: "#15803d",
              borderRadius: 9,
            }}
          >
            <div className="fw-semibold">
              ✓ You have already reviewed this food item.
            </div>

            {review.savedReview?.rating && (
              <div className="mt-1">
                {"★".repeat(review.savedReview.rating)}
                {"☆".repeat(5 - review.savedReview.rating)}
              </div>
            )}

            {review.savedReview?.feedback && (
              <div className="small mt-1">
                "{review.savedReview.feedback}"
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="small text-muted mb-2">
              How was this food?
            </div>

            <div className="d-flex gap-2 mb-3">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  className="btn p-0"
                  disabled={isSubmitting}
                  onClick={() =>
                    updateItemRating(orderItemId, star)
                  }
                  aria-label={`${star} star rating`}
                  style={{
                    color:
                      star <= (review.rating || 0)
                        ? "#f59e0b"
                        : "#d1d5db",
                    fontSize: 32,
                    lineHeight: 1,
                  }}
                >
                  ★
                </button>
              ))}
            </div>

            <div className="small text-muted mb-2">
              {review.rating === 1
                ? "Poor"
                : review.rating === 2
                ? "Needs improvement"
                : review.rating === 3
                ? "Good"
                : review.rating === 4
                ? "Very good"
                : review.rating === 5
                ? "Excellent"
                : "Select your rating"}
            </div>

            <textarea
              className="form-control mb-2"
              rows="3"
              maxLength={1000}
              value={review.feedback || ""}
              disabled={isSubmitting}
              placeholder="Write your feedback about this food..."
              onChange={(event) =>
                updateItemFeedback(
                  orderItemId,
                  event.target.value
                )
              }
              style={{
                borderRadius: 10,
                borderColor: "#ddd0ff",
              }}
            />

            <div className="d-flex justify-content-between align-items-center gap-2 flex-wrap">
              <span className="small text-muted">
                {(review.feedback || "").length}/1000 characters
              </span>

              <button
                type="button"
                className="btn btn-sm text-white fw-semibold"
                style={{
                  background: PURPLE,
                  borderRadius: 9,
                }}
                disabled={isSubmitting}
                onClick={() =>
                  submitFoodItemReview(order, item)
                }
              >
                {isSubmitting
                  ? "Submitting..."
                  : "Submit Review"}
              </button>
            </div>

            {reviewError && (
              <div className="alert alert-danger py-2 mt-2 mb-0 small">
                {reviewError}
              </div>
            )}
          </>
        )}
      </div>
    );
  };

  /* ==========================================================
     CANCEL ORDER
  ========================================================== */

  const handleCancelOrder = async (order) => {
    const orderId = getOrderId(order);
    const status = normalizeStatus(order?.status);

    if (!orderId) {
      setCancelError("Order ID is missing.");
      return;
    }

    if (NON_CANCELLABLE_STATUSES.includes(status)) {
      setCancelError(
        "This order can no longer be cancelled because it is being prepared or delivered."
      );
      return;
    }

    const reason = window.prompt(
      "Enter your reason for cancelling this order:",
      "Customer requested cancellation"
    );

    if (reason === null) return;

    if (!reason.trim()) {
      setCancelError("Please enter a cancellation reason.");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to cancel order #${orderId}?`
    );

    if (!confirmed) return;

    const token = sessionStorage.getItem("customerToken");

    if (!token) {
      handleAuthenticationFailure();
      return;
    }

    setCancelling(true);
    setCancelError("");
    setCancelSuccess("");

    try {
      const url = new URL(
        `${API_URL}/api/orders/${orderId}/cancel`
      );

      url.searchParams.set("reason", reason.trim());

      const response = await fetch(url.toString(), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      });

      const data = await parseResponse(response);

      if (
        response.status === 401 ||
        response.status === 403
      ) {
        handleAuthenticationFailure();
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.message ||
            data.detail ||
            `Cancellation failed (${response.status}).`
        );
      }

      setOrders((previousOrders) =>
        previousOrders.map((existingOrder) =>
          String(getOrderId(existingOrder)) === String(orderId)
            ? {
                ...existingOrder,
                ...data,
                status: normalizeStatus(
                  data.status || "CANCELLED"
                ),
              }
            : existingOrder
        )
      );

      setCancelSuccess(
        data.message ||
          `Order #${orderId} cancelled successfully.`
      );

      await fetchOrders(false);
    } catch (err) {
      console.error("Order cancellation error:", err);

      setCancelError(
        err.message || "Unable to cancel this order."
      );
    } finally {
      setCancelling(false);
    }
  };

  /* ==========================================================
     HEADER
  ========================================================== */

  const renderHeader = () => (
    <nav
      className="navbar navbar-dark px-3 px-md-5 py-3"
      style={{
        background: `linear-gradient(105deg, ${PURPLE}, ${DARK})`,
      }}
    >
      <span
        className="navbar-brand fw-bold mb-0"
        style={{ cursor: "pointer" }}
        onClick={() => navigate("/customer/home")}
      >
        ♨️ Food Xpress

        <small
          className="d-block fw-normal"
          style={{ fontSize: 10 }}
        >
          Good Food · Happy Mood
        </small>
      </span>

      <div className="d-flex align-items-center flex-wrap gap-2">
        <button
          className="btn btn-sm btn-outline-light"
          onClick={() => navigate("/customer/home")}
        >
          Home
        </button>

        <button
          className="btn btn-sm btn-outline-light"
          onClick={() => navigate("/customer/cart")}
        >
          🛒 Cart
        </button>
      </div>
    </nav>
  );

  /* ==========================================================
     ORDER LIST
  ========================================================== */

  const renderOrderList = () => (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h2
            className="fw-bold mb-1"
            style={{ color: DARK }}
          >
            My Orders
          </h2>

          <p className="text-muted mb-0">
            Your meals, delivery progress, and payment history.
          </p>
        </div>

        <button
          className="btn btn-outline-secondary"
          onClick={() => fetchOrders(true)}
          disabled={loading}
        >
          ↻ {loading ? "Loading..." : "Refresh Orders"}
        </button>
      </div>

      {error && (
        <div className="alert alert-danger">
          <p className="mb-2">{error}</p>

          <button
            className="btn btn-outline-danger btn-sm"
            onClick={() => fetchOrders(true)}
          >
            Try Again
          </button>
        </div>
      )}

      {loading && (
        <div className="text-center py-5">
          <div
            className="spinner-border"
            style={{ color: PURPLE }}
          />

          <p className="text-muted mt-3">
            Loading your orders...
          </p>
        </div>
      )}

      {!loading && !error && orders.length === 0 && (
        <div
          className="bg-white text-center p-5"
          style={{
            borderRadius: 18,
            border: "1px solid #eee7ff",
          }}
        >
          <div style={{ fontSize: 60 }}>🍽️</div>

          <h4
            className="fw-bold mt-3"
            style={{ color: DARK }}
          >
            Your food journey starts here
          </h4>

          <p className="text-muted">
            You haven't placed any orders yet.
          </p>

          <button
            className="btn text-white"
            style={{ background: PURPLE }}
            onClick={() => navigate("/customer/home")}
          >
            Explore Restaurants
          </button>
        </div>
      )}

      {!loading && !error && orders.length > 0 && (
        <div className="d-flex flex-column gap-3">
          {orders.map((order, index) => {
            const orderId = getOrderId(order);
            const statusStyle = getStatusColor(order.status);
            const firstItem = order.items?.[0];

            const itemCount = (order.items || []).reduce(
              (sum, item) =>
                sum + Number(item.quantity || 1),
              0
            );

            const refundLabel = getRefundLabel(order);

            return (
              <article
                key={orderId ?? index}
                className="bg-white p-3 p-md-4"
                style={{
                  border: "1px solid #eee7ff",
                  borderRadius: 17,
                  boxShadow: "0 5px 20px rgba(68, 29, 130, 0.045)",
                }}
              >
                <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
                  <div>
                    <div className="small text-muted">
                      ORDER #{orderId ?? "—"}
                    </div>

                    <h5
                      className="fw-bold mt-1 mb-1"
                      style={{ color: DARK }}
                    >
                      {firstItem?.restaurantName ||
                        "Food Xpress Order"}
                    </h5>

                    <div className="small text-muted">
                      {formatDate(order.orderDate)}
                    </div>
                  </div>

                  <div className="d-flex flex-column align-items-end gap-2">
                    <span
                      className="badge rounded-pill px-3 py-2"
                      style={statusStyle}
                    >
                      {formatStatus(order.status)}
                    </span>

                    {refundLabel && (
                      <span
                        className="badge rounded-pill px-3 py-2"
                        style={getRefundBadgeStyle(order)}
                      >
                        {refundLabel === "Refunded"
                          ? "✓ "
                          : refundLabel === "Refund Pending"
                          ? "⏳ "
                          : "⚠ "}
                        {refundLabel}
                      </span>
                    )}
                  </div>
                </div>

                <hr style={{ borderColor: "#f0eafa" }} />

                <div className="d-flex flex-column flex-md-row align-items-start gap-3">
                  {firstItem && (
                    <FoodImage item={firstItem} />
                  )}

                  <div className="flex-grow-1">
                    <h6
                      className="fw-bold mb-2"
                      style={{ color: DARK }}
                    >
                      {firstItem?.foodName ||
                        (order.items?.length
                          ? `${order.items.length} food item(s)`
                          : "Order items")}
                    </h6>

                    <p className="text-muted small mb-2">
                      {itemCount} item
                      {itemCount === 1 ? "" : "s"} in this order
                    </p>

                    <div
                      className="fw-bold fs-5"
                      style={{ color: PURPLE }}
                    >
                      {formatPrice(order.totalAmount)}
                    </div>

                    <div className="small text-muted mt-1">
                      {getPaymentMethod(order) === "COD"
                        ? "Cash on Delivery"
                        : "Razorpay"}{" "}
                      · {getPaymentLabel(order)}
                    </div>

                    {refundLabel && (
                      <div
                        className="small fw-semibold mt-2"
                        style={{
                          color: isRefunded(order)
                            ? "#15803d"
                            : isRefundFailed(order)
                            ? "#b91c1c"
                            : "#92400e",
                        }}
                      >
                        {refundLabel === "Refunded"
                          ? "✓ Your payment has been refunded."
                          : refundLabel === "Refund Pending"
                          ? "⏳ Your refund is still being processed."
                          : "⚠ The refund could not be completed."}
                      </div>
                    )}
                  </div>

                  <div className="d-flex flex-column gap-2 align-self-md-center">
                    <button
                      className="btn text-white"
                      style={{
                        background: PURPLE,
                        borderRadius: 10,
                        whiteSpace: "nowrap",
                      }}
                      onClick={() => openOrderDetails(order)}
                    >
                      View Details →
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );

  /* ==========================================================
     ORDER DETAILS
  ========================================================== */

  const renderOrderDetails = (order) => {
    const orderId = getOrderId(order);
    const method = getPaymentMethod(order);
    const paymentStatus = getPaymentStatus(order);
    const status = normalizeStatus(order.status);
    const address = getAddress(order);
    const tracking = getOrderSteps(order);

    const subtotal = Number(order.subtotal || 0);
    const discount = Number(order.discountAmount || 0);
    const total = Number(order.totalAmount || 0);

    const statusStyle = getStatusColor(status);

    const refunded = isRefunded(order);
    const refundPending = isRefundPending(order);
    const refundFailed = isRefundFailed(order);
    const paid = paymentStatus === "PAID";

    const canCancel =
      !NON_CANCELLABLE_STATUSES.includes(status);

    const showLiveTracking =
      ACTIVE_TRACKING_STATUSES.includes(status);

    return (
      <>
        <button
          className="btn btn-link text-decoration-none px-0 mb-3 fw-semibold"
          style={{ color: PURPLE }}
          onClick={goBackToOrders}
        >
          ← Back to My Orders
        </button>

        {/* ORDER HEADER */}

        <section
          className="p-3 p-md-4 mb-3"
          style={{
            background: "linear-gradient(120deg, #f4efff, #fff 85%)",
            border: "1px solid #e6dcff",
            borderRadius: 18,
          }}
        >
          <div className="row align-items-center g-4">
            <div className="col-lg-6">
              <span
                className="badge rounded-pill px-3 py-2 mb-2"
                style={statusStyle}
              >
                ● {formatStatus(status)}
              </span>

              <h2
                className="fw-bold mb-1"
                style={{ color: DARK }}
              >
                Order #{orderId}
              </h2>

              <div className="text-muted small">
                Placed on {formatDate(order.orderDate)}
              </div>

              <div
                className="mt-3 fw-semibold"
                style={{ color: DARK }}
              >
                🍴{" "}
                {order.items?.[0]?.restaurantName ||
                  "Food Xpress Restaurant"}
              </div>
            </div>

            <div
              className="col-lg-6"
              style={{ borderLeft: "1px solid #ddd0ff" }}
            >
              <div className="row g-3">
                <div className="col-sm-6">
                  <div className="small text-muted">
                    Total Amount
                  </div>

                  <div
                    className="fs-3 fw-bold"
                    style={{ color: PURPLE }}
                  >
                    {formatPrice(total)}
                  </div>
                </div>

                <div className="col-sm-6">
                  <div className="small text-muted">
                    Payment Method
                  </div>

                  <div className="fw-bold mt-1">
                    {method === "COD"
                      ? "Cash on Delivery"
                      : "Razorpay"}
                  </div>

                  {refunded ? (
                    <span
                      className="badge rounded-pill mt-2"
                      style={{
                        background: "#dcfce7",
                        color: "#15803d",
                      }}
                    >
                      ✓ Refunded
                    </span>
                  ) : refundPending ? (
                    <span
                      className="badge rounded-pill mt-2"
                      style={{
                        background: "#fef3c7",
                        color: "#92400e",
                      }}
                    >
                      ⏳ Refund Pending
                    </span>
                  ) : refundFailed ? (
                    <span
                      className="badge rounded-pill mt-2"
                      style={{
                        background: "#fee2e2",
                        color: "#b91c1c",
                      }}
                    >
                      ⚠ Refund Failed
                    </span>
                  ) : paid ? (
                    <span
                      className="badge rounded-pill mt-2"
                      style={{
                        background: "#dcfce7",
                        color: "#15803d",
                      }}
                    >
                      ✓ {method === "COD" ? "Cash Collected" : "Paid"}
                    </span>
                  ) : (
                    <span
                      className="badge rounded-pill mt-2"
                      style={{
                        background: "#fef3c7",
                        color: "#92400e",
                      }}
                    >
                      {method === "COD" ? "Cash due" : "Pending"}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CANCEL MESSAGES */}

        {cancelError && (
          <div className="alert alert-danger">
            {cancelError}
          </div>
        )}

        {cancelSuccess && (
          <div className="alert alert-success">
            {cancelSuccess}
          </div>
        )}

        {/* CANCELLED ORDER */}

        {status === "CANCELLED" ? (
          <div
            className={`alert ${
              refunded
                ? "alert-success"
                : refundFailed
                ? "alert-danger"
                : "alert-warning"
            }`}
          >
            <strong>This order has been cancelled.</strong>

            {order.cancellationReason && (
              <div className="mt-2">
                Cancellation reason: {order.cancellationReason}
              </div>
            )}

            {refunded && (
              <div className="mt-3">
                <strong>✓ Refund completed</strong>

                <div className="mt-1">
                  Your online payment of{" "}
                  <strong>{formatPrice(total)}</strong>{" "}
                  has been refunded.
                </div>

                {order.refundId && (
                  <div className="small mt-2">
                    Refund ID: {order.refundId}
                  </div>
                )}

                {order.refundDate && (
                  <div className="small mt-1">
                    Refund date: {formatDate(order.refundDate)}
                  </div>
                )}
              </div>
            )}

            {refundPending && (
              <div className="mt-3">
                <strong>⏳ Refund pending</strong>

                <div className="mt-1">
                  Your online payment was received and the refund
                  has been initiated. Razorpay is still processing it.
                </div>

                {order.refundId && (
                  <div className="small mt-2">
                    Refund ID: {order.refundId}
                  </div>
                )}
              </div>
            )}

            {refundFailed && (
              <div className="mt-3">
                <strong>⚠ Refund failed</strong>

                <div className="mt-1">
                  Your order was cancelled, but the refund could
                  not be completed successfully.
                </div>

                {order.refundId && (
                  <div className="small mt-2">
                    Refund ID: {order.refundId}
                  </div>
                )}
              </div>
            )}

            {!refunded &&
              !refundPending &&
              !refundFailed &&
              paid && (
                <div className="mt-3">
                  Your online payment was received. Refund
                  information will appear here when a refund is initiated.
                </div>
              )}

            {method === "COD" && (
              <div className="mt-2">
                No refund is required because this order used
                Cash on Delivery.
              </div>
            )}
          </div>
        ) : canCancel ? (
          <div
            className="bg-white p-3 mb-3 d-flex flex-wrap justify-content-between align-items-center gap-3"
            style={{
              border: "1px solid #fecaca",
              borderRadius: 14,
            }}
          >
            <div>
              <strong className="text-danger">
                Need to cancel this order?
              </strong>

              <p className="small text-muted mb-0">
                Request cancellation for this order.
              </p>
            </div>

            <button
              type="button"
              className="btn btn-danger"
              style={{
                borderRadius: 10,
                minWidth: 145,
              }}
              disabled={cancelling}
              onClick={() => handleCancelOrder(order)}
            >
              {cancelling ? "Cancelling..." : "Cancel Order"}
            </button>
          </div>
        ) : (
          <div className="alert alert-info">
            This order can no longer be cancelled because it is
            being prepared or delivered.
          </div>
        )}

        <div className="row g-3">
          {/* LEFT COLUMN */}

          <div className="col-lg-8 d-flex flex-column gap-3">
            {/* FOOD ITEMS */}

            <SectionCard title="Your Food" icon="▣">
              {Array.isArray(order.items) &&
              order.items.length > 0 ? (
                <div>
                  {order.items.map((item, index) => (
                    <div
                      key={
                        getOrderItemId(item) ?? index
                      }
                      className="py-3"
                      style={{
                        borderBottom:
                          index === order.items.length - 1
                            ? "none"
                            : "1px solid #f0eafa",
                      }}
                    >
                      <div className="d-flex flex-column flex-sm-row gap-3">
                        <FoodImage item={item} />

                        <div className="flex-grow-1">
                          <h6
                            className="fw-bold mb-1"
                            style={{ color: DARK }}
                          >
                            {item.foodName || "Food item"}
                          </h6>

                          <div className="text-muted small mb-2">
                            {item.restaurantName || "Restaurant"}
                          </div>

                          <div className="small">
                            Quantity:{" "}
                            <strong>{item.quantity || 1}</strong>
                          </div>

                          <div
                            className="mt-2 fw-bold"
                            style={{ color: PURPLE }}
                          >
                            {formatPrice(item.unitPrice)}

                            <span className="text-muted fw-normal small">
                              {" "}each
                            </span>
                          </div>
                        </div>

                        <div className="text-sm-end align-self-sm-center">
                          <div className="small text-muted">
                            Item total
                          </div>

                          <div className="fw-bold">
                            {formatPrice(
                              item.subtotal ??
                                Number(item.unitPrice || 0) *
                                  Number(item.quantity || 1)
                            )}
                          </div>
                        </div>
                      </div>

                      {renderFoodItemReview(order, item)}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted mb-0">
                  Item details are unavailable for this order.
                </p>
              )}

              <div
                className="mt-3 p-3"
                style={{
                  background: "#f8f6ff",
                  borderRadius: 12,
                }}
              >
                <div className="d-flex justify-content-between mb-2">
                  <span className="text-muted">
                    Items subtotal
                  </span>

                  <span>{formatPrice(subtotal)}</span>
                </div>

                {discount > 0 && (
                  <div className="d-flex justify-content-between mb-2">
                    <span className="text-muted">
                      {order.couponCode
                        ? `Discount (${order.couponCode})`
                        : "Discount"}
                    </span>

                    <span className="text-success">
                      -{formatPrice(discount)}
                    </span>
                  </div>
                )}

                <div className="d-flex justify-content-between mb-2">
                  <span className="text-muted">
                    Delivery fee
                  </span>

                  <span className="text-success">
                    Included
                  </span>
                </div>

                <hr style={{ borderColor: "#e8defd" }} />

                <div className="d-flex justify-content-between align-items-center">
                  <strong style={{ color: DARK }}>
                    {refunded
                      ? "Amount Refunded"
                      : paid
                      ? "Total Paid"
                      : "Total Amount"}
                  </strong>

                  <strong
                    className="fs-4"
                    style={{
                      color: refunded ? "#15803d" : PURPLE,
                    }}
                  >
                    {formatPrice(total)}
                  </strong>
                </div>
              </div>
            </SectionCard>

            {/* DELIVERY ADDRESS */}

            <SectionCard title="Delivery Address" icon="⌖">
              {address.name ||
              address.address ||
              address.phone ? (
                <>
                  <div
                    className="fw-bold mb-2"
                    style={{ color: DARK }}
                  >
                    {address.name || "Delivery recipient"}
                  </div>

                  {address.phone && (
                    <div className="mb-2">
                      ☎ {address.phone}
                    </div>
                  )}

                  {address.address && (
                    <div className="text-muted">
                      {address.address}
                    </div>
                  )}

                  {address.label && (
                    <span
                      className="badge rounded-pill mt-3 px-3 py-2"
                      style={{
                        background: "#f0e8ff",
                        color: PURPLE,
                      }}
                    >
                      ⌂ {address.label}
                    </span>
                  )}
                </>
              ) : (
                <div className="text-muted">
                  <p className="mb-2">
                    The delivery address was not included in
                    the order response.
                  </p>

                  <button
                    className="btn btn-sm btn-outline-secondary"
                    onClick={() =>
                      navigate("/customer/addresses")
                    }
                  >
                    View Saved Addresses
                  </button>
                </div>
              )}
            </SectionCard>

            {/* LIVE DELIVERY TRACKING */}

            {showLiveTracking && (
              <SectionCard
                title="Live Delivery Tracking"
                icon="⌖"
              >
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                  <div className="small text-muted">
                    Your delivery partner's location updates automatically.
                  </div>

                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    onClick={() =>
                      fetchLiveTracking(orderId, true)
                    }
                    disabled={trackingLoading}
                  >
                    ↻ {trackingLoading ? "Refreshing..." : "Refresh Map"}
                  </button>
                </div>

                {trackingError && (
                  <div className="alert alert-warning py-2 small">
                    {trackingError}
                  </div>
                )}

                {trackingLoading && !liveTracking && (
                  <div className="text-center py-4">
                    <div
                      className="spinner-border spinner-border-sm"
                      style={{ color: PURPLE }}
                    />

                    <div className="small text-muted mt-2">
                      Loading live tracking...
                    </div>
                  </div>
                )}

                {liveTracking ? (
                  <LiveTrackingMap tracking={liveTracking} />
                ) : (
                  !trackingLoading && (
                    <div className="alert alert-light mb-0">
                      Live tracking information is not available yet.
                      Please refresh in a moment.
                    </div>
                  )
                )}

                <div className="small text-muted mt-3">
                  The map refreshes approximately every 5 seconds while this order is active. The delivery partner marker appears only after the backend receives their actual GPS location.
                </div>
              </SectionCard>
            )}
          </div>

          {/* RIGHT COLUMN */}

          <div className="col-lg-4 d-flex flex-column gap-3">
            {/* ORDER TIMELINE */}

            <SectionCard title="Order Timeline" icon="◷">
              {status === "CANCELLED" ||
              status === "REJECTED" ? (
                <div
                  className="p-3 rounded-3"
                  style={{ background: "#f9fafb" }}
                >
                  <span className="fw-bold text-secondary">
                    {status === "REJECTED"
                      ? "Order Rejected"
                      : "Order Cancelled"}
                  </span>

                  <p className="small text-muted mb-0 mt-2">
                    This order will not progress further.
                  </p>
                </div>
              ) : status === "PENDING_PAYMENT" ? (
                <div
                  className="p-3 rounded-3"
                  style={{ background: "#fffbeb" }}
                >
                  <div
                    className="fw-bold"
                    style={{ color: "#92400e" }}
                  >
                    Payment Pending
                  </div>

                  <p className="small mb-0 mt-2">
                    Your online payment has not been confirmed yet.
                  </p>
                </div>
              ) : (
                <div className="position-relative">
                  {tracking.steps.map((step, index) => {
                    const completed =
                      index <= tracking.currentIndex;

                    const current =
                      index === tracking.currentIndex;

                    return (
                      <div
                        key={step.id}
                        className="d-flex gap-3 position-relative"
                        style={{ minHeight: 91 }}
                      >
                        {index < tracking.steps.length - 1 && (
                          <div
                            style={{
                              position: "absolute",
                              left: 15,
                              top: 31,
                              bottom: 0,
                              width: 2,
                              background: completed
                                ? "#86efac"
                                : "#e5e7eb",
                            }}
                          />
                        )}

                        <div
                          className="d-flex align-items-center justify-content-center rounded-circle text-white flex-shrink-0"
                          style={{
                            width: 32,
                            height: 32,
                            background: completed
                              ? PURPLE
                              : "#e5e7eb",
                            color: completed
                              ? "#fff"
                              : "#6b7280",
                            zIndex: 1,
                            fontWeight: 700,
                          }}
                        >
                          {completed ? "✓" : index + 1}
                        </div>

                        <div className="pb-3">
                          <div
                            className="fw-semibold"
                            style={{
                              color: current
                                ? PURPLE
                                : completed
                                ? DARK
                                : "#9ca3af",
                            }}
                          >
                            {step.title}
                          </div>

                          <div className="small text-muted mt-1">
                            {step.description}
                          </div>

                          {current && (
                            <span
                              className="badge mt-2"
                              style={{
                                background: "#eee5ff",
                                color: PURPLE,
                              }}
                            >
                              Current status
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </SectionCard>

            {/* PAYMENT DETAILS */}

            <SectionCard title="Payment Details" icon="▤">
              <div className="d-flex justify-content-between gap-3 mb-3">
                <span className="small text-muted">
                  Payment method
                </span>

                <strong className="small text-end">
                  {method === "COD"
                    ? "Cash on Delivery"
                    : "Razorpay"}
                </strong>
              </div>

              <div className="d-flex justify-content-between gap-3 mb-3">
                <span className="small text-muted">
                  Payment status
                </span>

                {refunded ? (
                  <span
                    className="badge rounded-pill"
                    style={{
                      background: "#dcfce7",
                      color: "#15803d",
                    }}
                  >
                    ✓ Refunded
                  </span>
                ) : refundPending ? (
                  <span
                    className="badge rounded-pill"
                    style={{
                      background: "#fef3c7",
                      color: "#92400e",
                    }}
                  >
                    ⏳ Refund Pending
                  </span>
                ) : refundFailed ? (
                  <span
                    className="badge rounded-pill"
                    style={{
                      background: "#fee2e2",
                      color: "#b91c1c",
                    }}
                  >
                    ⚠ Refund Failed
                  </span>
                ) : paid ? (
                  <span
                    className="badge rounded-pill"
                    style={{
                      background: "#dcfce7",
                      color: "#15803d",
                    }}
                  >
                    ✓ {method === "COD" ? "Cash Collected" : "Paid"}
                  </span>
                ) : (
                  <span
                    className="badge rounded-pill"
                    style={{
                      background: "#fef3c7",
                      color: "#92400e",
                    }}
                  >
                    Pending
                  </span>
                )}
              </div>

              {order.razorpayPaymentId && (
                <div className="mb-3">
                  <div className="small text-muted">
                    Payment ID
                  </div>

                  <div className="small fw-semibold text-break">
                    {order.razorpayPaymentId}
                  </div>
                </div>
              )}

              {order.razorpayOrderId && (
                <div className="mb-3">
                  <div className="small text-muted">
                    Razorpay Order ID
                  </div>

                  <div className="small fw-semibold text-break">
                    {order.razorpayOrderId}
                  </div>
                </div>
              )}

              {order.refundId && (
                <div className="mb-3">
                  <div className="small text-muted">
                    Refund ID
                  </div>

                  <div className="small fw-semibold text-break">
                    {order.refundId}
                  </div>

                  <div className="small mt-1">
                    Refund status:{" "}
                    <strong>
                      {order.refundStatus || "Processing"}
                    </strong>
                  </div>

                  {order.refundDate && (
                    <div className="small mt-1 text-muted">
                      Refund date: {formatDate(order.refundDate)}
                    </div>
                  )}
                </div>
              )}

              <div
                className="p-3 rounded-3 small mt-3"
                style={{
                  background: refunded
                    ? "#f0fdf4"
                    : refundFailed
                    ? "#fef2f2"
                    : refundPending
                    ? "#fffbeb"
                    : "#f3fbf6",
                  color: refunded
                    ? "#166534"
                    : refundFailed
                    ? "#991b1b"
                    : refundPending
                    ? "#92400e"
                    : "#166534",
                }}
              >
                <strong>
                  {refunded
                    ? "✓ Payment refunded"
                    : refundPending
                    ? "⏳ Refund processing"
                    : refundFailed
                    ? "⚠ Refund failed"
                    : paid
                    ? method === "COD"
                      ? "✓ Cash payment collected"
                      : "✓ Payment confirmed"
                    : "Payment not confirmed"}
                </strong>

                <div className="mt-1">
                  {refunded
                    ? `${formatPrice(total)} has been refunded successfully.`
                    : refundPending
                    ? "Your refund has been initiated and is still being processed by Razorpay."
                    : refundFailed
                    ? "Razorpay could not complete the refund. Please contact Food Xpress support."
                    : paid
                    ? method === "COD"
                      ? "The delivery partner collected the cash for this order."
                      : "Your online payment has been marked as successful."
                    : method === "COD"
                    ? "Please pay the delivery person when your order arrives."
                    : "Payment details will update when confirmation is received."}
                </div>
              </div>
            </SectionCard>

            {/* ORDER AGAIN */}

            <div
              className="p-4 text-center"
              style={{
                borderRadius: 16,
                background: "linear-gradient(140deg, #f3eaff, #fff)",
                border: "1px solid #e8dcff",
              }}
            >
              <div style={{ fontSize: 35 }}>🍽️</div>

              <h6
                className="fw-bold mt-2"
                style={{ color: DARK }}
              >
                Hungry again?
              </h6>

              <p className="small text-muted">
                Explore more favourites on Food Xpress.
              </p>

              <button
                className="btn w-100 text-white fw-semibold"
                style={{
                  background: PURPLE,
                  borderRadius: 10,
                }}
                onClick={() => navigate("/customer/home")}
              >
                ↻ Order Again
              </button>
            </div>
          </div>
        </div>
      </>
    );
  };

  /* ============================================================
     RETURN
  ============================================================ */

  return (
    <div
      className="min-vh-100"
      style={{
        background: "#faf9ff",
        color: "#25213c",
        fontFamily: "Arial, sans-serif",
      }}
    >
      {renderHeader()}

      <main className="container-fluid px-3 px-md-4 px-xl-5 py-4">
        <div
          style={{
            maxWidth: 1250,
            margin: "0 auto",
          }}
        >
          {selectedOrder ? (
            renderOrderDetails(selectedOrder)
          ) : (
            renderOrderList()
          )}
        </div>
      </main>
    </div>
  );
}

export default CustomerOrders;
