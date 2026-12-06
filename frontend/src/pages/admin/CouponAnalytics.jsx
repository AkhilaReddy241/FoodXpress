import { useCallback, useEffect, useMemo, useState } from "react";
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

const API_BASE_URL = import.meta.env.DEV
  ? "http://localhost:8080"
  : "https://foodxpress-fmpb.onrender.com";

const API_URL = `${API_BASE_URL}/api/admin/coupons`;

const PURPLE = "#641bc2";
const DARK_PURPLE = "#351078";

const CHART_COLORS = [
  "#641bc2",
  "#198754",
  "#ed8218",
  "#dc3545",
  "#0d6efd",
  "#6f42c1",
  "#20c997",
  "#fd7e14",
];

function formatDateTime(value) {
  if (!value) return "Not set";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not set";
  }

  return date.toLocaleString();
}

function getCouponStatus(coupon) {
  if (!coupon.active) {
    return "INACTIVE";
  }

  const now = new Date();

  if (coupon.validFrom && new Date(coupon.validFrom) > now) {
    return "UPCOMING";
  }

  if (coupon.validUntil && new Date(coupon.validUntil) < now) {
    return "EXPIRED";
  }

  if (
    coupon.usageLimit !== null &&
    coupon.usageLimit !== undefined &&
    Number(coupon.usedCount || 0) >= Number(coupon.usageLimit)
  ) {
    return "LIMIT REACHED";
  }

  return "ACTIVE";
}

function getStatusClass(status) {
  switch (status) {
    case "ACTIVE":
      return "bg-success";

    case "INACTIVE":
      return "bg-secondary";

    case "UPCOMING":
      return "bg-info text-dark";

    case "EXPIRED":
      return "bg-danger";

    case "LIMIT REACHED":
      return "bg-warning text-dark";

    default:
      return "bg-secondary";
  }
}

function getDiscountText(coupon) {
  const value = Number(coupon.discountValue || 0);

  if (coupon.discountType === "PERCENTAGE") {
    return `${value}%`;
  }

  return `₹${value.toFixed(2)}`;
}

function getUsagePercentage(coupon) {
  const used = Number(coupon.usedCount || 0);
  const limit = Number(coupon.usageLimit);

  if (!coupon.usageLimit || limit <= 0) {
    return null;
  }

  return Math.min((used / limit) * 100, 100);
}

function StatCard({ title, value, icon, color }) {
  return (
    <div className="col-6 col-lg-4 col-xl">
      <div className="card border-0 shadow-sm h-100">
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-center gap-2">
            <div>
              <p className="small text-muted mb-2">{title}</p>

              <h3
                className="fw-bold mb-0"
                style={{ color }}
              >
                {value}
              </h3>
            </div>

            <span className="fs-2">{icon}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ title, value, description, icon }) {
  return (
    <div className="col-md-6 col-xl-3">
      <div
        className="card border-0 shadow-sm h-100"
        style={{
          borderTop: `4px solid ${PURPLE}`,
        }}
      >
        <div className="card-body">
          <div className="d-flex align-items-start justify-content-between gap-2">
            <div>
              <p className="text-muted small mb-1">{title}</p>

              <h5
                className="fw-bold mb-2"
                style={{ color: DARK_PURPLE }}
              >
                {value}
              </h5>

              <small className="text-muted">
                {description}
              </small>
            </div>

            <span className="fs-3">{icon}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function ChartCard({ title, subtitle, children }) {
  return (
    <div className="card border-0 shadow-sm h-100">
      <div className="card-header bg-white border-0 pt-3 px-3 px-lg-4">
        <h5
          className="fw-bold mb-1"
          style={{ color: DARK_PURPLE }}
        >
          {title}
        </h5>

        <small className="text-muted">
          {subtitle}
        </small>
      </div>

      <div className="card-body">
        {children}
      </div>
    </div>
  );
}

function EmptyChart({ message }) {
  return (
    <div
      className="d-flex justify-content-center align-items-center text-muted"
      style={{ height: 320 }}
    >
      {message}
    </div>
  );
}

function CouponAnalytics() {
  const navigate = useNavigate();

  const adminName =
    localStorage.getItem("adminName") || "Admin";

  const [coupons, setCoupons] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [discountFilter, setDiscountFilter] = useState("ALL");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const clearAdminSession = useCallback(() => {
    localStorage.removeItem("adminToken");
    localStorage.removeItem("adminName");
    localStorage.removeItem("adminEmail");

    navigate("/admin/login", { replace: true });
  }, [navigate]);

  // =====================================
  // LOAD COUPONS
  // =====================================

  const loadCoupons = useCallback(async () => {
    const token = localStorage.getItem("adminToken");

    if (!token) {
      clearAdminSession();
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch(API_URL, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      });

      const data = await response.json().catch(() => []);

      if (response.status === 401) {
        clearAdminSession();
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.message ||
            data.detail ||
            "Unable to load coupon analytics."
        );
      }

      setCoupons(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(
        err.message ||
          "Unable to load coupon analytics."
      );
    } finally {
      setLoading(false);
    }
  }, [clearAdminSession]);

  useEffect(() => {
    loadCoupons();
  }, [loadCoupons]);

  // =====================================
  // FILTERED COUPONS
  // =====================================

  const filteredCoupons = useMemo(() => {
    const query = search.trim().toLowerCase();

    return coupons.filter((coupon) => {
      const status = getCouponStatus(coupon);

      const matchesSearch =
        !query ||
        String(coupon.code || "")
          .toLowerCase()
          .includes(query) ||
        String(coupon.description || "")
          .toLowerCase()
          .includes(query);

      const matchesStatus =
        statusFilter === "ALL" ||
        status === statusFilter;

      const matchesDiscount =
        discountFilter === "ALL" ||
        coupon.discountType === discountFilter;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesDiscount
      );
    });
  }, [
    coupons,
    search,
    statusFilter,
    discountFilter,
  ]);

  // =====================================
  // GENERAL STATISTICS
  // =====================================

  const totalCoupons = coupons.length;

  const activeCoupons = coupons.filter(
    (coupon) =>
      getCouponStatus(coupon) === "ACTIVE"
  ).length;

  const inactiveCoupons = coupons.filter(
    (coupon) =>
      getCouponStatus(coupon) === "INACTIVE"
  ).length;

  const expiredCoupons = coupons.filter(
    (coupon) =>
      getCouponStatus(coupon) === "EXPIRED"
  ).length;

  const upcomingCoupons = coupons.filter(
    (coupon) =>
      getCouponStatus(coupon) === "UPCOMING"
  ).length;

  const limitReachedCoupons = coupons.filter(
    (coupon) =>
      getCouponStatus(coupon) === "LIMIT REACHED"
  ).length;

  const totalUsage = coupons.reduce(
    (total, coupon) =>
      total + Number(coupon.usedCount || 0),
    0
  );

  const couponsWithUsageLimit = coupons.filter(
    (coupon) =>
      coupon.usageLimit !== null &&
      coupon.usageLimit !== undefined &&
      Number(coupon.usageLimit) > 0
  );

  const totalUsageLimit =
    couponsWithUsageLimit.reduce(
      (total, coupon) =>
        total + Number(coupon.usageLimit || 0),
      0
    );

  const averageUsage =
    totalCoupons > 0
      ? totalUsage / totalCoupons
      : 0;

  const overallUsageRate =
    totalUsageLimit > 0
      ? Math.min(
          (totalUsage / totalUsageLimit) * 100,
          100
        )
      : 0;

  // =====================================
  // MOST USED COUPON
  // =====================================

  const mostUsedCoupon = useMemo(() => {
    if (coupons.length === 0) {
      return null;
    }

    return [...coupons].sort(
      (a, b) =>
        Number(b.usedCount || 0) -
        Number(a.usedCount || 0)
    )[0];
  }, [coupons]);

  const leastUsedCoupon = useMemo(() => {
    if (coupons.length === 0) {
      return null;
    }

    return [...coupons].sort(
      (a, b) =>
        Number(a.usedCount || 0) -
        Number(b.usedCount || 0)
    )[0];
  }, [coupons]);

  // =====================================
  // HIGHEST DISCOUNT COUPON
  // =====================================

  const highestDiscountCoupon = useMemo(() => {
    if (coupons.length === 0) {
      return null;
    }

    return [...coupons].sort(
      (a, b) =>
        Number(b.discountValue || 0) -
        Number(a.discountValue || 0)
    )[0];
  }, [coupons]);

  // =====================================
  // DISCOUNT TYPE ANALYSIS
  // =====================================

  const percentageCoupons = coupons.filter(
    (coupon) =>
      coupon.discountType === "PERCENTAGE"
  ).length;

  const fixedCoupons = coupons.filter(
    (coupon) =>
      coupon.discountType === "FIXED"
  ).length;

  const percentageShare =
    totalCoupons > 0
      ? (percentageCoupons / totalCoupons) * 100
      : 0;

  const fixedShare =
    totalCoupons > 0
      ? (fixedCoupons / totalCoupons) * 100
      : 0;

  // =====================================
  // STATUS CHART
  // =====================================

  const statusChartData = [
    {
      name: "Active",
      value: activeCoupons,
    },
    {
      name: "Inactive",
      value: inactiveCoupons,
    },
    {
      name: "Upcoming",
      value: upcomingCoupons,
    },
    {
      name: "Expired",
      value: expiredCoupons,
    },
    {
      name: "Limit Reached",
      value: limitReachedCoupons,
    },
  ].filter((item) => item.value > 0);

  // =====================================
  // DISCOUNT TYPE CHART
  // =====================================

  const discountTypeChartData = [
    {
      name: "Percentage",
      value: percentageCoupons,
    },
    {
      name: "Fixed Amount",
      value: fixedCoupons,
    },
  ].filter((item) => item.value > 0);

  // =====================================
  // USAGE BY COUPON
  // =====================================

  const usageChartData = useMemo(() => {
    return [...filteredCoupons]
      .sort(
        (a, b) =>
          Number(b.usedCount || 0) -
          Number(a.usedCount || 0)
      )
      .slice(0, 10)
      .map((coupon) => ({
        name: coupon.code || "Unknown",
        usage: Number(coupon.usedCount || 0),
      }));
  }, [filteredCoupons]);

  // =====================================
  // USAGE LIMIT ANALYSIS
  // =====================================

  const usageLimitChartData = useMemo(() => {
    return [...filteredCoupons]
      .filter(
        (coupon) =>
          coupon.usageLimit !== null &&
          coupon.usageLimit !== undefined
      )
      .sort(
        (a, b) =>
          Number(b.usedCount || 0) -
          Number(a.usedCount || 0)
      )
      .slice(0, 10)
      .map((coupon) => ({
        name: coupon.code || "Unknown",
        used: Number(coupon.usedCount || 0),
        remaining: Math.max(
          Number(coupon.usageLimit || 0) -
            Number(coupon.usedCount || 0),
          0
        ),
      }));
  }, [filteredCoupons]);

  // =====================================
  // ANALYSIS TABLE
  // =====================================

  const analysisRows = useMemo(() => {
    return [...filteredCoupons].sort(
      (a, b) =>
        Number(b.usedCount || 0) -
        Number(a.usedCount || 0)
    );
  }, [filteredCoupons]);

  // =====================================
  // INSIGHTS
  // =====================================

  const activePercentage =
    totalCoupons > 0
      ? (activeCoupons / totalCoupons) * 100
      : 0;

  const limitReachedPercentage =
    totalCoupons > 0
      ? (limitReachedCoupons / totalCoupons) * 100
      : 0;

  const usageInsight =
    mostUsedCoupon && totalUsage > 0
      ? `${mostUsedCoupon.code} is the most used coupon with ${mostUsedCoupon.usedCount || 0} usage(s).`
      : "There is no coupon usage data yet.";

  const statusInsight =
    totalCoupons > 0
      ? `${activePercentage.toFixed(
          1
        )}% of coupons are currently active.`
      : "No coupons are available.";

  const discountInsight =
    totalCoupons > 0
      ? percentageCoupons >= fixedCoupons
        ? "Percentage-based coupons are more common than fixed-amount coupons."
        : "Fixed-amount coupons are more common than percentage-based coupons."
      : "No discount type data is available.";

  const limitInsight =
    limitReachedCoupons > 0
      ? `${limitReachedCoupons} coupon(s) have reached their usage limit.`
      : "No coupon has reached its usage limit.";

  // =====================================
  // MAIN UI
  // =====================================

  return (
    <div className="min-vh-100 d-flex flex-column bg-light">

      {/* =====================================
          TOP NAVBAR
      ===================================== */}

      <nav
        className="navbar navbar-expand-lg shadow-sm"
        style={{ background: DARK_PURPLE }}
      >
        <div className="container-fluid px-3 px-lg-4">

          <button
            type="button"
            className="navbar-brand btn btn-link text-decoration-none p-0"
            onClick={() =>
              navigate("/admin/dashboard")
            }
          >
            <span className="fw-bold fs-4 text-white">
              <span style={{ color: "#ff8a00" }}>
                ♨
              </span>{" "}
              Food{" "}
              <span style={{ color: "#c99bff" }}>
                Xpress
              </span>
            </span>
          </button>

          <div className="d-flex align-items-center gap-2 ms-auto">

            <span className="text-white d-none d-md-inline">
              Welcome, <strong>{adminName}</strong>
            </span>

            <button
              className="btn btn-light btn-sm fw-semibold"
              onClick={() =>
                navigate("/admin/coupons")
              }
            >
              ← Back to Coupons
            </button>

          </div>
        </div>
      </nav>

      {/* =====================================
          MAIN CONTENT
      ===================================== */}

      <main className="container-fluid p-3 p-lg-4 flex-grow-1">

        {/* PAGE HEADER */}

        <div className="card border-0 shadow-sm mb-4">

          <div className="card-body p-3 p-lg-4">

            <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">

              <div>
                <h3
                  className="fw-bold mb-1"
                  style={{ color: DARK_PURPLE }}
                >
                  📊 Coupon Analytics
                </h3>

                <p className="text-muted mb-0">
                  Analyze coupon performance,
                  usage, discounts and customer
                  promotion activity.
                </p>
              </div>

              <button
                className="btn text-white"
                style={{
                  background: PURPLE,
                }}
                onClick={loadCoupons}
                disabled={loading}
              >
                {loading
                  ? "Refreshing..."
                  : "↻ Refresh"}
              </button>

            </div>

          </div>

        </div>

        {/* ERROR */}

        {error && (
          <div className="alert alert-danger alert-dismissible">

            {error}

            <button
              type="button"
              className="btn-close"
              onClick={() => setError("")}
              aria-label="Close"
            ></button>

          </div>
        )}

        {/* =====================================
            FILTERS
        ===================================== */}

        <div className="card border-0 shadow-sm mb-4">

          <div className="card-header bg-white py-3">

            <h5
              className="fw-bold mb-0"
              style={{ color: DARK_PURPLE }}
            >
              Analytics Filters
            </h5>

          </div>

          <div className="card-body">

            <div className="row g-3">

              <div className="col-md-5">

                <label className="form-label fw-semibold">
                  Search Coupon
                </label>

                <input
                  type="search"
                  className="form-control"
                  placeholder="Search coupon code or description..."
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                />

              </div>

              <div className="col-md-3">

                <label className="form-label fw-semibold">
                  Coupon Status
                </label>

                <select
                  className="form-select"
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(
                      event.target.value
                    )
                  }
                >
                  <option value="ALL">
                    All Statuses
                  </option>

                  <option value="ACTIVE">
                    Active
                  </option>

                  <option value="INACTIVE">
                    Inactive
                  </option>

                  <option value="UPCOMING">
                    Upcoming
                  </option>

                  <option value="EXPIRED">
                    Expired
                  </option>

                  <option value="LIMIT REACHED">
                    Limit Reached
                  </option>
                </select>

              </div>

              <div className="col-md-3">

                <label className="form-label fw-semibold">
                  Discount Type
                </label>

                <select
                  className="form-select"
                  value={discountFilter}
                  onChange={(event) =>
                    setDiscountFilter(
                      event.target.value
                    )
                  }
                >
                  <option value="ALL">
                    All Discount Types
                  </option>

                  <option value="PERCENTAGE">
                    Percentage
                  </option>

                  <option value="FIXED">
                    Fixed Amount
                  </option>
                </select>

              </div>

              <div className="col-md-1 d-flex align-items-end">

                <button
                  className="btn btn-outline-secondary w-100"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("ALL");
                    setDiscountFilter("ALL");
                  }}
                >
                  Clear
                </button>

              </div>

            </div>

          </div>

        </div>

        {/* =====================================
            STATISTICS
        ===================================== */}

        <div className="row g-3 mb-4">

          <StatCard
            title="Total Coupons"
            value={
              loading ? "..." : totalCoupons
            }
            icon="🎟️"
            color={PURPLE}
          />

          <StatCard
            title="Active Coupons"
            value={
              loading ? "..." : activeCoupons
            }
            icon="✅"
            color="#198754"
          />

          <StatCard
            title="Inactive Coupons"
            value={
              loading ? "..." : inactiveCoupons
            }
            icon="⏸️"
            color="#6c757d"
          />

          <StatCard
            title="Expired Coupons"
            value={
              loading ? "..." : expiredCoupons
            }
            icon="⌛"
            color="#dc3545"
          />

          <StatCard
            title="Total Usage"
            value={
              loading ? "..." : totalUsage
            }
            icon="📊"
            color="#ed8218"
          />

          <StatCard
            title="Average Usage"
            value={
              loading
                ? "..."
                : averageUsage.toFixed(1)
            }
            icon="📈"
            color="#0d6efd"
          />

        </div>

        {/* =====================================
            SUMMARY CARDS
        ===================================== */}

        <div className="row g-3 mb-4">

          <SummaryCard
            title="Most Used Coupon"
            value={
              mostUsedCoupon
                ? mostUsedCoupon.code
                : "No data"
            }
            description={
              mostUsedCoupon
                ? `${mostUsedCoupon.usedCount || 0} usage(s)`
                : "No coupon usage yet"
            }
            icon="🔥"
          />

          <SummaryCard
            title="Least Used Coupon"
            value={
              leastUsedCoupon
                ? leastUsedCoupon.code
                : "No data"
            }
            description={
              leastUsedCoupon
                ? `${leastUsedCoupon.usedCount || 0} usage(s)`
                : "No coupon usage yet"
            }
            icon="📉"
          />

          <SummaryCard
            title="Highest Discount"
            value={
              highestDiscountCoupon
                ? getDiscountText(
                    highestDiscountCoupon
                  )
                : "No data"
            }
            description={
              highestDiscountCoupon
                ? highestDiscountCoupon.code
                : "No coupons available"
            }
            icon="💰"
          />

          <SummaryCard
            title="Usage Rate"
            value={`${overallUsageRate.toFixed(
              1
            )}%`}
            description={
              totalUsageLimit > 0
                ? `${totalUsage} of ${totalUsageLimit} allowed uses`
                : "No usage limits configured"
            }
            icon="🎯"
          />

        </div>

        {/* =====================================
            CHARTS - ROW 1
        ===================================== */}

        <div className="row g-4 mb-4">

          <div className="col-lg-7">

            <ChartCard
              title="Coupon Usage by Coupon"
              subtitle="Top coupons based on number of uses"
            >

              {usageChartData.length === 0 ? (

                <EmptyChart message="No coupon usage data available." />

              ) : (

                <ResponsiveContainer
                  width="100%"
                  height={350}
                >
                  <BarChart
                    data={usageChartData}
                    margin={{
                      top: 10,
                      right: 20,
                      left: 0,
                      bottom: 50,
                    }}
                  >

                    <CartesianGrid
                      strokeDasharray="3 3"
                    />

                    <XAxis
                      dataKey="name"
                      angle={-30}
                      textAnchor="end"
                      interval={0}
                    />

                    <YAxis
                      allowDecimals={false}
                    />

                    <Tooltip />

                    <Bar
                      dataKey="usage"
                      fill={PURPLE}
                      radius={[6, 6, 0, 0]}
                    />

                  </BarChart>
                </ResponsiveContainer>

              )}

            </ChartCard>

          </div>

          <div className="col-lg-5">

            <ChartCard
              title="Coupon Status Distribution"
              subtitle="Current status of all coupons"
            >

              {statusChartData.length === 0 ? (

                <EmptyChart message="No coupon status data available." />

              ) : (

                <ResponsiveContainer
                  width="100%"
                  height={350}
                >
                  <PieChart>

                    <Pie
                      data={statusChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="45%"
                      outerRadius={110}
                      label
                    >

                      {statusChartData.map(
                        (entry, index) => (
                          <Cell
                            key={`status-${index}`}
                            fill={
                              CHART_COLORS[index %
                                CHART_COLORS.length]
                            }
                          />
                        )
                      )}

                    </Pie>

                    <Tooltip />

                    <Legend />

                  </PieChart>
                </ResponsiveContainer>

              )}

            </ChartCard>

          </div>

        </div>

        {/* =====================================
            CHARTS - ROW 2
        ===================================== */}

        <div className="row g-4 mb-4">

          <div className="col-lg-5">

            <ChartCard
              title="Discount Type Distribution"
              subtitle="Percentage vs fixed amount coupons"
            >

              {discountTypeChartData.length ===
              0 ? (

                <EmptyChart message="No discount type data available." />

              ) : (

                <ResponsiveContainer
                  width="100%"
                  height={350}
                >
                  <PieChart>

                    <Pie
                      data={
                        discountTypeChartData
                      }
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="45%"
                      outerRadius={110}
                      label
                    >

                      {discountTypeChartData.map(
                        (entry, index) => (
                          <Cell
                            key={`discount-${index}`}
                            fill={
                              CHART_COLORS[
                                index + 1
                              ]
                            }
                          />
                        )
                      )}

                    </Pie>

                    <Tooltip />

                    <Legend />

                  </PieChart>
                </ResponsiveContainer>

              )}

            </ChartCard>

          </div>

          <div className="col-lg-7">

            <ChartCard
              title="Usage Limit Performance"
              subtitle="Used vs remaining coupon usage"
            >

              {usageLimitChartData.length ===
              0 ? (

                <EmptyChart message="No coupon usage limits available." />

              ) : (

                <ResponsiveContainer
                  width="100%"
                  height={350}
                >
                  <BarChart
                    data={usageLimitChartData}
                    margin={{
                      top: 10,
                      right: 20,
                      left: 0,
                      bottom: 50,
                    }}
                  >

                    <CartesianGrid
                      strokeDasharray="3 3"
                    />

                    <XAxis
                      dataKey="name"
                      angle={-30}
                      textAnchor="end"
                      interval={0}
                    />

                    <YAxis
                      allowDecimals={false}
                    />

                    <Tooltip />

                    <Legend />

                    <Bar
                      dataKey="used"
                      name="Used"
                      fill="#641bc2"
                      radius={[5, 5, 0, 0]}
                    />

                    <Bar
                      dataKey="remaining"
                      name="Remaining"
                      fill="#c99bff"
                      radius={[5, 5, 0, 0]}
                    />

                  </BarChart>
                </ResponsiveContainer>

              )}

            </ChartCard>

          </div>

        </div>

        {/* =====================================
            COUPON PERFORMANCE TABLE
        ===================================== */}

        <div className="card border-0 shadow-sm mb-4">

          <div className="card-header bg-white py-3">

            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">

              <div>
                <h5
                  className="fw-bold mb-1"
                  style={{ color: DARK_PURPLE }}
                >
                  Coupon Performance Analysis
                </h5>

                <small className="text-muted">
                  Detailed coupon usage and
                  performance information.
                </small>
              </div>

              <span className="badge bg-primary">
                {analysisRows.length} Coupons
              </span>

            </div>

          </div>

          <div className="card-body p-0">

            {analysisRows.length === 0 ? (

              <div className="text-center p-5 text-muted">
                No coupons match the selected
                filters.
              </div>

            ) : (

              <div className="table-responsive">

                <table className="table table-hover align-middle mb-0">

                  <thead className="table-light">

                    <tr>

                      <th className="ps-3">
                        Coupon
                      </th>

                      <th>
                        Discount
                      </th>

                      <th>
                        Type
                      </th>

                      <th>
                        Usage
                      </th>

                      <th>
                        Usage %
                      </th>

                      <th>
                        Validity
                      </th>

                      <th>
                        Status
                      </th>

                    </tr>

                  </thead>

                  <tbody>

                    {analysisRows.map(
                      (coupon) => {

                        const status =
                          getCouponStatus(
                            coupon
                          );

                        const usagePercentage =
                          getUsagePercentage(
                            coupon
                          );

                        return (

                          <tr
                            key={coupon.id}
                          >

                            <td className="ps-3">

                              <strong className="text-primary">
                                {coupon.code}
                              </strong>

                              <small className="d-block text-muted">
                                {coupon.description ||
                                  "No description"}
                              </small>

                            </td>

                            <td className="fw-semibold">

                              {getDiscountText(
                                coupon
                              )}

                              {coupon.discountType ===
                                "PERCENTAGE" &&
                                coupon.maximumDiscount && (

                                  <small className="d-block text-muted">
                                    Max ₹
                                    {
                                      coupon.maximumDiscount
                                    }
                                  </small>

                                )}

                            </td>

                            <td>

                              <span className="badge bg-light text-dark border">

                                {coupon.discountType ===
                                "PERCENTAGE"
                                  ? "Percentage"
                                  : "Fixed Amount"}

                              </span>

                            </td>

                            <td>

                              {coupon.usedCount ||
                                0}{" "}

                              /{" "}

                              {coupon.usageLimit ??
                                "Unlimited"}

                            </td>

                            <td>

                              {usagePercentage ===
                              null ? (

                                <span className="text-muted">
                                  Unlimited
                                </span>

                              ) : (

                                <div
                                  style={{
                                    minWidth:
                                      "100px",
                                  }}
                                >

                                  <div className="progress">

                                    <div
                                      className="progress-bar"
                                      role="progressbar"
                                      style={{
                                        width: `${usagePercentage}%`,
                                        background:
                                          PURPLE,
                                      }}
                                    ></div>

                                  </div>

                                  <small className="text-muted">
                                    {usagePercentage.toFixed(
                                      1
                                    )}
                                    %
                                  </small>

                                </div>

                              )}

                            </td>

                            <td>

                              <small className="d-block">
                                From:{" "}
                                {formatDateTime(
                                  coupon.validFrom
                                )}
                              </small>

                              <small className="d-block">
                                Until:{" "}
                                {formatDateTime(
                                  coupon.validUntil
                                )}
                              </small>

                            </td>

                            <td>

                              <span
                                className={`badge ${getStatusClass(
                                  status
                                )}`}
                              >
                                {status}
                              </span>

                            </td>

                          </tr>

                        );
                      }
                    )}

                  </tbody>

                </table>

              </div>

            )}

          </div>

        </div>

        {/* =====================================
            COUPON INSIGHTS
        ===================================== */}

        <div className="card border-0 shadow-sm mb-4">

          <div className="card-header bg-white py-3">

            <h5
              className="fw-bold mb-0"
              style={{ color: DARK_PURPLE }}
            >
              📌 Coupon Insights
            </h5>

          </div>

          <div className="card-body">

            <div className="row g-3">

              <div className="col-md-6 col-xl-3">

                <div className="border rounded p-3 h-100">

                  <div className="fs-3 mb-2">
                    🔥
                  </div>

                  <h6 className="fw-bold">
                    Popular Coupon
                  </h6>

                  <p className="small text-muted mb-0">
                    {usageInsight}
                  </p>

                </div>

              </div>

              <div className="col-md-6 col-xl-3">

                <div className="border rounded p-3 h-100">

                  <div className="fs-3 mb-2">
                    📊
                  </div>

                  <h6 className="fw-bold">
                    Coupon Activity
                  </h6>

                  <p className="small text-muted mb-0">
                    {statusInsight}
                  </p>

                </div>

              </div>

              <div className="col-md-6 col-xl-3">

                <div className="border rounded p-3 h-100">

                  <div className="fs-3 mb-2">
                    💰
                  </div>

                  <h6 className="fw-bold">
                    Discount Strategy
                  </h6>

                  <p className="small text-muted mb-0">
                    {discountInsight}
                  </p>

                </div>

              </div>

              <div className="col-md-6 col-xl-3">

                <div className="border rounded p-3 h-100">

                  <div className="fs-3 mb-2">
                    🎯
                  </div>

                  <h6 className="fw-bold">
                    Usage Limits
                  </h6>

                  <p className="small text-muted mb-0">
                    {limitInsight}
                  </p>

                </div>

              </div>

            </div>

          </div>

        </div>

        {/* =====================================
            QUICK SUMMARY
        ===================================== */}

        <div className="card border-0 shadow-sm mb-4">

          <div className="card-body">

            <h5
              className="fw-bold mb-3"
              style={{ color: DARK_PURPLE }}
            >
              Coupon Summary
            </h5>

            <div className="row g-3">

              <div className="col-md-4">

                <div className="p-3 rounded bg-light">

                  <small className="text-muted d-block">
                    Percentage Coupons
                  </small>

                  <h4
                    className="fw-bold mb-1"
                    style={{ color: PURPLE }}
                  >
                    {percentageCoupons}
                  </h4>

                  <small className="text-muted">
                    {percentageShare.toFixed(
                      1
                    )}
                    % of all coupons
                  </small>

                </div>

              </div>

              <div className="col-md-4">

                <div className="p-3 rounded bg-light">

                  <small className="text-muted d-block">
                    Fixed Amount Coupons
                  </small>

                  <h4
                    className="fw-bold mb-1"
                    style={{ color: "#ed8218" }}
                  >
                    {fixedCoupons}
                  </h4>

                  <small className="text-muted">
                    {fixedShare.toFixed(1)}
                    % of all coupons
                  </small>

                </div>

              </div>

              <div className="col-md-4">

                <div className="p-3 rounded bg-light">

                  <small className="text-muted d-block">
                    Limit Reached
                  </small>

                  <h4
                    className="fw-bold mb-1"
                    style={{ color: "#dc3545" }}
                  >
                    {limitReachedCoupons}
                  </h4>

                  <small className="text-muted">
                    {limitReachedPercentage.toFixed(
                      1
                    )}
                    % of all coupons
                  </small>

                </div>

              </div>

            </div>

          </div>

        </div>

      </main>

      {/* =====================================
          FOOTER
      ===================================== */}

      <footer
        className="py-3 px-3 px-lg-4 text-white mt-auto"
        style={{ background: DARK_PURPLE }}
      >
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">

          <span className="small">
            <span style={{ color: "#ff8a00" }}>
              ♨
            </span>{" "}
            Food Xpress Admin Panel
          </span>

          <span className="small">
            Coupon Analytics & Offers Analysis
          </span>

          <span className="small">
            © {new Date().getFullYear()} Food Xpress
          </span>

        </div>
      </footer>

      {/* =====================================
          LOADING OVERLAY
      ===================================== */}

      {loading && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex justify-content-center align-items-center"
          style={{
            background:
              "rgba(255,255,255,0.55)",
            zIndex: 1050,
            pointerEvents: "none",
          }}
        >
          <div
            className="spinner-border"
            style={{ color: PURPLE }}
            role="status"
          >
            <span className="visually-hidden">
              Loading...
            </span>
          </div>
        </div>
      )}

    </div>
  );
}

export default CouponAnalytics;