
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV
    ? "http://localhost:8080"
    : "https://foodxpress-fmpb.onrender.com");

const PURPLE = "#641bc2";
const DARK_PURPLE = "#351078";

// ORDER STATUS COLORS
const ORDER_STATUS_COLORS = {
  DELIVERED: "#22C55E",
  COMPLETED: "#16A34A",
  CANCELLED: "#EF4444",
  PENDING: "#F59E0B",
  PROCESSING: "#3B82F6",
  CONFIRMED: "#06B6D4",
  ACCEPTED: "#8B5CF6",
  OUT_FOR_DELIVERY: "#F97316",
  ON_THE_WAY: "#0EA5E9",
  PAID: "#9333EA",
  PENDING_PAYMENT: "#DB2777",
  PREPARING: "#B45309",
  UNKNOWN: "#6B7280",
};

// PAYMENT METHOD COLORS
const PAYMENT_METHOD_COLORS = {
  COD: "#EAB308",
  CASH_ON_DELIVERY: "#FB7185",
  RAZORPAY: "#2563EB",
  ONLINE: "#14B8A6",
  CARD: "#A855F7",
  UPI: "#84CC16",
  UNKNOWN: "#9CA3AF",
};

// PAYMENT STATUS COLORS
const PAYMENT_STATUS_COLORS = {
  PAID: "#10B981",
  SUCCESS: "#15803D",
  PENDING: "#D97706",
  FAILED: "#BE123C",
  REFUNDED: "#1D4ED8",
  UNKNOWN: "#78716C",
};

function getAdminToken() {
  return (
    localStorage.getItem("adminToken") ||
    sessionStorage.getItem("adminToken")
  );
}

function money(value) {
  const amount = Number(value || 0);

  return `₹${amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getOrderStatus(order) {
  return (
    order?.status ||
    order?.orderStatus ||
    order?.deliveryStatus ||
    "UNKNOWN"
  )
    .toString()
    .trim()
    .toUpperCase();
}

function getPaymentMethod(order) {
  return (
    order?.paymentMethod ||
    order?.paymentType ||
    "UNKNOWN"
  )
    .toString()
    .trim()
    .toUpperCase();
}

function getPaymentStatus(order) {
  return (
    order?.paymentStatus ||
    order?.paymentState ||
    "UNKNOWN"
  )
    .toString()
    .trim()
    .toUpperCase();
}

function getOrderItems(order) {
  return Array.isArray(order?.items) ? order.items : [];
}

function getItemRestaurantId(item) {
  return (
    item?.restaurantId ??
    item?.restaurant?.id ??
    null
  );
}

function getItemRestaurantName(item) {
  const name =
    item?.restaurantName ||
    item?.restaurant?.name ||
    "";

  return typeof name === "string" ? name.trim() : "";
}

function getRestaurantKey(item) {
  const restaurantId = getItemRestaurantId(item);
  const restaurantName = getItemRestaurantName(item);

  if (restaurantId !== null && restaurantId !== undefined) {
    return `id-${restaurantId}`;
  }

  if (restaurantName) {
    return `name-${restaurantName.toLowerCase()}`;
  }

  return "unknown-restaurant";
}

function getRestaurantDisplayName(item) {
  const restaurantName = getItemRestaurantName(item);

  return restaurantName || "Unknown Restaurant";
}

function getOrderDate(order) {
  return (
    order?.orderDate ||
    order?.createdAt ||
    order?.createdDate ||
    order?.date ||
    null
  );
}

function formatDate(dateValue) {
  if (!dateValue) return "—";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getMonthLabel(dateValue) {
  if (!dateValue) return null;

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) return null;

  return date.toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
  });
}

function getMonthKey(dateValue) {
  if (!dateValue) return null;

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) return null;

  return `${date.getFullYear()}-${String(
    date.getMonth() + 1
  ).padStart(2, "0")}`;
}

function getItemRevenue(item) {
  const subtotal = Number(item?.subtotal);

  if (Number.isFinite(subtotal)) {
    return subtotal;
  }

  const unitPrice = Number(item?.unitPrice || 0);
  const quantity = Number(item?.quantity || 0);

  return unitPrice * quantity;
}

function getItemQuantity(item) {
  return Number(item?.quantity || 0);
}

export default function OrderAnalytics() {
  const navigate = useNavigate();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedStatus, setSelectedStatus] = useState("ALL");
  const [selectedPaymentMethod, setSelectedPaymentMethod] =
    useState("ALL");

  useEffect(() => {
    loadOrders();
  }, []);

  async function loadOrders() {
    setLoading(true);
    setError("");

    try {
      const token = getAdminToken();

      if (!token) {
        navigate("/admin/login");
        return;
      }

      const response = await fetch(
        `${API_BASE_URL}/api/admin/orders`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (response.status === 401 || response.status === 403) {
        localStorage.removeItem("adminToken");
        sessionStorage.removeItem("adminToken");
        navigate("/admin/login");
        return;
      }

      if (!response.ok) {
        throw new Error(
          `Unable to load orders (${response.status})`
        );
      }

      const data = await response.json();
      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Order analytics error:", err);
      setError(
        err.message || "Unable to load order analytics."
      );
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }

  const statusOptions = useMemo(() => {
    const values = new Set();

    orders.forEach((order) => {
      values.add(getOrderStatus(order));
    });

    return Array.from(values).sort();
  }, [orders]);

  const paymentMethodOptions = useMemo(() => {
    const values = new Set();

    orders.forEach((order) => {
      values.add(getPaymentMethod(order));
    });

    return Array.from(values).sort();
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const statusMatch =
        selectedStatus === "ALL" ||
        getOrderStatus(order) === selectedStatus;

      const paymentMethodMatch =
        selectedPaymentMethod === "ALL" ||
        getPaymentMethod(order) === selectedPaymentMethod;

      return statusMatch && paymentMethodMatch;
    });
  }, [orders, selectedStatus, selectedPaymentMethod]);

  const statistics = useMemo(() => {
    let totalRevenue = 0;
    let deliveredOrders = 0;
    let cancelledOrders = 0;
    let pendingOrders = 0;
    let outForDeliveryOrders = 0;
    let otherOrders = 0;

    let paidPayments = 0;
    let pendingPayments = 0;
    let failedPayments = 0;
    let refundedPayments = 0;

    let onlineOrders = 0;
    let codOrders = 0;

    filteredOrders.forEach((order) => {
      const total = Number(
        order?.totalAmount ??
          order?.total ??
          order?.grandTotal ??
          0
      );

      if (Number.isFinite(total)) {
        totalRevenue += total;
      }

      const status = getOrderStatus(order);
      const paymentStatus = getPaymentStatus(order);
      const paymentMethod = getPaymentMethod(order);

      if (status === "DELIVERED" || status === "COMPLETED") {
        deliveredOrders++;
      } else if (status === "CANCELLED") {
        cancelledOrders++;
      } else if (
        status === "OUT_FOR_DELIVERY" ||
        status === "ON_THE_WAY"
      ) {
        outForDeliveryOrders++;
      } else if (
        status === "PENDING" ||
        status === "PROCESSING" ||
        status === "CONFIRMED" ||
        status === "ACCEPTED"
      ) {
        pendingOrders++;
      } else {
        otherOrders++;
      }

      if (
        paymentStatus === "PAID" ||
        paymentStatus === "SUCCESS"
      ) {
        paidPayments++;
      } else if (paymentStatus === "PENDING") {
        pendingPayments++;
      } else if (paymentStatus === "FAILED") {
        failedPayments++;
      } else if (paymentStatus === "REFUNDED") {
        refundedPayments++;
      }

      if (
        paymentMethod === "COD" ||
        paymentMethod === "CASH_ON_DELIVERY"
      ) {
        codOrders++;
      } else {
        onlineOrders++;
      }
    });

    return {
      totalOrders: filteredOrders.length,
      totalRevenue,
      deliveredOrders,
      cancelledOrders,
      pendingOrders,
      outForDeliveryOrders,
      otherOrders,
      paidPayments,
      pendingPayments,
      failedPayments,
      refundedPayments,
      onlineOrders,
      codOrders,
    };
  }, [filteredOrders]);

  const orderStatusChartData = useMemo(() => {
    const counts = {};

    filteredOrders.forEach((order) => {
      const status = getOrderStatus(order);
      counts[status] = (counts[status] || 0) + 1;
    });

    return Object.entries(counts).map(([name, value]) => ({
      name,
      value,
    }));
  }, [filteredOrders]);

  const paymentMethodChartData = useMemo(() => {
    const counts = {};

    filteredOrders.forEach((order) => {
      const method = getPaymentMethod(order);
      counts[method] = (counts[method] || 0) + 1;
    });

    return Object.entries(counts).map(([name, value]) => ({
      name,
      value,
    }));
  }, [filteredOrders]);

  const paymentStatusChartData = useMemo(() => {
    const counts = {};

    filteredOrders.forEach((order) => {
      const status = getPaymentStatus(order);
      counts[status] = (counts[status] || 0) + 1;
    });

    return Object.entries(counts).map(([name, value]) => ({
      name,
      value,
    }));
  }, [filteredOrders]);

  const monthlyOrdersData = useMemo(() => {
    const months = {};

    filteredOrders.forEach((order) => {
      const date = getOrderDate(order);
      const key = getMonthKey(date);
      const label = getMonthLabel(date);

      if (!key || !label) return;

      if (!months[key]) {
        months[key] = {
          key,
          month: label,
          orders: 0,
          revenue: 0,
        };
      }

      months[key].orders += 1;

      const total = Number(
        order?.totalAmount ??
          order?.total ??
          order?.grandTotal ??
          0
      );

      if (Number.isFinite(total)) {
        months[key].revenue += total;
      }
    });

    return Object.values(months)
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(-12);
  }, [filteredOrders]);

  const foodRestaurantComparison = useMemo(() => {
    const grouped = {};

    filteredOrders.forEach((order) => {
      getOrderItems(order).forEach((item) => {
        const foodName =
          item?.foodName ||
          item?.name ||
          "Unknown Food";

        const restaurantKey = getRestaurantKey(item);
        const restaurantName = getRestaurantDisplayName(item);

        const groupKey =
          `${foodName.trim().toLowerCase()}__${restaurantKey}`;

        if (!grouped[groupKey]) {
          grouped[groupKey] = {
            id: groupKey,
            foodName,
            restaurantId: getItemRestaurantId(item),
            restaurantName,
            totalUnits: 0,
            totalRevenue: 0,
            totalPrice: 0,
            priceCount: 0,
          };
        }

        const group = grouped[groupKey];
        const quantity = getItemQuantity(item);
        const revenue = getItemRevenue(item);
        const unitPrice = Number(item?.unitPrice || 0);

        group.totalUnits += quantity;
        group.totalRevenue += revenue;

        if (unitPrice > 0) {
          group.totalPrice += unitPrice;
          group.priceCount += 1;
        }
      });
    });

    return Object.values(grouped)
      .map((item) => ({
        ...item,
        averagePrice:
          item.priceCount > 0
            ? item.totalPrice / item.priceCount
            : 0,
      }))
      .sort((a, b) => {
        if (b.totalRevenue !== a.totalRevenue) {
          return b.totalRevenue - a.totalRevenue;
        }

        return a.foodName.localeCompare(b.foodName);
      });
  }, [filteredOrders]);

  const restaurantPerformance = useMemo(() => {
    const grouped = {};

    filteredOrders.forEach((order) => {
      getOrderItems(order).forEach((item) => {
        const restaurantKey = getRestaurantKey(item);
        const restaurantName = getRestaurantDisplayName(item);

        if (!grouped[restaurantKey]) {
          grouped[restaurantKey] = {
            id: restaurantKey,
            restaurantId: getItemRestaurantId(item),
            restaurantName,
            orders: new Set(),
            unitsSold: 0,
            revenue: 0,
          };
        }

        const group = grouped[restaurantKey];

        if (order?.id !== undefined) {
          group.orders.add(order.id);
        } else {
          group.orders.add(
            `${getOrderDate(order)}-${restaurantKey}`
          );
        }

        group.unitsSold += getItemQuantity(item);
        group.revenue += getItemRevenue(item);

        if (
          group.restaurantName === "Unknown Restaurant" &&
          restaurantName !== "Unknown Restaurant"
        ) {
          group.restaurantName = restaurantName;
        }
      });
    });

    return Object.values(grouped)
      .map((restaurant) => ({
        id: restaurant.id,
        restaurantId: restaurant.restaurantId,
        restaurantName: restaurant.restaurantName,
        orders: restaurant.orders.size,
        unitsSold: restaurant.unitsSold,
        revenue: restaurant.revenue,
      }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [filteredOrders]);

  const restaurantChartData = useMemo(() => {
    return restaurantPerformance
      .slice(0, 10)
      .map((restaurant) => ({
        name:
          restaurant.restaurantName.length > 18
            ? `${restaurant.restaurantName.slice(0, 18)}...`
            : restaurant.restaurantName,
        revenue: Number(restaurant.revenue.toFixed(2)),
        orders: restaurant.orders,
        unitsSold: restaurant.unitsSold,
      }));
  }, [restaurantPerformance]);

  const foodItemChartData = useMemo(() => {
    const grouped = {};

    foodRestaurantComparison.forEach((item) => {
      const key = item.foodName;

      if (!grouped[key]) {
        grouped[key] = {
          name: item.foodName,
          revenue: 0,
          unitsSold: 0,
        };
      }

      grouped[key].revenue += item.totalRevenue;
      grouped[key].unitsSold += item.totalUnits;
    });

    return Object.values(grouped)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10)
      .map((item) => ({
        ...item,
        revenue: Number(item.revenue.toFixed(2)),
      }));
  }, [foodRestaurantComparison]);

  const topRestaurant =
    restaurantPerformance.length > 0
      ? restaurantPerformance[0]
      : null;

  const topFood =
    foodItemChartData.length > 0
      ? foodItemChartData[0]
      : null;

  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "linear-gradient(135deg, #f7f3ff 0%, #ffffff 45%, #f5efff 100%)",
      }}
    >
      {/* NAVBAR */}
      <nav
        className="navbar navbar-expand-lg"
        style={{
          background: "linear-gradient(90deg, #351078, #641bc2)",
          padding: "14px 20px",
        }}
      >
        <div className="container-fluid">
          <button
            type="button"
            className="btn text-white fw-bold border-0 p-0"
            onClick={() => navigate("/admin/orders")}
            style={{
              fontSize: "20px",
              background: "transparent",
            }}
          >
            ♨ Food Xpress Admin
          </button>

          <div className="d-flex flex-wrap gap-2 mt-2 mt-lg-0">
            <button
              type="button"
              className="btn btn-light"
              onClick={() => navigate("/admin/orders")}
            >
              ← Manage Orders
            </button>

            <button
              type="button"
              className="btn btn-outline-light"
              onClick={loadOrders}
              disabled={loading}
            >
              {loading ? "Refreshing..." : "Refresh"}
            </button>
          </div>
        </div>
      </nav>

      {/* MAIN */}
      <main className="container-fluid px-3 px-md-4 py-4">
        {/* HEADER */}
        <div className="mb-4">
          <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
            <div>
              <h2
                className="fw-bold mb-1"
                style={{ color: DARK_PURPLE }}
              >
                📊 Order Analytics
              </h2>

              <p className="text-muted mb-0">
                Analyze orders, revenue, restaurants,
                food items and payments.
              </p>
            </div>

            <div
              className="px-3 py-2 rounded-3 text-white"
              style={{
                background:
                  "linear-gradient(135deg, #351078, #641bc2)",
              }}
            >
              <div style={{ fontSize: "12px", opacity: 0.85 }}>
                ANALYZING
              </div>

              <div className="fw-bold" style={{ fontSize: "20px" }}>
                {filteredOrders.length} Orders
              </div>
            </div>
          </div>
        </div>

        {/* ERROR */}
        {error && (
          <div
            className="alert alert-danger d-flex justify-content-between align-items-center flex-wrap gap-2"
            role="alert"
          >
            <span>{error}</span>

            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={loadOrders}
            >
              Try Again
            </button>
          </div>
        )}

        {/* FILTERS */}
        <div
          className="card border-0 shadow-sm mb-4"
          style={{ borderRadius: "16px" }}
        >
          <div className="card-body">
            <div className="row g-3">
              <div className="col-12 col-md-6 col-lg-4">
                <label className="form-label fw-semibold">
                  Order Status
                </label>

                <select
                  className="form-select"
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                >
                  <option value="ALL">All Statuses</option>

                  {statusOptions.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-12 col-md-6 col-lg-4">
                <label className="form-label fw-semibold">
                  Payment Method
                </label>

                <select
                  className="form-select"
                  value={selectedPaymentMethod}
                  onChange={(e) =>
                    setSelectedPaymentMethod(e.target.value)
                  }
                >
                  <option value="ALL">All Payment Methods</option>

                  {paymentMethodOptions.map((method) => (
                    <option key={method} value={method}>
                      {method}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-12 col-lg-4 d-flex align-items-end">
                <button
                  type="button"
                  className="btn w-100 text-white"
                  style={{ background: PURPLE }}
                  onClick={() => {
                    setSelectedStatus("ALL");
                    setSelectedPaymentMethod("ALL");
                  }}
                >
                  Clear Filters
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* KPI CARDS */}
        <div className="row g-3 mb-4">
          <StatCard title="Total Orders" value={statistics.totalOrders} icon="🛒" />
          <StatCard title="Total Revenue" value={money(statistics.totalRevenue)} icon="💰" />
          <StatCard title="Delivered" value={statistics.deliveredOrders} icon="✅" />
          <StatCard title="Cancelled" value={statistics.cancelledOrders} icon="❌" />
          <StatCard title="Pending" value={statistics.pendingOrders} icon="⏳" />
          <StatCard title="Out for Delivery" value={statistics.outForDeliveryOrders} icon="🚴" />
        </div>

        {/* PAYMENT SUMMARY */}
        <div className="row g-3 mb-4">
          <div className="col-12 col-md-4">
            <SummaryCard
              title="Online Orders"
              value={statistics.onlineOrders}
              subtitle="Online payment method"
            />
          </div>

          <div className="col-12 col-md-4">
            <SummaryCard
              title="COD Orders"
              value={statistics.codOrders}
              subtitle="Cash on delivery"
            />
          </div>

          <div className="col-12 col-md-4">
            <SummaryCard
              title="Paid Payments"
              value={statistics.paidPayments}
              subtitle="Successful payments"
            />
          </div>
        </div>

        {/* CHARTS */}
        <div className="row g-4 mb-4">
          {/* ORDER STATUS */}
          <div className="col-12 col-lg-6">
            <ChartCard title="📦 Order Status">
              {orderStatusChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={320}>
                  <PieChart>
                    <Pie
                      data={orderStatusChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={105}
                      label
                    >
                      {orderStatusChartData.map((entry, index) => (
                        <Cell
                          key={index}
                          fill={
                            ORDER_STATUS_COLORS[entry.name] ||
                            ORDER_STATUS_COLORS.UNKNOWN
                          }
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <EmptyChart />
              )}
            </ChartCard>
          </div>

          {/* PAYMENT METHOD */}
          <div className="col-12 col-lg-6">
            <ChartCard title="💳 Payment Method">
              {paymentMethodChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={320}>
                  <PieChart>
                    <Pie
                      data={paymentMethodChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={105}
                      label
                    >
                      {paymentMethodChartData.map((entry, index) => (
                        <Cell
                          key={index}
                          fill={
                            PAYMENT_METHOD_COLORS[entry.name] ||
                            PAYMENT_METHOD_COLORS.UNKNOWN
                          }
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <EmptyChart />
              )}
            </ChartCard>
          </div>

          {/* PAYMENT STATUS */}
          <div className="col-12 col-lg-6">
            <ChartCard title="💰 Payment Status">
              {paymentStatusChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={320}>
                  <PieChart>
                    <Pie
                      data={paymentStatusChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={105}
                      label
                    >
                      {paymentStatusChartData.map((entry, index) => (
                        <Cell
                          key={index}
                          fill={
                            PAYMENT_STATUS_COLORS[entry.name] ||
                            PAYMENT_STATUS_COLORS.UNKNOWN
                          }
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <EmptyChart />
              )}
            </ChartCard>
          </div>

          {/* MONTHLY ORDERS */}
          <div className="col-12 col-lg-6">
            <ChartCard title="📅 Monthly Orders">
              {monthlyOrdersData.length > 0 ? (
                <ResponsiveContainer width="100%" height={320}>
                  <BarChart data={monthlyOrdersData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar
                      dataKey="orders"
                      name="Orders"
                      fill={PURPLE}
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <EmptyChart message="Order date information is not available." />
              )}
            </ChartCard>
          </div>
        </div>

        {/* MONTHLY REVENUE */}
        <div className="row g-4 mb-4">
          <div className="col-12">
            <ChartCard title="📈 Monthly Revenue">
              {monthlyOrdersData.length > 0 ? (
                <ResponsiveContainer width="100%" height={340}>
                  <BarChart data={monthlyOrdersData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip formatter={(value) => money(value)} />
                    <Legend />
                    <Bar
                      dataKey="revenue"
                      name="Revenue"
                      fill={DARK_PURPLE}
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <EmptyChart message="Order date information is not available." />
              )}
            </ChartCard>
          </div>
        </div>

        {/* RESTAURANT PERFORMANCE */}
        <div className="row g-4 mb-4">
          <div className="col-12">
            <ChartCard title="🏪 Restaurant Performance">
              {restaurantChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={380}>
                  <BarChart
                    data={restaurantChartData}
                    layout="vertical"
                    margin={{ left: 40, right: 20 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={140}
                    />
                    <Tooltip formatter={(value) => money(value)} />
                    <Legend />
                    <Bar
                      dataKey="revenue"
                      name="Revenue"
                      fill={PURPLE}
                      radius={[0, 6, 6, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <EmptyChart />
              )}
            </ChartCard>
          </div>
        </div>

        {/* FOOD ITEM PERFORMANCE */}
        <div className="row g-4 mb-4">
          <div className="col-12">
            <ChartCard title="🍽️ Top Food Items by Revenue">
              {foodItemChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={380}>
                  <BarChart data={foodItemChartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip formatter={(value) => money(value)} />
                    <Legend />
                    <Bar
                      dataKey="revenue"
                      name="Revenue"
                      fill={PURPLE}
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <EmptyChart />
              )}
            </ChartCard>
          </div>
        </div>

        {/* FOOD + RESTAURANT COMPARISON */}
        <div className="card border-0 shadow-sm mb-4">
          <div className="card-body p-3 p-md-4">
            <div className="mb-3">
              <h4
                className="fw-bold mb-1"
                style={{ color: DARK_PURPLE }}
              >
                💰 Item Price Comparison Between Restaurants
              </h4>

              <p className="text-muted mb-0">
                Compare the same food item across different restaurants.
              </p>
            </div>

            {foodRestaurantComparison.length === 0 ? (
              <EmptyTable message="No food item data available." />
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead>
                    <tr style={{ background: "#f3edff" }}>
                      <th>Food Item</th>
                      <th>Restaurant</th>
                      <th>Average Price</th>
                      <th>Units Sold</th>
                      <th>Revenue</th>
                    </tr>
                  </thead>

                  <tbody>
                    {foodRestaurantComparison.map((item) => (
                      <tr key={item.id}>
                        <td className="fw-semibold">{item.foodName}</td>

                        <td>
                          <span
                            className="badge rounded-pill"
                            style={{
                              background: "#eee5ff",
                              color: DARK_PURPLE,
                              fontSize: "13px",
                            }}
                          >
                            {item.restaurantName}
                          </span>
                        </td>

                        <td>{money(item.averagePrice)}</td>
                        <td>{item.totalUnits}</td>
                        <td className="fw-bold">
                          {money(item.totalRevenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* RESTAURANT PERFORMANCE TABLE */}
        <div className="card border-0 shadow-sm mb-4">
          <div className="card-body p-3 p-md-4">
            <div className="mb-3">
              <h4
                className="fw-bold mb-1"
                style={{ color: DARK_PURPLE }}
              >
                🏅 Restaurant Performance Comparison
              </h4>

              <p className="text-muted mb-0">
                Restaurants are ranked by generated revenue.
              </p>
            </div>

            {restaurantPerformance.length === 0 ? (
              <EmptyTable message="No restaurant data available." />
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead>
                    <tr style={{ background: "#f3edff" }}>
                      <th>#</th>
                      <th>Restaurant</th>
                      <th>Orders</th>
                      <th>Units Sold</th>
                      <th>Revenue</th>
                    </tr>
                  </thead>

                  <tbody>
                    {restaurantPerformance.map((restaurant, index) => (
                      <tr key={restaurant.id}>
                        <td>
                          <span
                            className="fw-bold"
                            style={{ color: PURPLE }}
                          >
                            #{index + 1}
                          </span>
                        </td>

                        <td className="fw-semibold">
                          {restaurant.restaurantName}
                        </td>

                        <td>{restaurant.orders}</td>
                        <td>{restaurant.unitsSold}</td>

                        <td className="fw-bold">
                          {money(restaurant.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* TOP PERFORMERS */}
        <div className="row g-4 mb-4">
          <div className="col-12 col-md-6">
            <div
              className="card border-0 shadow-sm h-100"
              style={{
                borderRadius: "16px",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  background:
                    "linear-gradient(135deg, #351078, #641bc2)",
                  height: "7px",
                }}
              />

              <div className="card-body p-4">
                <div style={{ fontSize: "32px" }}>🏆</div>

                <div className="text-muted small">
                  TOP RESTAURANT
                </div>

                <h4
                  className="fw-bold mt-1 mb-2"
                  style={{ color: DARK_PURPLE }}
                >
                  {topRestaurant
                    ? topRestaurant.restaurantName
                    : "No Data"}
                </h4>

                {topRestaurant && (
                  <div className="text-muted">
                    {topRestaurant.orders} orders
                    {" • "}
                    {topRestaurant.unitsSold} units
                    {" • "}
                    <strong>
                      {money(topRestaurant.revenue)}
                    </strong>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="col-12 col-md-6">
            <div
              className="card border-0 shadow-sm h-100"
              style={{
                borderRadius: "16px",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  background:
                    "linear-gradient(135deg, #641bc2, #9b59b6)",
                  height: "7px",
                }}
              />

              <div className="card-body p-4">
                <div style={{ fontSize: "32px" }}>🍽️</div>

                <div className="text-muted small">
                  TOP FOOD ITEM
                </div>

                <h4
                  className="fw-bold mt-1 mb-2"
                  style={{ color: DARK_PURPLE }}
                >
                  {topFood ? topFood.name : "No Data"}
                </h4>

                {topFood && (
                  <div className="text-muted">
                    {topFood.unitsSold} units sold
                    {" • "}
                    <strong>
                      {money(topFood.revenue)}
                    </strong>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ORDER DETAILS SUMMARY */}
        <div className="card border-0 shadow-sm mb-4">
          <div className="card-body p-3 p-md-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div>
                <h4
                  className="fw-bold mb-1"
                  style={{ color: DARK_PURPLE }}
                >
                  📋 Order Summary
                </h4>

                <p className="text-muted mb-0">
                  Quick summary of filtered orders.
                </p>
              </div>

              <span
                className="badge rounded-pill px-3 py-2"
                style={{
                  background: "#eee5ff",
                  color: DARK_PURPLE,
                }}
              >
                {filteredOrders.length} Orders
              </span>
            </div>

            {filteredOrders.length === 0 ? (
              <EmptyTable message="No orders match the selected filters." />
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead>
                    <tr style={{ background: "#f3edff" }}>
                      <th>Order ID</th>
                      <th>Date</th>
                      <th>Status</th>
                      <th>Payment</th>
                      <th>Payment Status</th>
                      <th>Total</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredOrders.slice(0, 100).map((order) => (
                      <tr
                        key={
                          order.id ??
                          `${getOrderDate(order)}-${order.orderNumber ?? "unknown"}`
                        }
                      >
                        <td className="fw-semibold">
                          #{order.id ?? "—"}
                        </td>

                        <td>
                          {formatDate(getOrderDate(order))}
                        </td>

                        <td>
                          <StatusBadge
                            value={getOrderStatus(order)}
                          />
                        </td>

                        <td>
                          {getPaymentMethod(order)}
                        </td>

                        <td>
                          <StatusBadge
                            value={getPaymentStatus(order)}
                          />
                        </td>

                        <td className="fw-bold">
                          {money(
                            order?.totalAmount ??
                              order?.total ??
                              order?.grandTotal
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {filteredOrders.length > 100 && (
              <div className="text-muted small mt-2">
                Showing the first 100 orders in the summary table.
              </div>
            )}
          </div>
        </div>
      </main>

      {/* FOOTER */}
      <footer
        className="text-white text-center py-4"
        style={{
          background: "linear-gradient(90deg, #351078, #641bc2)",
        }}
      >
        <div className="container">
          <div className="fw-bold">♨ Food Xpress</div>

          <div
            className="small mt-1"
            style={{ opacity: 0.85 }}
          >
            Admin Order Analytics
          </div>
        </div>
      </footer>

      {/* LOADING OVERLAY */}
      {loading && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(255,255,255,0.72)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div className="text-center">
            <div
              className="spinner-border"
              style={{
                color: PURPLE,
                width: "3rem",
                height: "3rem",
              }}
            />

            <div
              className="fw-semibold mt-3"
              style={{ color: DARK_PURPLE }}
            >
              Loading order analytics...
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ title, value, icon }) {
  return (
    <div className="col-12 col-sm-6 col-lg-4 col-xl-2">
      <div
        className="card border-0 shadow-sm h-100"
        style={{ borderRadius: "16px" }}
      >
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-start gap-2">
            <div>
              <div className="text-muted small">
                {title}
              </div>

              <div
                className="fw-bold mt-1"
                style={{
                  color: "#351078",
                  fontSize: "23px",
                }}
              >
                {value}
              </div>
            </div>

            <div style={{ fontSize: "27px" }}>
              {icon}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ title, value, subtitle }) {
  return (
    <div
      className="card border-0 shadow-sm h-100"
      style={{ borderRadius: "16px" }}
    >
      <div className="card-body">
        <div className="text-muted small">
          {title}
        </div>

        <div
          className="fw-bold"
          style={{
            color: DARK_PURPLE,
            fontSize: "30px",
          }}
        >
          {value}
        </div>

        <div className="text-muted small">
          {subtitle}
        </div>
      </div>
    </div>
  );
}

function ChartCard({ title, children }) {
  return (
    <div
      className="card border-0 shadow-sm h-100"
      style={{ borderRadius: "16px" }}
    >
      <div className="card-body p-3 p-md-4">
        <h4
          className="fw-bold mb-3"
          style={{ color: DARK_PURPLE }}
        >
          {title}
        </h4>

        {children}
      </div>
    </div>
  );
}

function EmptyChart({
  message = "No chart data available.",
}) {
  return (
    <div
      className="d-flex align-items-center justify-content-center text-muted"
      style={{ height: "320px" }}
    >
      {message}
    </div>
  );
}

function EmptyTable({ message }) {
  return (
    <div className="text-center text-muted py-5">
      {message}
    </div>
  );
}

function StatusBadge({ value }) {
  let background = "#eee5ff";
  let color = "#351078";

  if (
    value === "DELIVERED" ||
    value === "COMPLETED" ||
    value === "PAID" ||
    value === "SUCCESS"
  ) {
    background = "#dff7e8";
    color = "#137333";
  } else if (
    value === "CANCELLED" ||
    value === "FAILED"
  ) {
    background = "#ffe3e3";
    color = "#b42318";
  } else if (
    value === "PENDING" ||
    value === "PROCESSING"
  ) {
    background = "#fff3cd";
    color = "#856404";
  } else if (
    value === "OUT_FOR_DELIVERY" ||
    value === "ON_THE_WAY"
  ) {
    background = "#e0f2fe";
    color = "#075985";
  }

  return (
    <span
      className="badge rounded-pill"
      style={{
        background,
        color,
        fontSize: "12px",
        padding: "7px 10px",
      }}
    >
      {value}
    </span>
  );
}
