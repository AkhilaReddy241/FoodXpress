
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const PURPLE = "#641bc2";
const DARK = "#351078";

const API_URL = import.meta.env.DEV
  ? "http://localhost:8080"
  : "https://foodxpress-fmpb.onrender.com";

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
};

const readable = (value) =>
  String(value || "UNKNOWN").replaceAll("_", " ");

function RestaurantEarnings() {
  const navigate = useNavigate();

  const [earnings, setEarnings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const restaurantName =
    localStorage.getItem("restaurantOwnerName") ||
    earnings?.restaurantName ||
    "Restaurant";

  const loadEarnings = useCallback(async (isRefresh = false) => {
    const token = localStorage.getItem("restaurantOwnerToken");

    if (!token) {
      navigate("/restaurant/login");
      return;
    }

    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const response = await fetch(
        `${API_URL}/api/restaurant-owners/payouts`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        }
      );

      if (response.status === 401 || response.status === 403) {
        throw new Error(
          "Your login session is invalid or expired. Please log in again."
        );
      }

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message ||
            `Unable to load restaurant payouts (${response.status}).`
        );
      }

      setEarnings(data);
    } catch (err) {
      setError(err.message || "Unable to load restaurant earnings.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadEarnings();
  }, [loadEarnings]);

  const history = useMemo(() => {
    const rows = Array.isArray(earnings?.payoutHistory)
      ? earnings.payoutHistory
      : [];

    return rows.filter((item) => {
      return (
        statusFilter === "ALL" ||
        String(item.status || "").toUpperCase() === statusFilter
      );
    });
  }, [earnings, statusFilter]);

  const summaryCards = [
    {
      title: "Total Restaurant Earnings",
      value: earnings?.totalPayoutAmount,
      note: `${earnings?.totalPayoutRecords ?? 0} payout records`,
      icon: "₹",
    },
    {
      title: "Amount Received",
      value: earnings?.paidPayoutAmount,
      note: `${earnings?.paidCount ?? 0} payouts paid by admin`,
      icon: "✓",
    },
    {
      title: "Pending Amount",
      value: earnings?.pendingPayoutAmount,
      note: `${earnings?.pendingCount ?? 0} pending payouts`,
      icon: "◷",
    },
    {
      title: "Approved – Awaiting Payment",
      value: earnings?.approvedPayoutAmount,
      note: `${earnings?.approvedCount ?? 0} approved payouts`,
      icon: "↗",
    },
  ];

  const statusStyle = (status) => {
    switch (String(status || "").toUpperCase()) {
      case "PAID":
        return { background: "#e5f8ed", color: "#187744" };
      case "PENDING":
        return { background: "#fff4d9", color: "#946200" };
      case "APPROVED":
        return { background: "#e8f1ff", color: "#1756a9" };
      case "REJECTED":
        return { background: "#ffe8e8", color: "#b42318" };
      default:
        return { background: "#eeeeee", color: "#555555" };
    }
  };

  return (
    <div
      className="restaurant-earnings-page min-vh-100 d-flex flex-column"
      style={{
        background: "#fbfaff",
        color: "#211747",
        fontFamily: "Arial, Helvetica, sans-serif",
      }}
    >
      <style>{`
        .restaurant-earnings-page {
          overflow-x: hidden;
        }

        .restaurant-earnings-page .earnings-card {
          background: #fff;
          border: 1px solid #eee7f7;
          border-radius: 14px;
          box-shadow: 0 3px 12px rgba(53,16,120,.05);
        }

        .restaurant-earnings-page .table-responsive {
          width: 100%;
          overflow-x: auto;
        }

        .restaurant-earnings-page .table-responsive table {
          min-width: 1250px;
        }

        .restaurant-earnings-page .table th {
          white-space: nowrap;
          font-size: 12px;
        }

        .restaurant-earnings-page .page-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
        }

        @media (max-width: 575.98px) {
          .restaurant-earnings-page main {
            padding-left: 10px !important;
            padding-right: 10px !important;
          }

          .restaurant-earnings-page .page-heading {
            align-items: flex-start;
            flex-direction: column;
          }

          .restaurant-earnings-page .dashboard-button {
            width: 100%;
          }
        }
      `}</style>

      {/* SIMPLE NAVBAR */}
      <nav
        className="navbar navbar-dark shadow-sm"
        style={{
          background: DARK,
          borderBottom: `3px solid ${PURPLE}`,
        }}
      >
        <div className="container-fluid px-3 px-lg-4">
          <Link
            to="/restaurant/dashboard"
            className="navbar-brand fw-bold mb-0"
            style={{ fontSize: 25 }}
          >
           ♨️Food <span style={{ color: "#d9a2ff" }}>Xpress</span>
          </Link>

          <Link
            to="/restaurant/dashboard"
            className="btn btn-light fw-semibold dashboard-button"
            style={{
              color: DARK,
              borderRadius: 8,
              padding: "9px 18px",
            }}
          >
            ← Back to Dashboard
          </Link>
        </div>
      </nav>

      {/* MAIN CONTENT */}
      <main className="container-fluid px-3 px-lg-4 py-4 flex-grow-1">

        {/* PAGE TITLE AND REFRESH */}
        <div className="page-heading mb-4">
          <div>
            <h2
              className="fw-bold mb-1"
              style={{ color: DARK }}
            >
              My Restaurant Earnings
            </h2>

            <p className="text-secondary mb-0">
              Welcome, {restaurantName}. Track your commission deductions
              and payments received from Food Xpress.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-primary fw-semibold"
            style={{
              background: PURPLE,
              borderColor: PURPLE,
              padding: "10px 20px",
              borderRadius: 8,
            }}
            onClick={() => loadEarnings(true)}
            disabled={refreshing || loading}
          >
            {refreshing ? "Refreshing..." : "↻ Refresh"}
          </button>
        </div>

        {/* ERROR MESSAGE */}
        {error && (
          <div className="alert alert-warning d-flex flex-wrap justify-content-between align-items-center gap-2">
            <span>{error}</span>

            <div className="d-flex gap-2">
              {error.toLowerCase().includes("log in") && (
                <button
                  className="btn btn-sm btn-outline-dark"
                  onClick={() => navigate("/restaurant/login")}
                >
                  Login
                </button>
              )}

              <button
                className="btn btn-sm btn-outline-dark"
                onClick={() => loadEarnings(true)}
              >
                Try Again
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="earnings-card text-center p-5">
            <div
              className="spinner-border"
              style={{ color: PURPLE }}
            />
            <p className="text-secondary mt-3 mb-0">
              Loading your restaurant earnings...
            </p>
          </div>
        ) : (
          <>
            {/* RESTAURANT DETAILS */}
            <section className="earnings-card p-3 p-md-4 mb-4">
              <div className="d-flex flex-wrap justify-content-between gap-3">
                <div>
                  <div className="small text-secondary mb-1">
                    RESTAURANT
                  </div>

                  <h5
                    className="fw-bold mb-1"
                    style={{ color: DARK }}
                  >
                    {earnings?.restaurantName || restaurantName}
                  </h5>

                  <small className="text-secondary">
                    Restaurant ID: {earnings?.restaurantId ?? "—"}
                  </small>
                </div>

                <div>
                  <div className="small text-secondary mb-1">
                    TOTAL PAYOUT RECORDS
                  </div>

                  <h4
                    className="fw-bold mb-0"
                    style={{ color: PURPLE }}
                  >
                    {earnings?.totalPayoutRecords ?? 0}
                  </h4>
                </div>
              </div>
            </section>

            {/* EARNINGS SUMMARY CARDS */}
            <div className="row g-3 mb-4">
              {summaryCards.map((card) => (
                <div
                  className="col-12 col-md-6 col-xl-3"
                  key={card.title}
                >
                  <section className="earnings-card h-100 p-3 p-lg-4">
                    <div className="d-flex align-items-center gap-3 mb-3">
                      <div
                        className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                        style={{
                          width: 46,
                          height: 46,
                          background: "#f0e6ff",
                          color: PURPLE,
                          fontSize: 23,
                          fontWeight: 700,
                        }}
                      >
                        {card.icon}
                      </div>

                      <div
                        className="fw-semibold"
                        style={{ color: DARK }}
                      >
                        {card.title}
                      </div>
                    </div>

                    <h3
                      className="fw-bold mb-2"
                      style={{
                        color: DARK,
                        fontSize: "clamp(22px, 3vw, 30px)",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {formatCurrency(card.value)}
                    </h3>

                    <small className="text-secondary">
                      {card.note}
                    </small>
                  </section>
                </div>
              ))}
            </div>

            {/* PAYOUT STATUS COUNTS */}
            <div className="row g-3 mb-4">
              {[
                {
                  label: "Pending",
                  value: earnings?.pendingCount,
                  color: "#946200",
                },
                {
                  label: "Approved",
                  value: earnings?.approvedCount,
                  color: "#1756a9",
                },
                {
                  label: "Paid",
                  value: earnings?.paidCount,
                  color: "#187744",
                },
                {
                  label: "Rejected",
                  value: earnings?.rejectedCount,
                  color: "#b42318",
                },
              ].map((item) => (
                <div
                  className="col-6 col-md-3"
                  key={item.label}
                >
                  <section className="earnings-card p-3 text-center">
                    <div className="small text-secondary">
                      {item.label}
                    </div>

                    <div
                      className="fs-3 fw-bold"
                      style={{ color: item.color }}
                    >
                      {item.value ?? 0}
                    </div>

                    <small className="text-secondary">
                      Payouts
                    </small>
                  </section>
                </div>
              ))}
            </div>

            {/* PAYOUT HISTORY */}
            <section className="earnings-card p-3 p-lg-4">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
                <div>
                  <h4
                    className="fw-bold mb-1"
                    style={{ color: DARK }}
                  >
                    Restaurant Payout History
                  </h4>

                  <p className="small text-secondary mb-0">
                    See the commission deducted and the final amount
                    payable for each order.
                  </p>
                </div>

                <select
                  className="form-select form-select-sm"
                  style={{ minWidth: 165 }}
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(event.target.value)
                  }
                  aria-label="Filter payout status"
                >
                  <option value="ALL">All Payouts</option>
                  <option value="PENDING">Pending</option>
                  <option value="APPROVED">Approved</option>
                  <option value="PAID">Paid</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </div>

              <div className="small text-secondary mb-2">
                {history.length} payout record
                {history.length === 1 ? "" : "s"}
              </div>

              {history.length === 0 ? (
                <div className="text-center py-5">
                  <div style={{ fontSize: 42 }}>💰</div>

                  <h6
                    className="fw-bold mt-3"
                    style={{ color: DARK }}
                  >
                    No payout records found
                  </h6>

                  <p className="small text-secondary mb-0">
                    Payout records will appear here after the admin
                    generates eligible restaurant payouts.
                  </p>
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead>
                      <tr>
                        {[
                          "Payout ID",
                          "Order ID",
                          "Payout Date",
                          "Gross Amount",
                          "Discount",
                          "Eligible Amount",
                          "Commission Tier",
                          "Commission Rate",
                          "Commission Amount",
                          "You Receive",
                          "Payout Status",
                          "Paid Date",
                          "Transaction Reference",
                        ].map((heading) => (
                          <th
                            key={heading}
                            className="text-secondary py-3"
                            style={{ background: "#f7f3ff" }}
                          >
                            {heading}
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody>
                      {history.map((item) => (
                        <tr key={item.payoutId}>
                          <td className="fw-semibold">
                            #{item.payoutId ?? "—"}
                          </td>

                          <td
                            className="fw-bold"
                            style={{ color: PURPLE }}
                          >
                            #{item.orderId ?? "—"}
                          </td>

                          <td className="small">
                            {formatDate(item.createdAt)}
                          </td>

                          <td className="fw-semibold">
                            {formatCurrency(item.grossAmount)}
                          </td>

                          <td>
                            {formatCurrency(item.discountAmount)}
                          </td>

                          <td>
                            {formatCurrency(item.eligibleAmount)}
                          </td>

                          <td className="small">
                            {readable(item.commissionTier)}
                          </td>

                          <td className="fw-semibold">
                            {Number(item.commissionRate || 0).toFixed(2)}%
                          </td>

                          <td className="fw-semibold text-danger">
                            − {formatCurrency(item.commissionAmount)}
                          </td>

                          <td
                            className="fw-bold"
                            style={{ color: "#187744" }}
                          >
                            {formatCurrency(item.payoutAmount)}
                          </td>

                          <td>
                            <span
                              className="badge rounded-pill px-3 py-2"
                              style={statusStyle(item.status)}
                            >
                              {readable(item.status)}
                            </span>
                          </td>

                          <td className="small">
                            {formatDate(item.paidAt)}
                          </td>

                          <td className="small">
                            {item.transactionReference || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* EARNINGS INFORMATION */}
            <div
              className="alert mt-4 mb-0 small"
              style={{
                background: "#f3edff",
                border: "1px solid #e5d8ff",
                color: DARK,
              }}
            >
              <strong>How your earnings work:</strong>

              <ul className="mb-2 mt-2">
                <li>
                  Gross amount is the restaurant's original order amount.
                </li>
                <li>
                  Discount is the restaurant's allocated share of the
                  order discount.
                </li>
                <li>
                  Commission is deducted according to the commission
                  rate recorded for that payout.
                </li>
                <li>
                  The "You Receive" amount is the final payout after
                  commission.
                </li>
                <li>
                  Only a payout marked <strong>PAID</strong> is counted
                  as money received from admin.
                </li>
              </ul>

              {earnings?.note}
            </div>
          </>
        )}
      </main>

      {/* FOOTER */}
      <footer className="container-fluid px-3 px-lg-4 d-flex flex-wrap justify-content-between align-items-center gap-2 py-3 small text-secondary border-top">
        <span>
          © {new Date().getFullYear()} Food Xpress. All rights reserved.
        </span>

        <span>
          Good Food · Happy Mood{" "}
          <span style={{ color: PURPLE }}>♥</span>
        </span>
      </footer>
    </div>
  );
}

export default RestaurantEarnings;
