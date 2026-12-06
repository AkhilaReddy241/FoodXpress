
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

const API_BASE_URL = import.meta.env.DEV
  ? "http://localhost:8080"
  : "https://foodxpress-fmpb.onrender.com";

const formatMoney = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const normalizeStatus = (status) =>
  String(status || "UNKNOWN").trim().toUpperCase();

function RestaurantPayoutAnalytics() {
  const navigate = useNavigate();

  const [payouts, setPayouts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = localStorage.getItem("adminToken");

      if (!token) {
        navigate("/admin/login", { replace: true });
        return;
      }

      const response = await fetch(
        `${API_BASE_URL}/api/admin/restaurant-payouts`,
        {
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json().catch(() => ({}));

      if (response.status === 401) {
        localStorage.removeItem("adminToken");
        localStorage.removeItem("adminName");
        localStorage.removeItem("adminEmail");
        navigate("/admin/login", { replace: true });
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.message || data.error || "Unable to load payout analytics."
        );
      }

      const records = Array.isArray(data)
        ? data
        : Array.isArray(data.payouts)
          ? data.payouts
          : [];

      setPayouts(records);
    } catch (err) {
      setError(err.message || "Unable to load payout analytics.");
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const analytics = useMemo(() => {
    const restaurantMap = new Map();

    const result = {
      totalRecords: payouts.length,
      totalGross: 0,
      totalDiscount: 0,
      totalCommission: 0,
      totalRestaurantShare: 0,
      pending: 0,
      approved: 0,
      paid: 0,
      rejected: 0,
    };

    payouts.forEach((payout) => {
      const name = payout.restaurantName || "Unknown Restaurant";

      const gross = Number(payout.grossAmount || 0);
      const discount = Number(payout.discountAmount || 0);
      const commission = Number(payout.commissionAmount || 0);
      const share = Number(payout.payoutAmount || 0);

      result.totalGross += gross;
      result.totalDiscount += discount;
      result.totalCommission += commission;
      result.totalRestaurantShare += share;

      const status = normalizeStatus(payout.status);

      if (status === "PENDING") result.pending++;
      if (status === "APPROVED") result.approved++;
      if (status === "PAID") result.paid++;
      if (status === "REJECTED") result.rejected++;

      if (!restaurantMap.has(name)) {
        restaurantMap.set(name, {
          restaurantName: name,
          records: 0,
          grossAmount: 0,
          discountAmount: 0,
          commissionAmount: 0,
          restaurantShare: 0,
        });
      }

      const restaurant = restaurantMap.get(name);

      restaurant.records++;
      restaurant.grossAmount += gross;
      restaurant.discountAmount += discount;
      restaurant.commissionAmount += commission;
      restaurant.restaurantShare += share;
    });

    const restaurants = Array.from(restaurantMap.values()).sort(
      (a, b) => b.grossAmount - a.grossAmount
    );

    return {
      ...result,
      restaurants,
      restaurantCount: restaurants.length,
    };
  }, [payouts]);

  const maxCommission = Math.max(
    1,
    ...analytics.restaurants.map((r) => r.commissionAmount)
  );

  const maxShare = Math.max(
    1,
    ...analytics.restaurants.map((r) => r.restaurantShare)
  );

  const maxStatusCount = Math.max(
    1,
    analytics.pending,
    analytics.approved,
    analytics.paid,
    analytics.rejected
  );

  return (
    <div className="rpa-page">
      <style>{`
        * { box-sizing: border-box; }

        .rpa-page {
          min-height: 100vh;
          background: #f5f2fb;
          color: #281743;
          font-family: Arial, sans-serif;
        }

        .rpa-navbar {
          background: #351078;
          color: white;
          padding: 16px 30px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          flex-wrap: wrap;
          box-shadow: 0 3px 12px rgba(30,10,60,.15);
        }

        .rpa-brand {
          font-size: 23px;
          font-weight: 800;
        }

        .rpa-brand-icon { color: #ff8a00; }
        .rpa-brand-xpress { color: #c99bff; }

        .rpa-back {
          background: transparent;
          color: white;
          border: 1px solid white;
          border-radius: 9px;
          padding: 11px 16px;
          font-weight: 700;
          cursor: pointer;
        }

        .rpa-back:hover {
          background: white;
          color: #351078;
        }

        .rpa-content {
          max-width: 1500px;
          margin: auto;
          padding: 28px 30px 40px;
        }

        .rpa-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          flex-wrap: wrap;
          margin-bottom: 24px;
        }

        .rpa-header h1 {
          color: #351078;
          margin: 0 0 8px;
          font-size: 28px;
        }

        .rpa-header p {
          color: #766c83;
          margin: 0;
          line-height: 1.5;
        }

        .rpa-refresh {
          background: #641bc2;
          color: white;
          border: 0;
          border-radius: 9px;
          padding: 12px 18px;
          font-weight: 700;
          cursor: pointer;
        }

        .rpa-refresh:hover { background: #351078; }
        .rpa-refresh:disabled { opacity: .55; cursor: not-allowed; }

        .rpa-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 16px;
          margin-bottom: 20px;
        }

        .rpa-card {
          background: white;
          border-radius: 13px;
          padding: 20px;
          box-shadow: 0 3px 14px rgba(45,20,75,.06);
          min-width: 0;
        }

        .rpa-card span {
          display: block;
          color: #766c83;
          font-size: 13px;
          margin-bottom: 11px;
        }

        .rpa-card strong {
          color: #351078;
          font-size: 23px;
          overflow-wrap: anywhere;
        }

        .rpa-card.highlight {
          background: linear-gradient(120deg, #351078, #641bc2);
        }

        .rpa-card.highlight span,
        .rpa-card.highlight strong { color: white; }

        .rpa-section {
          background: white;
          border-radius: 13px;
          padding: 21px;
          margin-bottom: 22px;
          box-shadow: 0 3px 14px rgba(45,20,75,.06);
        }

        .rpa-section h2 {
          color: #351078;
          font-size: 19px;
          margin: 0 0 7px;
        }

        .rpa-note {
          color: #81778d;
          font-size: 12px;
          line-height: 1.6;
          margin: 0 0 20px;
        }

        .rpa-table-wrap {
          width: 100%;
          overflow-x: auto;
        }

        .rpa-table {
          width: 100%;
          min-width: 950px;
          border-collapse: collapse;
          font-size: 13px;
        }

        .rpa-table th {
          background: #f3edfb;
          color: #4b287c;
          text-align: left;
          padding: 14px 12px;
          white-space: nowrap;
        }

        .rpa-table td {
          padding: 14px 12px;
          border-bottom: 1px solid #eee8f5;
          white-space: nowrap;
        }

        .rpa-table tbody tr:hover td { background: #fcfaff; }

        .rpa-table tfoot th {
          padding: 14px 12px;
          background: #eee5fa;
          color: #351078;
          text-align: left;
          white-space: nowrap;
        }

        .rpa-charts {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 20px;
          margin-bottom: 22px;
        }

        .rpa-chart {
          background: white;
          border-radius: 13px;
          padding: 21px;
          box-shadow: 0 3px 14px rgba(45,20,75,.06);
          min-width: 0;
        }

        .rpa-chart h2 {
          color: #351078;
          font-size: 18px;
          margin: 0 0 7px;
        }

        .rpa-chart-note {
          color: #81778d;
          font-size: 12px;
          margin: 0 0 22px;
          line-height: 1.5;
        }

        .rpa-bar-row {
          display: grid;
          grid-template-columns: minmax(90px, 140px) minmax(60px, 1fr);
          gap: 12px;
          align-items: center;
          margin: 16px 0;
        }

        .rpa-bar-name {
          color: #514263;
          font-size: 12px;
          overflow-wrap: anywhere;
        }

        .rpa-bar-track {
          height: 15px;
          background: #eee8f5;
          border-radius: 20px;
          overflow: hidden;
        }

        .rpa-bar-fill {
          height: 100%;
          background: #641bc2;
          border-radius: 20px;
          min-width: 2px;
        }

        .rpa-bar-fill.share { background: #25834b; }

        .rpa-bar-value {
          color: #351078;
          font-size: 12px;
          font-weight: 700;
          margin-top: 5px;
          overflow-wrap: anywhere;
        }

        .rpa-status-row {
          margin: 17px 0;
        }

        .rpa-status-heading {
          display: flex;
          justify-content: space-between;
          gap: 10px;
          font-size: 13px;
          color: #514263;
          margin-bottom: 8px;
        }

        .rpa-status-track {
          height: 13px;
          background: #eee8f5;
          border-radius: 20px;
          overflow: hidden;
        }

        .rpa-status-fill {
          height: 100%;
          border-radius: 20px;
        }

        .rpa-status-pending { background: #e6a329; }
        .rpa-status-approved { background: #7250c5; }
        .rpa-status-paid { background: #25834b; }
        .rpa-status-rejected { background: #c43b43; }

        .rpa-empty {
          text-align: center;
          padding: 40px 15px;
          color: #81778d;
        }

        .rpa-error {
          background: #ffe8e8;
          color: #a32121;
          border-radius: 9px;
          padding: 14px 16px;
          margin-bottom: 18px;
        }

        .rpa-footer {
          background: #351078;
          color: white;
          padding: 17px 30px;
          display: flex;
          justify-content: space-between;
          gap: 10px;
          flex-wrap: wrap;
          font-size: 12px;
        }

        @media (max-width: 1000px) {
          .rpa-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }

        @media (max-width: 750px) {
          .rpa-charts { grid-template-columns: 1fr; }
          .rpa-content { padding: 22px 16px 30px; }
        }

        @media (max-width: 480px) {
          .rpa-navbar { padding: 14px; }
          .rpa-brand { font-size: 20px; }
          .rpa-content { padding: 17px 12px 25px; }
          .rpa-header h1 { font-size: 23px; }
          .rpa-grid { gap: 9px; }
          .rpa-card { padding: 14px; }
          .rpa-card strong { font-size: 18px; }
          .rpa-card span { font-size: 12px; }
          .rpa-section, .rpa-chart { padding: 15px; }
          .rpa-footer {
            padding: 14px;
            flex-direction: column;
          }
          .rpa-back { width: 100%; }
        }
      `}</style>

      <nav className="rpa-navbar">
        <div className="rpa-brand">
          <span className="rpa-brand-icon">♨️</span>{" "}
          Food <span className="rpa-brand-xpress">Xpress</span>
        </div>

        <button
          type="button"
          className="rpa-back"
          onClick={() => navigate("/admin/restaurant-payouts")}
        >
          ← Back to Restaurant Payouts
        </button>
      </nav>

      <main className="rpa-content">
        <div className="rpa-header">
          <div>
            <h1>Restaurant Payout Analytics</h1>
            <p>
              Overall restaurant earnings, Food Xpress commission and payout
              performance.
            </p>
          </div>

          <button
            type="button"
            className="rpa-refresh"
            onClick={loadAnalytics}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "↻ Refresh Analytics"}
          </button>
        </div>

        {error && <div className="rpa-error">{error}</div>}

        {loading ? (
          <div className="rpa-section rpa-empty">
            Loading restaurant payout analytics...
          </div>
        ) : payouts.length === 0 ? (
          <div className="rpa-section rpa-empty">
            No restaurant payout records are available yet.
          </div>
        ) : (
          <>
            <div className="rpa-grid">
              <div className="rpa-card">
                <span>Restaurants with Payouts</span>
                <strong>{analytics.restaurantCount}</strong>
              </div>

              <div className="rpa-card">
                <span>Total Payout Records</span>
                <strong>{analytics.totalRecords}</strong>
              </div>

              <div className="rpa-card">
                <span>Total Order Gross Amount</span>
                <strong>{formatMoney(analytics.totalGross)}</strong>
              </div>

              <div className="rpa-card highlight">
                <span>Food Xpress Admin Commission</span>
                <strong>{formatMoney(analytics.totalCommission)}</strong>
              </div>

              <div className="rpa-card">
                <span>Total Discount Amount</span>
                <strong>{formatMoney(analytics.totalDiscount)}</strong>
              </div>

              <div className="rpa-card">
                <span>Total Restaurant Share</span>
                <strong>{formatMoney(analytics.totalRestaurantShare)}</strong>
              </div>

              <div className="rpa-card">
                <span>Pending Payout Records</span>
                <strong>{analytics.pending}</strong>
              </div>

              <div className="rpa-card">
                <span>Paid Payout Records</span>
                <strong>{analytics.paid}</strong>
              </div>
            </div>

            <div className="rpa-charts">
              <section className="rpa-chart">
                <h2>Restaurant-wise Admin Commission</h2>
                <p className="rpa-chart-note">
                  Food Xpress commission amount recorded for each restaurant.
                </p>

                {analytics.restaurants.map((restaurant) => (
                  <div key={restaurant.restaurantName}>
                    <div className="rpa-bar-row">
                      <div className="rpa-bar-name">
                        {restaurant.restaurantName}
                        <div className="rpa-bar-value">
                          {formatMoney(restaurant.commissionAmount)}
                        </div>
                      </div>

                      <div className="rpa-bar-track">
                        <div
                          className="rpa-bar-fill"
                          style={{
                            width: `${
                              (restaurant.commissionAmount / maxCommission) *
                              100
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </section>

              <section className="rpa-chart">
                <h2>Restaurant-wise Earnings</h2>
                <p className="rpa-chart-note">
                  Restaurant share from the generated payout records.
                </p>

                {analytics.restaurants.map((restaurant) => (
                  <div key={restaurant.restaurantName}>
                    <div className="rpa-bar-row">
                      <div className="rpa-bar-name">
                        {restaurant.restaurantName}
                        <div className="rpa-bar-value">
                          {formatMoney(restaurant.restaurantShare)}
                        </div>
                      </div>

                      <div className="rpa-bar-track">
                        <div
                          className="rpa-bar-fill share"
                          style={{
                            width: `${
                              (restaurant.restaurantShare / maxShare) * 100
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </section>

              <section className="rpa-chart">
                <h2>Payout Status Distribution</h2>
                <p className="rpa-chart-note">
                  Number of payout records in each status.
                </p>

                {[
                  ["Pending", analytics.pending, "pending"],
                  ["Approved", analytics.approved, "approved"],
                  ["Paid", analytics.paid, "paid"],
                  ["Rejected", analytics.rejected, "rejected"],
                ].map(([label, count, className]) => (
                  <div className="rpa-status-row" key={label}>
                    <div className="rpa-status-heading">
                      <span>{label}</span>
                      <strong>{count}</strong>
                    </div>
                    <div className="rpa-status-track">
                      <div
                        className={`rpa-status-fill rpa-status-${className}`}
                        style={{
                          width: `${(count / maxStatusCount) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </section>
            </div>

            <section className="rpa-section">
              <h2>Restaurant-wise Earnings Details</h2>
              <p className="rpa-note">
                These totals are calculated from existing generated payout
                records. Discounts and platform commission are separate
                amounts. Restaurant share is the payout amount recorded for
                each restaurant.
              </p>

              <div className="rpa-table-wrap">
                <table className="rpa-table">
                  <thead>
                    <tr>
                      <th>Restaurant</th>
                      <th>Payout Records</th>
                      <th>Gross Amount</th>
                      <th>Discount Amount</th>
                      <th>Admin Commission</th>
                      <th>Restaurant Share</th>
                    </tr>
                  </thead>

                  <tbody>
                    {analytics.restaurants.map((restaurant) => (
                      <tr key={restaurant.restaurantName}>
                        <td><strong>{restaurant.restaurantName}</strong></td>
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
                      <th>{analytics.totalRecords}</th>
                      <th>{formatMoney(analytics.totalGross)}</th>
                      <th>{formatMoney(analytics.totalDiscount)}</th>
                      <th>{formatMoney(analytics.totalCommission)}</th>
                      <th>{formatMoney(analytics.totalRestaurantShare)}</th>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="rpa-footer">
        <span>
          <span style={{ color: "#ff8a00" }}>♨</span> Food Xpress Admin Panel
        </span>
        <span>Restaurant Payout Analytics</span>
        <span>© {new Date().getFullYear()} Food Xpress</span>
      </footer>
    </div>
  );
}

export default RestaurantPayoutAnalytics;
