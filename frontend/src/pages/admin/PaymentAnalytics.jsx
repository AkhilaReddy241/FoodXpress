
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

// Unique colors for payment methods
const METHOD_COLORS = {
  COD: "#EAB308",
  CASH_ON_DELIVERY: "#F97316",
  RAZORPAY: "#2563EB",
  ONLINE: "#14B8A6",
  CARD: "#A855F7",
  UPI: "#84CC16",
  UNKNOWN: "#9CA3AF",
};

// Unique colors for payment statuses
const STATUS_COLORS = {
  PAID: "#10B981",
  SUCCESS: "#15803D",
  COMPLETED: "#0F766E",
  PENDING: "#D97706",
  FAILED: "#BE123C",
  REFUNDED: "#1D4ED8",
  PROCESSING: "#7C3AED",
  UNKNOWN: "#78716C",
};

function getAdminToken() {
  return (
    localStorage.getItem("adminToken") ||
    sessionStorage.getItem("adminToken")
  );
}

function getPaymentMethod(payment) {
  return String(
    payment?.paymentMethod ||
    payment?.paymentType ||
    payment?.method ||
    "UNKNOWN"
  ).trim().toUpperCase();
}

function getPaymentStatus(payment) {
  return String(
    payment?.paymentStatus ||
    payment?.status ||
    payment?.paymentState ||
    "UNKNOWN"
  ).trim().toUpperCase();
}

function getPaymentAmount(payment) {
  const value =
    payment?.amount ??
    payment?.totalAmount ??
    payment?.paymentAmount ??
    payment?.paidAmount ??
    payment?.total ??
    0;

  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
}

function getPaymentDate(payment) {
  return (
    payment?.paymentDate ||
    payment?.createdAt ||
    payment?.createdDate ||
    payment?.transactionDate ||
    payment?.date ||
    payment?.orderDate ||
    null
  );
}

function money(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getMonthKey(value) {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  return `${date.getFullYear()}-${String(
    date.getMonth() + 1
  ).padStart(2, "0")}`;
}

function getMonthLabel(value) {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  return date.toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
  });
}

function getPaymentId(payment) {
  return (
    payment?.id ??
    payment?.paymentId ??
    payment?.transactionId ??
    "—"
  );
}

function getOrderId(payment) {
  return (
    payment?.orderId ??
    payment?.order?.id ??
    payment?.customerOrderId ??
    "—"
  );
}

function getCustomerName(payment) {
  return (
    payment?.customerName ||
    payment?.customer?.name ||
    payment?.user?.name ||
    "Customer"
  );
}

function getUniqueColor(name, colorMap, offset = 0) {
  const key = String(name || "UNKNOWN").toUpperCase();

  if (colorMap[key]) return colorMap[key];

  // Deterministic fallback for additional API categories
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = key.charCodeAt(i) + ((hash << 5) - hash);
  }

  const hue = (Math.abs(hash) + offset) % 360;
  return `hsl(${hue}, 68%, 45%)`;
}

function getPaymentRecords(data) {
  if (Array.isArray(data)) return data;

  if (Array.isArray(data?.payments)) return data.payments;
  if (Array.isArray(data?.content)) return data.content;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.transactions)) return data.transactions;
  if (Array.isArray(data?.paymentDetails)) return data.paymentDetails;

  return [];
}

export default function PaymentAnalytics() {
  const navigate = useNavigate();

  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedStatus, setSelectedStatus] = useState("ALL");
  const [selectedMethod, setSelectedMethod] = useState("ALL");

  useEffect(() => {
    loadPayments();
  }, []);

  async function loadPayments() {
    setLoading(true);
    setError("");

    try {
      const token = getAdminToken();

      if (!token) {
        navigate("/admin/login");
        return;
      }

      const response = await fetch(
        `${API_BASE_URL}/api/admin/payments`,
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
          `Unable to load payments (${response.status})`
        );
      }

      const data = await response.json();
      setPayments(getPaymentRecords(data));
    } catch (err) {
      console.error("Payment analytics error:", err);
      setError(err.message || "Unable to load payment analytics.");
      setPayments([]);
    } finally {
      setLoading(false);
    }
  }

  const statusOptions = useMemo(
    () =>
      [...new Set(payments.map(getPaymentStatus))].sort(),
    [payments]
  );

  const methodOptions = useMemo(
    () =>
      [...new Set(payments.map(getPaymentMethod))].sort(),
    [payments]
  );

  const filteredPayments = useMemo(() => {
    return payments.filter((payment) => {
      const statusMatch =
        selectedStatus === "ALL" ||
        getPaymentStatus(payment) === selectedStatus;

      const methodMatch =
        selectedMethod === "ALL" ||
        getPaymentMethod(payment) === selectedMethod;

      return statusMatch && methodMatch;
    });
  }, [payments, selectedStatus, selectedMethod]);

  const statistics = useMemo(() => {
    let totalAmount = 0;
    let paidAmount = 0;
    let pendingAmount = 0;
    let failedAmount = 0;
    let refundedAmount = 0;

    let paidCount = 0;
    let pendingCount = 0;
    let failedCount = 0;
    let refundedCount = 0;
    let codCount = 0;
    let onlineCount = 0;

    filteredPayments.forEach((payment) => {
      const amount = getPaymentAmount(payment);
      const status = getPaymentStatus(payment);
      const method = getPaymentMethod(payment);

      totalAmount += amount;

      if (["PAID", "SUCCESS", "COMPLETED"].includes(status)) {
        paidAmount += amount;
        paidCount++;
      } else if (status === "PENDING" || status === "PROCESSING") {
        pendingAmount += amount;
        pendingCount++;
      } else if (status === "FAILED") {
        failedAmount += amount;
        failedCount++;
      } else if (status === "REFUNDED") {
        refundedAmount += amount;
        refundedCount++;
      }

      if (["COD", "CASH_ON_DELIVERY"].includes(method)) {
        codCount++;
      } else {
        onlineCount++;
      }
    });

    return {
      totalAmount,
      paidAmount,
      pendingAmount,
      failedAmount,
      refundedAmount,
      paidCount,
      pendingCount,
      failedCount,
      refundedCount,
      codCount,
      onlineCount,
      totalPayments: filteredPayments.length,
    };
  }, [filteredPayments]);

  const methodChartData = useMemo(() => {
    const counts = {};

    filteredPayments.forEach((payment) => {
      const method = getPaymentMethod(payment);
      counts[method] = (counts[method] || 0) + 1;
    });

    return Object.entries(counts).map(([name, value]) => ({
      name,
      value,
    }));
  }, [filteredPayments]);

  const statusChartData = useMemo(() => {
    const counts = {};

    filteredPayments.forEach((payment) => {
      const status = getPaymentStatus(payment);
      counts[status] = (counts[status] || 0) + 1;
    });

    return Object.entries(counts).map(([name, value]) => ({
      name,
      value,
    }));
  }, [filteredPayments]);

  const monthlyData = useMemo(() => {
    const grouped = {};

    filteredPayments.forEach((payment) => {
      const date = getPaymentDate(payment);
      const key = getMonthKey(date);
      const label = getMonthLabel(date);

      if (!key || !label) return;

      if (!grouped[key]) {
        grouped[key] = {
          key,
          month: label,
          payments: 0,
          revenue: 0,
        };
      }

      grouped[key].payments++;
      grouped[key].revenue += getPaymentAmount(payment);
    });

    return Object.values(grouped)
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(-12)
      .map((item) => ({
        ...item,
        revenue: Number(item.revenue.toFixed(2)),
      }));
  }, [filteredPayments]);

  const paymentMethodRevenue = useMemo(() => {
    const grouped = {};

    filteredPayments.forEach((payment) => {
      const method = getPaymentMethod(payment);

      if (!grouped[method]) {
        grouped[method] = {
          name: method,
          revenue: 0,
          payments: 0,
        };
      }

      grouped[method].revenue += getPaymentAmount(payment);
      grouped[method].payments++;
    });

    return Object.values(grouped).sort(
      (a, b) => b.revenue - a.revenue
    );
  }, [filteredPayments]);

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(135deg, #f7f3ff, #ffffff 50%, #f5efff)",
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
            className="btn text-white fw-bold border-0 p-0"
            onClick={() => navigate("/admin/payments")}
            style={{ fontSize: "20px", background: "transparent" }}
          >
            ♨ Food Xpress Admin
          </button>

          <div className="d-flex flex-wrap gap-2 mt-2 mt-lg-0">
            <button
              className="btn btn-light"
              onClick={() => navigate("/admin/payments")}
            >
              ← Manage Payments
            </button>

            <button
              className="btn btn-outline-light"
              onClick={loadPayments}
              disabled={loading}
            >
              {loading ? "Refreshing..." : "Refresh"}
            </button>
          </div>
        </div>
      </nav>

      <main className="container-fluid px-3 px-md-4 py-4">
        {/* HEADER */}
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div>
            <h2 className="fw-bold mb-1" style={{ color: DARK_PURPLE }}>
              📊 Payment Analytics
            </h2>
            <p className="text-muted mb-0">
              Monitor payments, revenue, payment methods and transactions.
            </p>
          </div>

          <div
            className="text-white rounded-3 px-3 py-2"
            style={{
              background: "linear-gradient(135deg, #351078, #641bc2)",
            }}
          >
            <div className="small">TOTAL PAYMENTS</div>
            <div className="fw-bold fs-4">
              {statistics.totalPayments}
            </div>
          </div>
        </div>

        {/* ERROR */}
        {error && (
          <div className="alert alert-danger d-flex flex-wrap justify-content-between gap-2">
            <span>{error}</span>
            <button className="btn btn-danger btn-sm" onClick={loadPayments}>
              Try Again
            </button>
          </div>
        )}

        {/* FILTERS */}
        <div className="card border-0 shadow-sm mb-4" style={{ borderRadius: 16 }}>
          <div className="card-body">
            <div className="row g-3">
              <div className="col-12 col-md-5">
                <label className="form-label fw-semibold">Payment Status</label>
                <select
                  className="form-select"
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                >
                  <option value="ALL">All Statuses</option>
                  {statusOptions.map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </div>

              <div className="col-12 col-md-5">
                <label className="form-label fw-semibold">Payment Method</label>
                <select
                  className="form-select"
                  value={selectedMethod}
                  onChange={(e) => setSelectedMethod(e.target.value)}
                >
                  <option value="ALL">All Methods</option>
                  {methodOptions.map((method) => (
                    <option key={method} value={method}>{method}</option>
                  ))}
                </select>
              </div>

              <div className="col-12 col-md-2 d-flex align-items-end">
                <button
                  className="btn w-100 text-white"
                  style={{ background: PURPLE }}
                  onClick={() => {
                    setSelectedStatus("ALL");
                    setSelectedMethod("ALL");
                  }}
                >
                  Clear
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* STATISTICS */}
        <div className="row g-3 mb-4">
          <StatCard title="Total Payments" value={statistics.totalPayments} icon="💳" />
          <StatCard title="Total Amount" value={money(statistics.totalAmount)} icon="💰" />
          <StatCard title="Successful Amount" value={money(statistics.paidAmount)} icon="✅" />
          <StatCard title="Pending Amount" value={money(statistics.pendingAmount)} icon="⏳" />
          <StatCard title="Failed Payments" value={statistics.failedCount} icon="❌" />
          <StatCard title="Refunded Amount" value={money(statistics.refundedAmount)} icon="↩️" />
        </div>

        {/* PAYMENT SUMMARY */}
        <div className="row g-3 mb-4">
          <div className="col-12 col-md-3">
            <SummaryCard title="Successful Payments" value={statistics.paidCount} subtitle="Paid / successful / completed" />
          </div>
          <div className="col-12 col-md-3">
            <SummaryCard title="Pending Payments" value={statistics.pendingCount} subtitle="Awaiting confirmation" />
          </div>
          <div className="col-12 col-md-3">
            <SummaryCard title="COD Payments" value={statistics.codCount} subtitle="Cash on delivery" />
          </div>
          <div className="col-12 col-md-3">
            <SummaryCard title="Online Payments" value={statistics.onlineCount} subtitle="Online payment methods" />
          </div>
        </div>

        {/* PIE CHARTS */}
        <div className="row g-4 mb-4">
          <div className="col-12 col-lg-6">
            <ChartCard title="💳 Payment Methods">
              {methodChartData.length ? (
                <ResponsiveContainer width="100%" height={330}>
                  <PieChart>
                    <Pie
                      data={methodChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={105}
                      label
                    >
                      {methodChartData.map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={getUniqueColor(entry.name, METHOD_COLORS)}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : <EmptyChart />}
            </ChartCard>
          </div>

          <div className="col-12 col-lg-6">
            <ChartCard title="💰 Payment Status">
              {statusChartData.length ? (
                <ResponsiveContainer width="100%" height={330}>
                  <PieChart>
                    <Pie
                      data={statusChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={105}
                      label
                    >
                      {statusChartData.map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={getUniqueColor(entry.name, STATUS_COLORS)}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : <EmptyChart />}
            </ChartCard>
          </div>
        </div>

        {/* MONTHLY PAYMENTS */}
        <div className="row g-4 mb-4">
          <div className="col-12 col-lg-6">
            <ChartCard title="📅 Monthly Payments">
              {monthlyData.length ? (
                <ResponsiveContainer width="100%" height={330}>
                  <BarChart data={monthlyData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Legend />
                    <Bar
                      dataKey="payments"
                      name="Payments"
                      fill={PURPLE}
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : <EmptyChart message="Payment date information is not available." />}
            </ChartCard>
          </div>

          <div className="col-12 col-lg-6">
            <ChartCard title="📈 Monthly Revenue">
              {monthlyData.length ? (
                <ResponsiveContainer width="100%" height={330}>
                  <BarChart data={monthlyData}>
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
              ) : <EmptyChart message="Payment date information is not available." />}
            </ChartCard>
          </div>
        </div>

        {/* METHOD REVENUE */}
        <div className="card border-0 shadow-sm mb-4" style={{ borderRadius: 16 }}>
          <div className="card-body p-3 p-md-4">
            <h4 className="fw-bold mb-3" style={{ color: DARK_PURPLE }}>
              💵 Revenue by Payment Method
            </h4>

            {paymentMethodRevenue.length ? (
              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead>
                    <tr style={{ background: "#f3edff" }}>
                      <th>Payment Method</th>
                      <th>Number of Payments</th>
                      <th>Total Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paymentMethodRevenue.map((item) => (
                      <tr key={item.name}>
                        <td className="fw-semibold">{item.name}</td>
                        <td>{item.payments}</td>
                        <td className="fw-bold">{money(item.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <EmptyTable message="No payment method data available." />}
          </div>
        </div>

        {/* PAYMENT DETAILS */}
        <div className="card border-0 shadow-sm mb-4" style={{ borderRadius: 16 }}>
          <div className="card-body p-3 p-md-4">
            <div className="d-flex flex-wrap justify-content-between gap-2 mb-3">
              <div>
                <h4 className="fw-bold mb-1" style={{ color: DARK_PURPLE }}>
                  📋 Payment Details
                </h4>
                <p className="text-muted mb-0">
                  Transactions matching the selected filters.
                </p>
              </div>
              <span
                className="badge rounded-pill px-3 py-2"
                style={{ background: "#eee5ff", color: DARK_PURPLE }}
              >
                {filteredPayments.length} Payments
              </span>
            </div>

            {filteredPayments.length ? (
              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead>
                    <tr style={{ background: "#f3edff" }}>
                      <th>Payment ID</th>
                      <th>Order ID</th>
                      <th>Customer</th>
                      <th>Date</th>
                      <th>Method</th>
                      <th>Status</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPayments.slice(0, 100).map((payment, index) => (
                      <tr key={getPaymentId(payment) === "—" ? index : getPaymentId(payment)}>
                        <td className="fw-semibold">#{getPaymentId(payment)}</td>
                        <td>#{getOrderId(payment)}</td>
                        <td>{getCustomerName(payment)}</td>
                        <td>{formatDate(getPaymentDate(payment))}</td>
                        <td>{getPaymentMethod(payment)}</td>
                        <td>
                          <StatusBadge value={getPaymentStatus(payment)} />
                        </td>
                        <td className="fw-bold">
                          {money(getPaymentAmount(payment))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <EmptyTable message="No payments match the selected filters." />}

            {filteredPayments.length > 100 && (
              <p className="text-muted small mb-0">
                Showing the first 100 payments.
              </p>
            )}
          </div>
        </div>
      </main>

      {/* FOOTER */}
      <footer
        className="text-white text-center py-4"
        style={{ background: "linear-gradient(90deg, #351078, #641bc2)" }}
      >
        <div className="container">
          <div className="fw-bold">♨ Food Xpress</div>
          <div className="small mt-1" style={{ opacity: 0.85 }}>
            Admin Payment Analytics
          </div>
        </div>
      </footer>

      {/* LOADING */}
      {loading && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(255,255,255,0.72)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div className="text-center">
            <div
              className="spinner-border"
              style={{ color: PURPLE, width: "3rem", height: "3rem" }}
            />
            <div className="fw-semibold mt-3" style={{ color: DARK_PURPLE }}>
              Loading payment analytics...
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
      <div className="card border-0 shadow-sm h-100" style={{ borderRadius: 16 }}>
        <div className="card-body">
          <div className="d-flex justify-content-between gap-2">
            <div>
              <div className="text-muted small">{title}</div>
              <div
                className="fw-bold mt-1"
                style={{ color: DARK_PURPLE, fontSize: 21 }}
              >
                {value}
              </div>
            </div>
            <div style={{ fontSize: 27 }}>{icon}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ title, value, subtitle }) {
  return (
    <div className="card border-0 shadow-sm h-100" style={{ borderRadius: 16 }}>
      <div className="card-body">
        <div className="text-muted small">{title}</div>
        <div className="fw-bold" style={{ color: DARK_PURPLE, fontSize: 30 }}>
          {value}
        </div>
        <div className="text-muted small">{subtitle}</div>
      </div>
    </div>
  );
}

function ChartCard({ title, children }) {
  return (
    <div className="card border-0 shadow-sm h-100" style={{ borderRadius: 16 }}>
      <div className="card-body p-3 p-md-4">
        <h4 className="fw-bold mb-3" style={{ color: DARK_PURPLE }}>
          {title}
        </h4>
        {children}
      </div>
    </div>
  );
}

function EmptyChart({ message = "No chart data available." }) {
  return (
    <div
      className="d-flex align-items-center justify-content-center text-muted"
      style={{ height: 330 }}
    >
      {message}
    </div>
  );
}

function EmptyTable({ message }) {
  return <div className="text-center text-muted py-5">{message}</div>;
}

function StatusBadge({ value }) {
  let background = "#eee5ff";
  let color = DARK_PURPLE;

  if (["PAID", "SUCCESS", "COMPLETED"].includes(value)) {
    background = "#dff7e8";
    color = "#137333";
  } else if (value === "FAILED") {
    background = "#ffe3e3";
    color = "#b42318";
  } else if (["PENDING", "PROCESSING"].includes(value)) {
    background = "#fff3cd";
    color = "#856404";
  } else if (value === "REFUNDED") {
    background = "#dbeafe";
    color = "#1d4ed8";
  }

  return (
    <span
      className="badge rounded-pill"
      style={{ background, color, fontSize: 12, padding: "7px 10px" }}
    >
      {value}
    </span>
  );
}
