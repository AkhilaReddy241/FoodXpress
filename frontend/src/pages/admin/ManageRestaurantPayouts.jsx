
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

const API_BASE_URL = import.meta.env.DEV
  ? "http://localhost:8080"
  : "https://foodxpress-fmpb.onrender.com";

const STATUSES = ["ALL", "PENDING", "APPROVED", "REJECTED", "PAID"];

const formatMoney = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const normalizePaymentMethod = (method) => {
  const value = String(method || "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");

  if (["RAZORPAY", "ONLINE"].includes(value)) return "ONLINE";
  if (["COD", "CASH", "CASH_ON_DELIVERY"].includes(value)) return "COD";

  return value || "UNKNOWN";
};

const normalizeStatus = (status) =>
  String(status || "UNKNOWN").trim().toUpperCase();

function ManageRestaurantPayouts() {
  const navigate = useNavigate();

  const [activeView, setActiveView] = useState("ORDERS");

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("ALL");

  const [payouts, setPayouts] = useState([]);
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);

  const [generating, setGenerating] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // API REQUEST
  const request = async (path, options = {}) => {
    const token = localStorage.getItem("adminToken");

    if (!token) {
      navigate("/admin/login", { replace: true });
      throw new Error("Admin session not found. Please log in again.");
    }

    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        ...options.headers,
      },
    });

    const data = await response.json().catch(() => ({}));

    if (response.status === 401) {
      localStorage.removeItem("adminToken");
      localStorage.removeItem("adminName");
      localStorage.removeItem("adminEmail");

      navigate("/admin/login", { replace: true });
      throw new Error("Your admin session has expired. Please log in again.");
    }

    if (!response.ok) {
      throw new Error(
        data.message || data.error || `Request failed (${response.status})`
      );
    }

    return data;
  };

  // LOAD ALL CUSTOMER ORDERS
  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);

    try {
      const data = await request("/api/admin/orders");
      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Unable to load customer orders.");
    } finally {
      setOrdersLoading(false);
    }
  }, [navigate]);

  // LOAD PAYOUT HISTORY
  const loadPayouts = useCallback(async () => {
    setLoading(true);

    try {
      const data = await request("/api/admin/restaurant-payouts");

      const records = Array.isArray(data)
        ? data
        : Array.isArray(data.payouts)
          ? data.payouts
          : [];

      setPayouts(records);
    } catch (err) {
      setError(err.message || "Unable to load restaurant payouts.");
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadOrders();
    loadPayouts();
  }, [loadOrders, loadPayouts]);

  // REFRESH CURRENT VIEW
  const refreshAll = async () => {
    setRefreshing(true);
    setError("");
    setMessage("");

    if (activeView === "ORDERS") {
      await loadOrders();
    } else {
      await loadPayouts();
    }

    setRefreshing(false);
  };

  // ORDER STATUS OPTIONS
  const availableOrderStatuses = useMemo(
    () =>
      [...new Set(orders.map((order) => normalizeStatus(order.status)))].sort(),
    [orders]
  );

  // FILTER CUSTOMER ORDERS
  const filteredOrders = useMemo(() => {
    const searchText = orderSearch.trim().toLowerCase();

    return orders.filter((order) => {
      const restaurantNames = (order.items || [])
        .map((item) => item.restaurantName)
        .filter(Boolean)
        .join(" ");

      const foodNames = (order.items || [])
        .map((item) => item.foodName)
        .filter(Boolean)
        .join(" ");

      const matchesSearch =
        !searchText ||
        [
          order.id,
          order.customerName,
          order.customerEmail,
          order.customerPhone,
          order.recipientName,
          order.deliveryPhone,
          restaurantNames,
          foodNames,
          order.paymentMethod,
          order.paymentStatus,
          order.status,
        ].some((value) =>
          String(value || "").toLowerCase().includes(searchText)
        );

      const matchesStatus =
        orderStatusFilter === "ALL" ||
        normalizeStatus(order.status) === orderStatusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [orders, orderSearch, orderStatusFilter]);

  // ORDER COUNTS
  const orderTotals = useMemo(
    () => ({
      total: orders.length,
      delivered: orders.filter(
        (o) => normalizeStatus(o.status) === "DELIVERED"
      ).length,
      processing: orders.filter((o) =>
        ["PLACED", "PAID", "PREPARING", "OUT_FOR_DELIVERY"].includes(
          normalizeStatus(o.status)
        )
      ).length,
      pendingPayment: orders.filter(
        (o) => normalizeStatus(o.paymentStatus) === "PENDING"
      ).length,
      cancelled: orders.filter((o) =>
        ["CANCELLED", "REJECTED"].includes(normalizeStatus(o.status))
      ).length,
    }),
    [orders]
  );

  // FILTER PAYOUTS
  const filteredPayouts = useMemo(() => {
    if (filter === "ALL") return payouts;

    return payouts.filter(
      (payout) => normalizeStatus(payout.status) === filter
    );
  }, [payouts, filter]);

  // PAYOUT SUMMARY
  const totals = useMemo(() => {
    const normalized = payouts.map((payout) => ({
      ...payout,
      status: normalizeStatus(payout.status),
    }));

    return {
      total: normalized.length,
      pending: normalized.filter((p) => p.status === "PENDING").length,
      approved: normalized.filter((p) => p.status === "APPROVED").length,
      rejected: normalized.filter((p) => p.status === "REJECTED").length,
      paid: normalized.filter((p) => p.status === "PAID").length,

      paidAmount: normalized
        .filter((p) => p.status === "PAID")
        .reduce((sum, p) => sum + Number(p.payoutAmount || 0), 0),

      pendingAmount: normalized
        .filter((p) => ["PENDING", "APPROVED"].includes(p.status))
        .reduce((sum, p) => sum + Number(p.payoutAmount || 0), 0),

      onlineCount: normalized.filter(
        (p) => normalizePaymentMethod(p.paymentMethod) === "ONLINE"
      ).length,

      codCount: normalized.filter(
        (p) => normalizePaymentMethod(p.paymentMethod) === "COD"
      ).length,
    };
  }, [payouts]);

  // RESTAURANT-WISE EARNINGS AND ADMIN COMMISSION
  const earningsSummary = useMemo(() => {
    const restaurantMap = new Map();

    let totalGross = 0;
    let totalDiscount = 0;
    let totalCommission = 0;
    let totalRestaurantShare = 0;

    payouts.forEach((payout) => {
      const restaurantName = payout.restaurantName || "Unknown Restaurant";

      const gross = Number(payout.grossAmount || 0);
      const discount = Number(payout.discountAmount || 0);
      const commission = Number(payout.commissionAmount || 0);
      const restaurantShare = Number(payout.payoutAmount || 0);

      totalGross += gross;
      totalDiscount += discount;
      totalCommission += commission;
      totalRestaurantShare += restaurantShare;

      if (!restaurantMap.has(restaurantName)) {
        restaurantMap.set(restaurantName, {
          restaurantName,
          records: 0,
          grossAmount: 0,
          discountAmount: 0,
          commissionAmount: 0,
          restaurantShare: 0,
        });
      }

      const restaurant = restaurantMap.get(restaurantName);

      restaurant.records += 1;
      restaurant.grossAmount += gross;
      restaurant.discountAmount += discount;
      restaurant.commissionAmount += commission;
      restaurant.restaurantShare += restaurantShare;
    });

    const restaurants = Array.from(restaurantMap.values()).sort(
      (a, b) => b.grossAmount - a.grossAmount
    );

    return {
      restaurants,
      restaurantCount: restaurants.length,
      totalRecords: payouts.length,
      totalGross,
      totalDiscount,
      totalCommission,
      totalRestaurantShare,
    };
  }, [payouts]);

  // GENERATE ELIGIBLE PAYOUTS
  const generatePayouts = async () => {
    if (
      !window.confirm(
        "Generate payouts for all orders that satisfy the existing backend eligibility rules?"
      )
    ) {
      return;
    }

    setGenerating(true);
    setError("");
    setMessage("");

    try {
      const data = await request(
        "/api/admin/restaurant-payouts/generate",
        { method: "POST" }
      );

      setActiveView("PAYOUTS");
      await loadPayouts();

      const count = Number(data.generatedCount || 0);

      setMessage(
        count > 0
          ? `${count} new restaurant payout record(s) generated successfully.`
          : "No new eligible payouts were generated. Your existing payout records are displayed below."
      );
    } catch (err) {
      setError(err.message || "Unable to generate payouts.");
    } finally {
      setGenerating(false);
    }
  };

  // APPROVE PAYOUT
  const approvePayout = async (payoutId) => {
    if (!window.confirm("Approve this restaurant payout?")) return;

    setActionId(payoutId);
    setError("");
    setMessage("");

    try {
      await request(`/api/admin/restaurant-payouts/${payoutId}/approve`, {
        method: "PATCH",
        body: JSON.stringify({ adminNote: "Approved by admin" }),
      });

      setMessage(`Payout #${payoutId} approved successfully.`);
      await loadPayouts();
    } catch (err) {
      setError(err.message || "Unable to approve payout.");
    } finally {
      setActionId(null);
    }
  };

  // REJECT PAYOUT
  const rejectPayout = async (payoutId) => {
    const adminNote = window.prompt(
      "Enter the reason for rejecting this payout:"
    );

    if (adminNote === null) return;

    if (!adminNote.trim()) {
      setError("Please enter a rejection reason.");
      return;
    }

    setActionId(payoutId);
    setError("");
    setMessage("");

    try {
      await request(`/api/admin/restaurant-payouts/${payoutId}/reject`, {
        method: "PATCH",
        body: JSON.stringify({ adminNote: adminNote.trim() }),
      });

      setMessage(`Payout #${payoutId} rejected successfully.`);
      await loadPayouts();
    } catch (err) {
      setError(err.message || "Unable to reject payout.");
    } finally {
      setActionId(null);
    }
  };

  // MARK PAYOUT AS PAID
  const markAsPaid = async (payoutId) => {
    const transactionReference = window.prompt(
      "Enter the actual bank transfer transaction reference:"
    );

    if (transactionReference === null) return;

    if (!transactionReference.trim()) {
      setError("Transaction reference is required.");
      return;
    }

    const paymentNote = window.prompt("Enter an optional payment note:") || "";

    if (
      !window.confirm(
        "Have you completed the actual bank transfer? Only confirm after payment."
      )
    ) {
      return;
    }

    setActionId(payoutId);
    setError("");
    setMessage("");

    try {
      await request(`/api/admin/restaurant-payouts/${payoutId}/paid`, {
        method: "PATCH",
        body: JSON.stringify({
          transactionReference: transactionReference.trim(),
          paymentNote: paymentNote.trim(),
        }),
      });

      setMessage(`Payout #${payoutId} marked as paid.`);
      await loadPayouts();
    } catch (err) {
      setError(err.message || "Unable to record payout payment.");
    } finally {
      setActionId(null);
    }
  };

  const statusClass = (status) =>
    `status-badge status-${String(status || "unknown").toLowerCase()}`;

  const paymentClass = (method) =>
    `payment-badge payment-${normalizePaymentMethod(method).toLowerCase()}`;

  const orderStatusClass = (status) =>
    `order-status-badge order-status-${String(status || "unknown").toLowerCase()}`;

  const paymentStatusClass = (status) =>
    `order-payment-badge order-payment-${String(status || "unknown").toLowerCase()}`;

  return (
    <div className="restaurant-payout-page">
      <style>{`
        * { box-sizing: border-box; }

        .restaurant-payout-page {
          min-height: 100vh;
          background: #f5f2fb;
          color: #24143d;
          font-family: Arial, sans-serif;
        }

        .payout-navbar {
          background: #351078;
          color: white;
          padding: 15px 30px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          flex-wrap: wrap;
          box-shadow: 0 3px 12px rgba(30,10,60,.15);
        }

        .payout-brand {
          font-size: 23px;
          font-weight: 800;
          white-space: nowrap;
        }

        .payout-brand-icon { color: #ff8a00; }
        .payout-brand-xpress { color: #c99bff; }

        .payout-back-btn, .payout-primary-btn, .payout-refresh-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          border-radius: 9px;
          padding: 11px 16px;
          font-weight: 700;
          cursor: pointer;
          transition: .2s ease;
        }

        .payout-back-btn {
          border: 1px solid white;
          background: transparent;
          color: white;
        }

        .payout-back-btn:hover {
          background: white;
          color: #351078;
        }

        .payout-content { padding: 25px 30px 35px; }

        .payout-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 16px;
          margin-bottom: 24px;
        }

        .payout-header h1 {
          margin: 0 0 7px;
          color: #351078;
          font-size: 27px;
        }

        .payout-header p {
          margin: 0;
          color: #71677e;
          line-height: 1.5;
        }

        .payout-header-actions {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
        }

        .payout-primary-btn {
          border: 0;
          background: #641bc2;
          color: white;
        }

        .payout-primary-btn:hover { background: #351078; }

        .payout-refresh-btn {
          border: 1px solid #641bc2;
          background: white;
          color: #641bc2;
        }

        .payout-refresh-btn:hover {
          background: #f0e7ff;
        }

        button:disabled {
          opacity: .55;
          cursor: not-allowed;
        }

        .payout-summary {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 16px;
          margin-bottom: 22px;
        }

        .summary-card, .info-card, .payout-table-card {
          background: white;
          border-radius: 13px;
          box-shadow: 0 3px 14px rgba(45,20,75,.06);
        }

        .summary-card { padding: 20px; }

        .summary-card span, .info-card span {
          display: block;
          color: #766c83;
          font-size: 13px;
          margin-bottom: 10px;
        }

        .summary-card strong {
          color: #351078;
          font-size: 25px;
        }

        .payout-info {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
          margin-bottom: 20px;
        }

        .info-card { padding: 17px 20px; }
        .info-card strong { color: #351078; font-size: 21px; }

        .payout-table-card {
          padding: 20px;
          margin-bottom: 22px;
        }

        .payout-table-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 12px;
          margin-bottom: 18px;
        }

        .payout-table-heading h2 {
          margin: 0;
          font-size: 19px;
          color: #351078;
        }

        .payout-filter, .order-search-input {
          padding: 10px 13px;
          border: 1px solid #d9cce9;
          border-radius: 8px;
          background: white;
          color: #351078;
          max-width: 100%;
        }

        .order-overview-stats {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 12px;
          margin-bottom: 18px;
        }

        .order-stat {
          background: #f8f5ff;
          border: 1px solid #eee5fa;
          border-radius: 10px;
          padding: 13px;
        }

        .order-stat span {
          display: block;
          color: #766c83;
          font-size: 12px;
          margin-bottom: 7px;
        }

        .order-stat strong {
          color: #351078;
          font-size: 21px;
        }

        .order-search-row {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 220px;
          gap: 12px;
          margin-bottom: 17px;
        }

        .order-search-input { width: 100%; min-width: 0; }

        .payout-table-wrap {
          width: 100%;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }

        .payout-table {
          width: 100%;
          min-width: 1400px;
          border-collapse: collapse;
          font-size: 13px;
        }

        .payout-table th {
          background: #f3edfb;
          color: #4b287c;
          text-align: left;
          padding: 13px 11px;
          white-space: nowrap;
        }

        .payout-table td {
          padding: 13px 11px;
          border-bottom: 1px solid #eee8f5;
          vertical-align: middle;
          white-space: nowrap;
        }

        .payout-table tr:hover td { background: #fcfaff; }

        .order-overview-table { min-width: 1250px; }
        .order-overview-table td { white-space: normal; min-width: 100px; }
        .order-overview-table .order-id-cell {
          white-space: nowrap;
          color: #641bc2;
          font-weight: 800;
        }

        .order-customer-name { font-weight: 700; color: #351078; }

        .order-subtext {
          display: block;
          margin-top: 4px;
          color: #81778d;
          font-size: 11px;
          overflow-wrap: anywhere;
        }

        .order-food-list {
          max-width: 260px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .order-status-badge, .order-payment-badge,
        .status-badge, .payment-badge {
          display: inline-block;
          border-radius: 20px;
          padding: 6px 10px;
          font-size: 11px;
          font-weight: 700;
          white-space: nowrap;
        }

        .order-status-delivered, .order-payment-paid, .status-paid {
          background: #dcf6e5; color: #176b36;
        }

        .order-status-cancelled, .order-status-rejected,
        .order-payment-failed, .status-rejected {
          background: #ffe2e2; color: #a21c1c;
        }

        .order-status-out_for_delivery {
          background: #e0f0ff; color: #155b99;
        }

        .order-status-preparing, .order-status-pending,
        .order-status-pending_payment, .order-payment-pending,
        .status-pending {
          background: #fff2d6; color: #946000;
        }

        .order-status-placed, .order-status-paid,
        .order-payment-success, .status-approved {
          background: #e7e0ff; color: #5426a0;
        }

        .order-payment-refunded, .payment-online {
          background: #e0f0ff; color: #155b99;
        }

        .payment-cod {
          background: #fff0d9; color: #995900;
        }

        .payment-unknown {
          background: #eee8f5; color: #62536f;
        }

        .payout-actions {
          display: flex;
          gap: 7px;
          flex-wrap: wrap;
          min-width: 145px;
        }

        .action-btn {
          border: 0;
          border-radius: 6px;
          padding: 8px 10px;
          color: white;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .approve-btn { background: #25834b; }
        .reject-btn { background: #c43b43; }
        .paid-btn { background: #641bc2; }

        .payout-muted { color: #81778d; font-size: 12px; }

        .payout-empty {
          text-align: center;
          padding: 35px 12px;
          color: #81778d;
        }

        .payout-alert {
          padding: 13px 16px;
          border-radius: 9px;
          margin-bottom: 16px;
          font-size: 14px;
          overflow-wrap: anywhere;
        }

        .payout-error { background: #ffe8e8; color: #a32121; }
        .payout-success { background: #e6f8ec; color: #176b36; }

        .payout-section-note {
          color: #81778d;
          font-size: 12px;
          line-height: 1.5;
          margin: 6px 0 16px;
        }

        .earnings-intro {
          background: white;
          border-left: 4px solid #641bc2;
          border-radius: 9px;
          padding: 15px 18px;
          color: #655775;
          font-size: 13px;
          line-height: 1.6;
          margin-bottom: 18px;
        }

        .earnings-highlight {
          background: linear-gradient(120deg, #351078, #641bc2);
          color: white;
        }

        .earnings-highlight span, .earnings-highlight strong {
          color: white;
        }

        .restaurant-earnings-table { min-width: 950px; }

        .payout-footer {
          background: #351078;
          color: white;
          padding: 16px 30px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 10px;
          font-size: 12px;
        }

        @media (max-width: 1000px) {
          .order-overview-stats { grid-template-columns: repeat(3, 1fr); }
        }

        @media (max-width: 850px) {
          .payout-summary { grid-template-columns: repeat(2, 1fr); }
          .payout-content { padding: 20px 18px 28px; }
          .payout-navbar { padding: 14px 18px; }
          .order-search-row { grid-template-columns: 1fr; }
        }

        @media (max-width: 600px) {
          .order-overview-stats { grid-template-columns: repeat(2, 1fr); }
          .payout-header-actions { width: 100%; }
          .payout-header-actions button { flex: 1; }
        }

        @media (max-width: 480px) {
          .payout-summary { gap: 9px; }
          .summary-card { padding: 14px; }
          .summary-card strong { font-size: 20px; }
          .payout-header h1 { font-size: 22px; }
          .payout-table-card { padding: 13px; }
          .payout-navbar { padding: 13px 14px; }
          .payout-brand { font-size: 20px; }
          .payout-content { padding: 16px 12px 24px; }
          .payout-info { grid-template-columns: 1fr; }
          .payout-footer {
            padding: 14px;
            flex-direction: column;
            align-items: flex-start;
          }
          .payout-back-btn { width: 100%; }
          .payout-header-actions { flex-direction: column; }
          .payout-header-actions button { width: 100%; }
        }
      `}</style>

      {/* NAVBAR */}
      <nav className="payout-navbar">
        <div className="payout-brand">
          <span className="payout-brand-icon">♨️</span>{" "}
          Food <span className="payout-brand-xpress">Xpress</span>
        </div>

        <button
          type="button"
          className="payout-back-btn"
          onClick={() => navigate("/admin/dashboard")}
        >
          ← Back to Dashboard
        </button>
      </nav>

      <main className="payout-content">
        {/* PAGE HEADER */}
        <div className="payout-header">
          <div>
            <h1>
              {activeView === "ORDERS"
                ? "Restaurant Payouts"
                : activeView === "EARNINGS"
                  ? "Restaurant & Admin Earnings"
                  : "Restaurant Payout Management"}
            </h1>

            <p>
              {activeView === "ORDERS"
                ? "View all customer orders and their payment and delivery status."
                : activeView === "EARNINGS"
                  ? "View restaurant-wise earnings and Food Xpress commission."
                  : "Review generated restaurant payouts and manage payments."}
            </p>
          </div>

          <div className="payout-header-actions">
            
{activeView === "PAYOUTS" && (
  <button
    type="button"
    className="payout-primary-btn"
    onClick={() => navigate("/admin/restaurant-payout-analytics")}
  >
    📊 View Analytics
  </button>
)}

            <button
              type="button"
              className="payout-refresh-btn"
              onClick={refreshAll}
              disabled={refreshing || generating || ordersLoading || loading}
            >
              {refreshing ? "Refreshing..." : "↻ Refresh"}
            </button>

            {activeView === "PAYOUTS" && (
              <button
                type="button"
                className="payout-refresh-btn"
                onClick={() => {
                  setActiveView("EARNINGS");
                  setError("");
                  setMessage("");
                }}
              >
                Restaurant & Admin Earnings
              </button>
            )}

            {activeView !== "ORDERS" && (
              <button
                type="button"
                className="payout-refresh-btn"
                onClick={() => {
                  setActiveView("ORDERS");
                  setError("");
                  setMessage("");
                }}
              >
                ← All Orders
              </button>
            )}

            {activeView === "ORDERS" && (
              <button
                type="button"
                className="payout-primary-btn"
                onClick={generatePayouts}
                disabled={generating}
              >
                {generating ? "Generating..." : "Generate Eligible Payouts"}
              </button>
            )}

            {activeView === "EARNINGS" && (
              <button
                type="button"
                className="payout-refresh-btn"
                onClick={() => setActiveView("PAYOUTS")}
              >
                ← Payout Management
              </button>
            )}
          </div>
        </div>

        {/* ALERTS */}
        {error && (
          <div className="payout-alert payout-error" role="alert">
            {error}
          </div>
        )}

        {message && (
          <div className="payout-alert payout-success" role="status">
            {message}
          </div>
        )}

        {/* ALL ORDERS VIEW */}
        {activeView === "ORDERS" && (
          <section className="payout-table-card">
            <div className="payout-table-heading">
              <div>
                <h2>All Orders Overview</h2>
                <p className="payout-section-note">
                  All customer orders are shown here, regardless of delivery
                  status or payment status. This list does not create payouts.
                </p>
              </div>
            </div>

            <div className="order-overview-stats">
              <div className="order-stat">
                <span>Total Orders</span>
                <strong>{orderTotals.total}</strong>
              </div>
              <div className="order-stat">
                <span>Delivered</span>
                <strong>{orderTotals.delivered}</strong>
              </div>
              <div className="order-stat">
                <span>Processing</span>
                <strong>{orderTotals.processing}</strong>
              </div>
              <div className="order-stat">
                <span>Pending Payment</span>
                <strong>{orderTotals.pendingPayment}</strong>
              </div>
              <div className="order-stat">
                <span>Cancelled / Rejected</span>
                <strong>{orderTotals.cancelled}</strong>
              </div>
            </div>

            <div className="order-search-row">
              <input
                type="text"
                className="order-search-input"
                placeholder="Search order ID, customer, restaurant, food or payment..."
                value={orderSearch}
                onChange={(event) => setOrderSearch(event.target.value)}
              />

              <select
                className="payout-filter"
                value={orderStatusFilter}
                onChange={(event) => setOrderStatusFilter(event.target.value)}
              >
                <option value="ALL">All Order Statuses</option>
                {availableOrderStatuses.map((status) => (
                  <option value={status} key={status}>
                    {status.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </div>

            <div className="payout-table-heading">
              <h2>Customer Orders ({filteredOrders.length})</h2>
            </div>

            {ordersLoading ? (
              <div className="payout-empty">Loading all customer orders...</div>
            ) : filteredOrders.length === 0 ? (
              <div className="payout-empty">
                {orders.length === 0
                  ? "No customer orders found."
                  : "No orders match your search or selected status."}
              </div>
            ) : (
              <div className="payout-table-wrap">
                <table className="payout-table order-overview-table">
                  <thead>
                    <tr>
                      <th>Order ID</th>
                      <th>Customer</th>
                      <th>Restaurant</th>
                      <th>Food Items</th>
                      <th>Order Date</th>
                      <th>Order Amount</th>
                      <th>Order Status</th>
                      <th>Payment Method</th>
                      <th>Payment Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredOrders.map((order) => {
                      const orderStatus = normalizeStatus(order.status);
                      const paymentStatus = normalizeStatus(order.paymentStatus);
                      const paymentMethod = normalizePaymentMethod(
                        order.paymentMethod
                      );

                      const restaurantNames = [
                        ...new Set(
                          (order.items || [])
                            .map((item) => item.restaurantName)
                            .filter(Boolean)
                        ),
                      ];

                      const foodNames = (order.items || [])
                        .map((item) => {
                          const quantity = item.quantity
                            ? ` × ${item.quantity}`
                            : "";
                          return `${item.foodName || "Food item"}${quantity}`;
                        })
                        .join(", ");

                      return (
                        <tr key={order.id}>
                          <td className="order-id-cell">#{order.id}</td>

                          <td>
                            <span className="order-customer-name">
                              {order.customerName || order.recipientName || "—"}
                            </span>
                            <span className="order-subtext">
                              {order.customerEmail || "—"}
                            </span>
                            <span className="order-subtext">
                              {order.customerPhone || order.deliveryPhone || "—"}
                            </span>
                          </td>

                          <td>
                            <div className="order-food-list">
                              {restaurantNames.length
                                ? restaurantNames.join(", ")
                                : "—"}
                            </div>
                          </td>

                          <td>
                            <div className="order-food-list">
                              {foodNames || "—"}
                            </div>
                            <span className="order-subtext">
                              {(order.items || []).length} item types
                            </span>
                          </td>

                          <td>{formatDateTime(order.orderDate)}</td>
                          <td>
                            <strong>{formatMoney(order.totalAmount)}</strong>
                          </td>

                          <td>
                            <span className={orderStatusClass(orderStatus)}>
                              {orderStatus.replaceAll("_", " ")}
                            </span>
                          </td>

                          <td>
                            <span className={paymentClass(paymentMethod)}>
                              {paymentMethod}
                            </span>
                          </td>

                          <td>
                            <span className={paymentStatusClass(paymentStatus)}>
                              {paymentStatus}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* PAYOUT MANAGEMENT VIEW */}
        {activeView === "PAYOUTS" && (
          <>
            <div className="payout-table-heading">
              <h2 style={{ color: "#351078", margin: 0 }}>
                Restaurant Payout Management
              </h2>
            </div>

            <div className="payout-summary">
              <div className="summary-card">
                <span>Total Payout Records</span>
                <strong>{totals.total}</strong>
              </div>
              <div className="summary-card">
                <span>Pending</span>
                <strong>{totals.pending}</strong>
              </div>
              <div className="summary-card">
                <span>Approved</span>
                <strong>{totals.approved}</strong>
              </div>
              <div className="summary-card">
                <span>Paid</span>
                <strong>{totals.paid}</strong>
              </div>
            </div>

            <div className="payout-info">
              <div className="info-card">
                <span>Pending + Approved Amount</span>
                <strong>{formatMoney(totals.pendingAmount)}</strong>
              </div>
              <div className="info-card">
                <span>Total Paid to Restaurants</span>
                <strong>{formatMoney(totals.paidAmount)}</strong>
              </div>
              <div className="info-card">
                <span>Online Payout Records</span>
                <strong>{totals.onlineCount}</strong>
              </div>
              <div className="info-card">
                <span>COD Payout Records</span>
                <strong>{totals.codCount}</strong>
              </div>
            </div>

            <section className="payout-table-card">
              <div className="payout-table-heading">
                <div>
                  <h2>Restaurant Payout History</h2>
                  <p className="payout-section-note">
                    Only payout records generated by the backend's existing
                    eligibility rules appear in this history.
                  </p>
                </div>

                <select
                  className="payout-filter"
                  value={filter}
                  onChange={(event) => setFilter(event.target.value)}
                >
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status === "ALL" ? "All Payouts" : status}
                    </option>
                  ))}
                </select>
              </div>

              {loading ? (
                <div className="payout-empty">Loading restaurant payouts...</div>
              ) : filteredPayouts.length === 0 ? (
                <div className="payout-empty">
                  No {filter === "ALL" ? "" : filter.toLowerCase()} payouts found.
                </div>
              ) : (
                <div className="payout-table-wrap">
                  <table className="payout-table">
                    <thead>
                      <tr>
                        <th>Payout ID</th>
                        <th>Restaurant</th>
                        <th>Order ID</th>
                        <th>Payment Method</th>
                        <th>Gross</th>
                        <th>Discount</th>
                        <th>Commission</th>
                        <th>Tier</th>
                        <th>Restaurant Share</th>
                        <th>Status</th>
                        <th>Transaction Reference</th>
                        <th>Action</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredPayouts.map((payout) => {
                        const paymentMethod = normalizePaymentMethod(
                          payout.paymentMethod
                        );
                        const status = normalizeStatus(payout.status);

                        return (
                          <tr key={payout.id}>
                            <td>#{payout.id}</td>
                            <td>
                              <strong>{payout.restaurantName || "Restaurant"}</strong>
                            </td>
                            <td>#{payout.orderId ?? "—"}</td>
                            <td>
                              <span className={paymentClass(paymentMethod)}>
                                {paymentMethod}
                              </span>
                            </td>
                            <td>{formatMoney(payout.grossAmount)}</td>
                            <td>{formatMoney(payout.discountAmount)}</td>
                            <td>
                              <strong>
                                {formatMoney(payout.commissionAmount)}
                              </strong>
                              <div className="payout-muted">
                                {payout.commissionRate ?? 0}% commission
                              </div>
                            </td>
                            <td>{payout.commissionTier || "—"}</td>
                            <td>
                              <strong>{formatMoney(payout.payoutAmount)}</strong>
                            </td>
                            <td>
                              <span className={statusClass(status)}>
                                {status}
                              </span>
                            </td>
                            <td>{payout.transactionReference || "—"}</td>
                            <td>
                              <div className="payout-actions">
                                {status === "PENDING" && (
                                  <>
                                    <button
                                      type="button"
                                      className="action-btn approve-btn"
                                      disabled={actionId === payout.id}
                                      onClick={() => approvePayout(payout.id)}
                                    >
                                      Approve
                                    </button>
                                    <button
                                      type="button"
                                      className="action-btn reject-btn"
                                      disabled={actionId === payout.id}
                                      onClick={() => rejectPayout(payout.id)}
                                    >
                                      Reject
                                    </button>
                                  </>
                                )}

                                {status === "APPROVED" && (
                                  <button
                                    type="button"
                                    className="action-btn paid-btn"
                                    disabled={actionId === payout.id}
                                    onClick={() => markAsPaid(payout.id)}
                                  >
                                    Record Bank Transfer
                                  </button>
                                )}

                                {["PAID", "REJECTED"].includes(status) && (
                                  <span className="payout-muted">No action</span>
                                )}

                                {actionId === payout.id && (
                                  <span className="payout-muted">
                                    Processing...
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}

        {/* RESTAURANT AND ADMIN EARNINGS VIEW */}
        {activeView === "EARNINGS" && (
          <>
            <div className="earnings-intro">
              This report summarizes the commission and restaurant share
              recorded in your existing generated payout records. It does not
              include orders that have not yet generated a payout record.
            </div>

            <div className="payout-summary">
              <div className="summary-card">
                <span>Restaurants with Payouts</span>
                <strong>{earningsSummary.restaurantCount}</strong>
              </div>

              <div className="summary-card">
                <span>Total Payout Records</span>
                <strong>{earningsSummary.totalRecords}</strong>
              </div>

              <div className="summary-card">
                <span>Total Order Gross</span>
                <strong>{formatMoney(earningsSummary.totalGross)}</strong>
              </div>

              <div className="summary-card earnings-highlight">
                <span>Food Xpress Admin Commission</span>
                <strong>{formatMoney(earningsSummary.totalCommission)}</strong>
              </div>
            </div>

            <div className="payout-info">
              <div className="info-card">
                <span>Total Discounts</span>
                <strong>{formatMoney(earningsSummary.totalDiscount)}</strong>
              </div>

              <div className="info-card">
                <span>Total Restaurant Share</span>
                <strong>
                  {formatMoney(earningsSummary.totalRestaurantShare)}
                </strong>
              </div>
            </div>

            <section className="payout-table-card">
              <div className="payout-table-heading">
                <div>
                  <h2>Restaurant-wise Earnings</h2>
                  <p className="payout-section-note">
                    Commission and restaurant share are calculated from the
                    payout records available for each restaurant.
                  </p>
                </div>
              </div>

              {loading ? (
                <div className="payout-empty">
                  Loading restaurant earnings...
                </div>
              ) : earningsSummary.restaurants.length === 0 ? (
                <div className="payout-empty">
                  No generated payout records are available yet. Generate
                  eligible payouts first.
                </div>
              ) : (
                <div className="payout-table-wrap">
                  <table className="payout-table restaurant-earnings-table">
                    <thead>
                      <tr>
                        <th>Restaurant</th>
                        <th>Payout Records</th>
                        <th>Gross Amount</th>
                        <th>Discount</th>
                        <th>Admin Commission</th>
                        <th>Restaurant Share</th>
                      </tr>
                    </thead>

                    <tbody>
                      {earningsSummary.restaurants.map((restaurant) => (
                        <tr key={restaurant.restaurantName}>
                          <td>
                            <strong>{restaurant.restaurantName}</strong>
                          </td>
                          <td>{restaurant.records}</td>
                          <td>{formatMoney(restaurant.grossAmount)}</td>
                          <td>{formatMoney(restaurant.discountAmount)}</td>
                          <td>
                            <strong>
                              {formatMoney(restaurant.commissionAmount)}
                            </strong>
                          </td>
                          <td>
                            <strong>
                              {formatMoney(restaurant.restaurantShare)}
                            </strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>

                    <tfoot>
                      <tr>
                        <th>Total</th>
                        <th>{earningsSummary.totalRecords}</th>
                        <th>{formatMoney(earningsSummary.totalGross)}</th>
                        <th>{formatMoney(earningsSummary.totalDiscount)}</th>
                        <th>
                          {formatMoney(earningsSummary.totalCommission)}
                        </th>
                        <th>
                          {formatMoney(earningsSummary.totalRestaurantShare)}
                        </th>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <footer className="payout-footer">
        <span>
          <span style={{ color: "#ff8a00" }}>♨</span> Food Xpress Admin Panel
        </span>
        <span>Restaurant Payout Management</span>
        <span>© {new Date().getFullYear()} Food Xpress</span>
      </footer>
    </div>
  );
}

export default ManageRestaurantPayouts;
