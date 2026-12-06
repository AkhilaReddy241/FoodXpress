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

const API_URL = `${API_BASE_URL}/api/admin/food-categories`;

const PURPLE = "#641bc2";
const DARK_PURPLE = "#351078";

const CATEGORY_COLORS = [
  "#641bc2",
  "#2563EB",
  "#14B8A6",
  "#EAB308",
  "#F97316",
  "#A855F7",
  "#84CC16",
  "#EC4899",
  "#06B6D4",
  "#EF4444",
  "#8B5CF6",
  "#10B981",
];

function getAdminToken() {
  return (
    localStorage.getItem("adminToken") ||
    sessionStorage.getItem("adminToken")
  );
}

function getCategories(data) {
  if (Array.isArray(data)) return data;

  if (Array.isArray(data?.categories)) {
    return data.categories;
  }

  if (Array.isArray(data?.content)) {
    return data.content;
  }

  if (Array.isArray(data?.data)) {
    return data.data;
  }

  return [];
}

function getCategoryName(category) {
  return String(
    category?.name ||
      category?.categoryName ||
      category?.title ||
      "Unknown"
  ).trim();
}

function getFoodItemCount(category) {
  const value =
    category?.foodItemCount ??
    category?.foodCount ??
    category?.numberOfFoodItems ??
    category?.itemsCount ??
    0;

  const count = Number(value);

  return Number.isFinite(count) && count >= 0 ? count : 0;
}

function getCategoryId(category) {
  return category?.id ?? category?.categoryId ?? "—";
}

function money(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getUsageLevel(count, maxCount) {
  if (count === 0) {
    return {
      label: "Unused",
      background: "#f1f5f9",
      color: "#64748b",
    };
  }

  if (maxCount > 0 && count >= maxCount * 0.6) {
    return {
      label: "High",
      background: "#dff7e8",
      color: "#137333",
    };
  }

  if (maxCount > 0 && count >= maxCount * 0.25) {
    return {
      label: "Medium",
      background: "#fff3cd",
      color: "#856404",
    };
  }

  return {
    label: "Low",
    background: "#eee5ff",
    color: DARK_PURPLE,
  };
}

export default function FoodCategoryAnalytics() {
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [selectedUsage, setSelectedUsage] = useState("ALL");

  useEffect(() => {
    loadCategories();
  }, []);

  async function loadCategories() {
    setLoading(true);
    setError("");

    try {
      const token = getAdminToken();

      if (!token) {
        navigate("/admin/login");
        return;
      }

      const response = await fetch(API_URL, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      });

      if (response.status === 401 || response.status === 403) {
        localStorage.removeItem("adminToken");
        sessionStorage.removeItem("adminToken");

        navigate("/admin/login");
        return;
      }

      if (!response.ok) {
        throw new Error(
          `Unable to load food categories (${response.status})`
        );
      }

      const data = await response.json();

      setCategories(getCategories(data));
    } catch (err) {
      console.error("Food category analytics error:", err);

      setError(
        err.message || "Unable to load food category analytics."
      );

      setCategories([]);
    } finally {
      setLoading(false);
    }
  }

  /*
   * ==========================================
   * CATEGORY STATISTICS
   * ==========================================
   */

  const statistics = useMemo(() => {
    const totalCategories = categories.length;

    const totalFoodItems = categories.reduce(
      (total, category) =>
        total + getFoodItemCount(category),
      0
    );

    const usedCategories = categories.filter(
      (category) => getFoodItemCount(category) > 0
    ).length;

    const unusedCategories =
      totalCategories - usedCategories;

    const averageFoodItems =
      totalCategories > 0
        ? totalFoodItems / totalCategories
        : 0;

    let mostUsedCategory = null;
    let leastUsedCategory = null;

    if (categories.length > 0) {
      mostUsedCategory = [...categories].sort(
        (a, b) =>
          getFoodItemCount(b) -
          getFoodItemCount(a)
      )[0];

      const categoriesWithItems = categories.filter(
        (category) =>
          getFoodItemCount(category) > 0
      );

      if (categoriesWithItems.length > 0) {
        leastUsedCategory =
          [...categoriesWithItems].sort(
            (a, b) =>
              getFoodItemCount(a) -
              getFoodItemCount(b)
          )[0];
      }
    }

    return {
      totalCategories,
      totalFoodItems,
      usedCategories,
      unusedCategories,
      averageFoodItems,
      mostUsedCategory,
      leastUsedCategory,
    };
  }, [categories]);

  /*
   * ==========================================
   * FILTERED CATEGORIES
   * ==========================================
   */

  const filteredCategories = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return categories.filter((category) => {
      const name = getCategoryName(category);
      const count = getFoodItemCount(category);

      const searchMatch =
        !searchText ||
        name.toLowerCase().includes(searchText);

      let usageMatch = true;

      if (selectedUsage === "USED") {
        usageMatch = count > 0;
      }

      if (selectedUsage === "UNUSED") {
        usageMatch = count === 0;
      }

      if (selectedUsage === "HIGH") {
        usageMatch =
          statistics.totalFoodItems > 0 &&
          count >=
            Math.max(
              1,
              statistics.totalFoodItems /
                Math.max(
                  1,
                  statistics.totalCategories
                )
            );
      }

      return searchMatch && usageMatch;
    });
  }, [
    categories,
    search,
    selectedUsage,
    statistics.totalFoodItems,
    statistics.totalCategories,
  ]);

  /*
   * ==========================================
   * BAR CHART DATA
   * ==========================================
   */

  const categoryBarData = useMemo(() => {
    return [...filteredCategories]
      .sort(
        (a, b) =>
          getFoodItemCount(b) -
          getFoodItemCount(a)
      )
      .map((category) => ({
        name: getCategoryName(category),
        foodItems: getFoodItemCount(category),
      }));
  }, [filteredCategories]);

  /*
   * ==========================================
   * PIE CHART DATA
   * ==========================================
   */

  const categoryPieData = useMemo(() => {
    return [...filteredCategories]
      .filter(
        (category) =>
          getFoodItemCount(category) > 0
      )
      .sort(
        (a, b) =>
          getFoodItemCount(b) -
          getFoodItemCount(a)
      )
      .map((category) => ({
        name: getCategoryName(category),
        value: getFoodItemCount(category),
      }));
  }, [filteredCategories]);

  /*
   * ==========================================
   * CATEGORY SHARE
   * ==========================================
   */

  const categoryAnalysis = useMemo(() => {
    const total = filteredCategories.reduce(
      (sum, category) =>
        sum + getFoodItemCount(category),
      0
    );

    return [...filteredCategories]
      .sort(
        (a, b) =>
          getFoodItemCount(b) -
          getFoodItemCount(a)
      )
      .map((category) => {
        const foodItems =
          getFoodItemCount(category);

        const percentage =
          total > 0
            ? (foodItems / total) * 100
            : 0;

        return {
          id: getCategoryId(category),
          name: getCategoryName(category),
          foodItems,
          percentage,
        };
      });
  }, [filteredCategories]);

  /*
   * ==========================================
   * TOP CATEGORY
   * ==========================================
   */

  const topCategory = useMemo(() => {
    if (!categoryAnalysis.length) return null;

    return categoryAnalysis[0];
  }, [categoryAnalysis]);

  /*
   * ==========================================
   * RENDER
   * ==========================================
   */

  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "linear-gradient(135deg, #f7f3ff, #ffffff 50%, #f5efff)",
      }}
    >
      {/* ==============================
          NAVBAR
      ============================== */}

      <nav
        className="navbar navbar-expand-lg"
        style={{
          background:
            "linear-gradient(90deg, #351078, #641bc2)",
          padding: "14px 20px",
        }}
      >
        <div className="container-fluid">

          <button
            className="btn text-white fw-bold border-0 p-0"
            onClick={() =>
              navigate("/admin/food-categories")
            }
            style={{
              fontSize: "20px",
              background: "transparent",
            }}
          >
            ♨ Food Xpress Admin
          </button>

          <div className="d-flex flex-wrap gap-2 mt-2 mt-lg-0">

            <button
              className="btn btn-light"
              onClick={() =>
                navigate("/admin/food-categories")
              }
            >
              ← Manage Food Categories
            </button>

            <button
              className="btn btn-outline-light"
              onClick={loadCategories}
              disabled={loading}
            >
              {loading
                ? "Refreshing..."
                : "Refresh"}
            </button>

          </div>
        </div>
      </nav>

      {/* ==============================
          MAIN
      ============================== */}

      <main className="container-fluid px-3 px-md-4 py-4">

        {/* HEADER */}

        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">

          <div>
            <h2
              className="fw-bold mb-1"
              style={{ color: DARK_PURPLE }}
            >
              📊 Food Category Analytics
            </h2>

            <p className="text-muted mb-0">
              Analyze food distribution and category
              usage across Food Xpress.
            </p>
          </div>

          <div
            className="text-white rounded-3 px-3 py-2"
            style={{
              background:
                "linear-gradient(135deg, #351078, #641bc2)",
            }}
          >
            <div className="small">
              TOTAL CATEGORIES
            </div>

            <div className="fw-bold fs-4">
              {statistics.totalCategories}
            </div>
          </div>

        </div>

        {/* ERROR */}

        {error && (
          <div
            className="alert alert-danger d-flex flex-wrap justify-content-between gap-2"
          >
            <span>{error}</span>

            <button
              className="btn btn-danger btn-sm"
              onClick={loadCategories}
            >
              Try Again
            </button>
          </div>
        )}

        {/* FILTERS */}

        <div
          className="card border-0 shadow-sm mb-4"
          style={{ borderRadius: 16 }}
        >
          <div className="card-body">

            <div className="row g-3">

              <div className="col-12 col-md-6">

                <label className="form-label fw-semibold">
                  Search Category
                </label>

                <input
                  type="search"
                  className="form-control"
                  placeholder="Search food categories..."
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                />

              </div>

              <div className="col-12 col-md-4">

                <label className="form-label fw-semibold">
                  Category Usage
                </label>

                <select
                  className="form-select"
                  value={selectedUsage}
                  onChange={(event) =>
                    setSelectedUsage(event.target.value)
                  }
                >
                  <option value="ALL">
                    All Categories
                  </option>

                  <option value="USED">
                    Categories In Use
                  </option>

                  <option value="UNUSED">
                    Unused Categories
                  </option>

                  <option value="HIGH">
                    Highly Used Categories
                  </option>
                </select>

              </div>

              <div className="col-12 col-md-2 d-flex align-items-end">

                <button
                  className="btn w-100 text-white"
                  style={{
                    background: PURPLE,
                  }}
                  onClick={() => {
                    setSearch("");
                    setSelectedUsage("ALL");
                  }}
                >
                  Clear
                </button>

              </div>

            </div>

          </div>
        </div>

        {/* ==============================
            STATISTICS
        ============================== */}

        <div className="row g-3 mb-4">

          <StatCard
            title="Total Categories"
            value={statistics.totalCategories}
            icon="📂"
          />

          <StatCard
            title="Total Food Items"
            value={statistics.totalFoodItems}
            icon="🍔"
          />

          <StatCard
            title="Average Items / Category"
            value={statistics.averageFoodItems.toFixed(1)}
            icon="📊"
          />

          <StatCard
            title="Categories In Use"
            value={statistics.usedCategories}
            icon="✅"
          />

          <StatCard
            title="Unused Categories"
            value={statistics.unusedCategories}
            icon="⚠️"
          />

          <StatCard
            title="Top Category"
            value={
              statistics.mostUsedCategory
                ? getCategoryName(
                    statistics.mostUsedCategory
                  )
                : "—"
            }
            icon="🏆"
          />

        </div>

        {/* ==============================
            TOP CATEGORY SUMMARY
        ============================== */}

        <div className="row g-3 mb-4">

          <div className="col-12 col-md-4">

            <SummaryCard
              title="Most Used Category"
              value={
                statistics.mostUsedCategory
                  ? getCategoryName(
                      statistics.mostUsedCategory
                    )
                  : "—"
              }
              subtitle={
                statistics.mostUsedCategory
                  ? `${getFoodItemCount(
                      statistics.mostUsedCategory
                    )} food items`
                  : "No category data"
              }
            />

          </div>

          <div className="col-12 col-md-4">

            <SummaryCard
              title="Least Used Category"
              value={
                statistics.leastUsedCategory
                  ? getCategoryName(
                      statistics.leastUsedCategory
                    )
                  : "—"
              }
              subtitle={
                statistics.leastUsedCategory
                  ? `${getFoodItemCount(
                      statistics.leastUsedCategory
                    )} food items`
                  : "No used category"
              }
            />

          </div>

          <div className="col-12 col-md-4">

            <SummaryCard
              title="Top Category Share"
              value={
                topCategory
                  ? `${topCategory.percentage.toFixed(
                      1
                    )}%`
                  : "0%"
              }
              subtitle={
                topCategory
                  ? `${topCategory.name} of total food items`
                  : "No food items"
              }
            />

          </div>

        </div>

        {/* ==============================
            CHARTS
        ============================== */}

        <div className="row g-4 mb-4">

          {/* BAR CHART */}

          <div className="col-12 col-lg-6">

            <ChartCard title="🍔 Food Items by Category">

              {categoryBarData.length ? (

                <ResponsiveContainer
                  width="100%"
                  height={350}
                >
                  <BarChart
                    data={categoryBarData}
                    margin={{
                      top: 10,
                      right: 10,
                      left: 0,
                      bottom: 50,
                    }}
                  >

                    <CartesianGrid
                      strokeDasharray="3 3"
                    />

                    <XAxis
                      dataKey="name"
                      angle={-35}
                      textAnchor="end"
                      interval={0}
                      height={80}
                    />

                    <YAxis
                      allowDecimals={false}
                    />

                    <Tooltip />

                    <Legend />

                    <Bar
                      dataKey="foodItems"
                      name="Food Items"
                      fill={PURPLE}
                      radius={[
                        6,
                        6,
                        0,
                        0,
                      ]}
                    />

                  </BarChart>
                </ResponsiveContainer>

              ) : (

                <EmptyChart />

              )}

            </ChartCard>

          </div>

          {/* PIE CHART */}

          <div className="col-12 col-lg-6">

            <ChartCard title="🥧 Category Distribution">

              {categoryPieData.length ? (

                <ResponsiveContainer
                  width="100%"
                  height={350}
                >
                  <PieChart>

                    <Pie
                      data={categoryPieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={110}
                      label
                    >

                      {categoryPieData.map(
                        (entry, index) => (
                          <Cell
                            key={entry.name}
                            fill={
                              CATEGORY_COLORS[
                                index %
                                  CATEGORY_COLORS.length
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

              ) : (

                <EmptyChart
                  message="No food items are assigned to categories."
                />

              )}

            </ChartCard>

          </div>

        </div>

        {/* ==============================
            CATEGORY ANALYSIS TABLE
        ============================== */}

        <div
          className="card border-0 shadow-sm mb-4"
          style={{ borderRadius: 16 }}
        >

          <div className="card-body p-3 p-md-4">

            <div className="d-flex flex-wrap justify-content-between gap-2 mb-3">

              <div>

                <h4
                  className="fw-bold mb-1"
                  style={{ color: DARK_PURPLE }}
                >
                  📋 Category Analysis
                </h4>

                <p className="text-muted mb-0">
                  Detailed food-item distribution across
                  categories.
                </p>

              </div>

              <span
                className="badge rounded-pill px-3 py-2"
                style={{
                  background: "#eee5ff",
                  color: DARK_PURPLE,
                }}
              >
                {filteredCategories.length} Categories
              </span>

            </div>

            {categoryAnalysis.length ? (

              <div className="table-responsive">

                <table className="table table-hover align-middle">

                  <thead>

                    <tr
                      style={{
                        background: "#f3edff",
                      }}
                    >
                      <th>Category ID</th>
                      <th>Category Name</th>
                      <th>Food Items</th>
                      <th>Share</th>
                      <th>Usage</th>
                    </tr>

                  </thead>

                  <tbody>

                    {categoryAnalysis.map(
                      (category) => {

                        const usage =
                          getUsageLevel(
                            category.foodItems,
                            statistics.totalFoodItems > 0
                              ? Math.max(
                                  ...categories.map(
                                    getFoodItemCount
                                  )
                                )
                              : 0
                          );

                        return (
                          <tr key={category.id}>

                            <td className="fw-semibold">
                              #{category.id}
                            </td>

                            <td>
                              <span className="fw-semibold">
                                {category.name}
                              </span>
                            </td>

                            <td>
                              <span
                                className="badge rounded-pill px-3 py-2"
                                style={{
                                  background:
                                    "#eee5ff",
                                  color:
                                    DARK_PURPLE,
                                }}
                              >
                                {category.foodItems}
                              </span>
                            </td>

                            <td>

                              <div
                                style={{
                                  minWidth: 120,
                                }}
                              >

                                <div className="d-flex justify-content-between small mb-1">

                                  <span>
                                    {category.percentage.toFixed(
                                      1
                                    )}
                                    %
                                  </span>

                                </div>

                                <div
                                  className="progress"
                                  style={{
                                    height: 7,
                                  }}
                                >

                                  <div
                                    className="progress-bar"
                                    style={{
                                      width: `${Math.min(
                                        category.percentage,
                                        100
                                      )}%`,
                                      background:
                                        PURPLE,
                                    }}
                                  />

                                </div>

                              </div>

                            </td>

                            <td>

                              <span
                                className="badge rounded-pill"
                                style={{
                                  background:
                                    usage.background,
                                  color:
                                    usage.color,
                                  padding:
                                    "7px 11px",
                                }}
                              >
                                {usage.label}
                              </span>

                            </td>

                          </tr>
                        );
                      }
                    )}

                  </tbody>

                </table>

              </div>

            ) : (

              <EmptyTable
                message={
                  categories.length
                    ? "No categories match the selected filters."
                    : "No food category data available."
                }
              />

            )}

          </div>

        </div>

        {/* ==============================
            INSIGHTS
        ============================== */}

        <div
          className="card border-0 shadow-sm mb-4"
          style={{
            borderRadius: 16,
            background:
              "linear-gradient(135deg, #f3edff, #ffffff)",
          }}
        >

          <div className="card-body p-3 p-md-4">

            <h4
              className="fw-bold mb-3"
              style={{ color: DARK_PURPLE }}
            >
              💡 Category Insights
            </h4>

            <div className="row g-3">

              <Insight
                title="Category Coverage"
                text={
                  statistics.totalCategories > 0
                    ? `${statistics.usedCategories} of ${statistics.totalCategories} categories are currently being used by food items.`
                    : "No category data available."
                }
              />

              <Insight
                title="Food Distribution"
                text={
                  statistics.totalFoodItems > 0 &&
                  statistics.mostUsedCategory
                    ? `${getCategoryName(
                        statistics.mostUsedCategory
                      )} has the highest number of food items with ${getFoodItemCount(
                        statistics.mostUsedCategory
                      )} items.`
                    : "No food-item distribution data available."
                }
              />

              <Insight
                title="Unused Categories"
                text={
                  statistics.unusedCategories > 0
                    ? `${statistics.unusedCategories} categories currently have no food items assigned to them.`
                    : "All categories currently have food items."
                }
              />

            </div>

          </div>

        </div>

      </main>

      {/* ==============================
          FOOTER
      ============================== */}

      <footer
        className="text-white text-center py-4"
        style={{
          background:
            "linear-gradient(90deg, #351078, #641bc2)",
        }}
      >

        <div className="container">

          <div className="fw-bold">
            ♨ Food Xpress
          </div>

          <div
            className="small mt-1"
            style={{ opacity: 0.85 }}
          >
            Admin Food Category Analytics
          </div>

        </div>

      </footer>

      {/* ==============================
          LOADING
      ============================== */}

      {loading && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background:
              "rgba(255,255,255,0.72)",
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
              style={{
                color: DARK_PURPLE,
              }}
            >
              Loading food category analytics...
            </div>

          </div>

        </div>
      )}

    </div>
  );
}

/* ==========================================
   STAT CARD
========================================== */

function StatCard({
  title,
  value,
  icon,
}) {
  return (
    <div className="col-12 col-sm-6 col-lg-4 col-xl-2">

      <div
        className="card border-0 shadow-sm h-100"
        style={{ borderRadius: 16 }}
      >

        <div className="card-body">

          <div className="d-flex justify-content-between gap-2">

            <div>

              <div className="text-muted small">
                {title}
              </div>

              <div
                className="fw-bold mt-1"
                style={{
                  color: DARK_PURPLE,
                  fontSize: 21,
                  wordBreak: "break-word",
                }}
              >
                {value}
              </div>

            </div>

            <div style={{ fontSize: 27 }}>
              {icon}
            </div>

          </div>

        </div>

      </div>

    </div>
  );
}

/* ==========================================
   SUMMARY CARD
========================================== */

function SummaryCard({
  title,
  value,
  subtitle,
}) {
  return (
    <div
      className="card border-0 shadow-sm h-100"
      style={{ borderRadius: 16 }}
    >

      <div className="card-body">

        <div className="text-muted small">
          {title}
        </div>

        <div
          className="fw-bold"
          style={{
            color: DARK_PURPLE,
            fontSize: 25,
            wordBreak: "break-word",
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

/* ==========================================
   CHART CARD
========================================== */

function ChartCard({
  title,
  children,
}) {
  return (
    <div
      className="card border-0 shadow-sm h-100"
      style={{ borderRadius: 16 }}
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

/* ==========================================
   INSIGHT
========================================== */

function Insight({
  title,
  text,
}) {
  return (
    <div className="col-12 col-md-4">

      <div
        className="p-3 rounded-3 h-100"
        style={{
          background: "#ffffff",
          border: "1px solid #e8ddfa",
        }}
      >

        <div
          className="fw-bold mb-2"
          style={{ color: DARK_PURPLE }}
        >
          {title}
        </div>

        <div className="text-muted small">
          {text}
        </div>

      </div>

    </div>
  );
}

/* ==========================================
   EMPTY CHART
========================================== */

function EmptyChart({
  message = "No chart data available.",
}) {
  return (
    <div
      className="d-flex align-items-center justify-content-center text-muted"
      style={{ height: 350 }}
    >
      {message}
    </div>
  );
}

/* ==========================================
   EMPTY TABLE
========================================== */

function EmptyTable({
  message,
}) {
  return (
    <div className="text-center text-muted py-5">
      {message}
    </div>
  );
}