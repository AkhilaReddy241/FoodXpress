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

const API_BASE_URL = import.meta.env.DEV
  ? "http://localhost:8080"
  : "https://foodxpress-fmpb.onrender.com";

const PURPLE = "#641bc2";
const DARK_PURPLE = "#351078";

function CustomerAnalytics() {
  const navigate = useNavigate();

  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadCustomers();
  }, []);

  const loadCustomers = async () => {
    const token = localStorage.getItem("adminToken");

    if (!token) {
      navigate("/admin/login", { replace: true });
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${API_BASE_URL}/api/admin/customers`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        }
      );

      if (response.status === 401 || response.status === 403) {
        localStorage.removeItem("adminToken");
        navigate("/admin/login", { replace: true });
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to load customer analytics."
        );
      }

      const list = Array.isArray(data)
        ? data
        : Array.isArray(data.customers)
        ? data.customers
        : Array.isArray(data.content)
        ? data.content
        : [];

      setCustomers(list);
    } catch (err) {
      setError(
        err.message || "Unable to load customer analytics."
      );
    } finally {
      setLoading(false);
    }
  };

  /*
   * We only use a customer as blocked/inactive when
   * the backend actually provides a status/active field.
   */
  const customerStatus = (customer) => {
    const status = String(
      customer.status ||
        customer.accountStatus ||
        ""
    ).toUpperCase();

    if (
      status === "BLOCKED" ||
      status === "INACTIVE" ||
      status === "DISABLED"
    ) {
      return "Blocked";
    }

    if (
      status === "ACTIVE" ||
      customer.active === true ||
      customer.enabled === true
    ) {
      return "Active";
    }

    return "Unknown";
  };

  const totalCustomers = customers.length;

  const activeCustomers = customers.filter(
    (customer) => customerStatus(customer) === "Active"
  ).length;

  const blockedCustomers = customers.filter(
    (customer) => customerStatus(customer) === "Blocked"
  ).length;

  const unknownCustomers = customers.filter(
    (customer) => customerStatus(customer) === "Unknown"
  ).length;

  const statusChartData = useMemo(() => {
    const data = [];

    if (activeCustomers > 0) {
      data.push({
        name: "Active",
        value: activeCustomers,
      });
    }

    if (blockedCustomers > 0) {
      data.push({
        name: "Blocked",
        value: blockedCustomers,
      });
    }

    if (unknownCustomers > 0) {
      data.push({
        name: "Unknown",
        value: unknownCustomers,
      });
    }

    return data.length > 0
      ? data
      : [{ name: "No Data", value: 1 }];
  }, [
    activeCustomers,
    blockedCustomers,
    unknownCustomers,
  ]);

  /*
   * Customer growth by month.
   * Supports common registration/date field names.
   */
  const monthlyGrowthData = useMemo(() => {
    const months = {};

    customers.forEach((customer) => {
      const dateValue =
        customer.createdAt ||
        customer.registrationDate ||
        customer.registeredAt ||
        customer.createdDate ||
        customer.joinedAt;

      if (!dateValue) return;

      const date = new Date(dateValue);

      if (Number.isNaN(date.getTime())) return;

      const month = date.toLocaleString("en-IN", {
        month: "short",
        year: "numeric",
      });

      months[month] = (months[month] || 0) + 1;
    });

    return Object.entries(months)
      .map(([month, count]) => ({
        month,
        customers: count,
        sortDate: new Date(
          `1 ${month}`
        ).getTime(),
      }))
      .sort((a, b) => a.sortDate - b.sortDate)
      .map(({ month, customers: count }) => ({
        month,
        customers: count,
      }));
  }, [customers]);

  const colors = [
    PURPLE,
    "#dc3545",
    "#6c757d",
  ];

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f7f4fc",
      }}
    >
      {/* NAVBAR */}
      <nav
        style={{
          background: DARK_PURPLE,
          padding: "14px 22px",
        }}
      >
        <div
          className="container-fluid d-flex flex-wrap justify-content-between align-items-center gap-2"
        >
          <button
            type="button"
            onClick={() => navigate("/admin/customers")}
            className="btn text-white fw-bold"
            style={{
              background: "transparent",
              border: "1px solid rgba(255,255,255,0.4)",
            }}
          >
            ← Manage Customers
          </button>

          <div className="text-white fw-bold fs-5">
            ♨ Food Xpress
          </div>
        </div>
      </nav>

      {/* CONTENT */}
      <div className="container-fluid px-3 px-md-4 py-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div>
            <h2
              className="fw-bold mb-1"
              style={{ color: DARK_PURPLE }}
            >
              Customer Analytics
            </h2>

            <p className="text-muted mb-0">
              View customer statistics and growth.
            </p>
          </div>

          <button
            className="btn text-white"
            style={{ background: PURPLE }}
            onClick={loadCustomers}
          >
            🔄 Refresh Analytics
          </button>
        </div>

        {loading && (
          <div className="text-center py-5">
            <div
              className="spinner-border"
              style={{ color: PURPLE }}
            />
            <p className="mt-3 text-muted">
              Loading customer analytics...
            </p>
          </div>
        )}

        {error && !loading && (
          <div className="alert alert-danger">
            {error}
          </div>
        )}

        {!loading && !error && (
          <>
            {/* STATISTICS */}
            <div className="row g-3 mb-4">
              <div className="col-12 col-md-6 col-xl-3">
                <div
                  className="card border-0 shadow-sm h-100"
                  style={{ borderRadius: "15px" }}
                >
                  <div className="card-body">
                    <div className="text-muted">
                      Total Customers
                    </div>

                    <div
                      className="fs-2 fw-bold"
                      style={{ color: PURPLE }}
                    >
                      {totalCustomers}
                    </div>
                  </div>
                </div>
              </div>

              <div className="col-12 col-md-6 col-xl-3">
                <div
                  className="card border-0 shadow-sm h-100"
                  style={{ borderRadius: "15px" }}
                >
                  <div className="card-body">
                    <div className="text-muted">
                      Active Customers
                    </div>

                    <div className="fs-2 fw-bold text-success">
                      {activeCustomers}
                    </div>
                  </div>
                </div>
              </div>

              <div className="col-12 col-md-6 col-xl-3">
                <div
                  className="card border-0 shadow-sm h-100"
                  style={{ borderRadius: "15px" }}
                >
                  <div className="card-body">
                    <div className="text-muted">
                      Blocked Customers
                    </div>

                    <div className="fs-2 fw-bold text-danger">
                      {blockedCustomers}
                    </div>
                  </div>
                </div>
              </div>

              <div className="col-12 col-md-6 col-xl-3">
                <div
                  className="card border-0 shadow-sm h-100"
                  style={{ borderRadius: "15px" }}
                >
                  <div className="card-body">
                    <div className="text-muted">
                      Status Not Provided
                    </div>

                    <div className="fs-2 fw-bold text-secondary">
                      {unknownCustomers}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* CHARTS */}
            <div className="row g-4">
              {/* PIE CHART */}
              <div className="col-12 col-lg-5">
                <div
                  className="card border-0 shadow-sm h-100"
                  style={{ borderRadius: "18px" }}
                >
                  <div className="card-body">
                    <h5
                      className="fw-bold"
                      style={{ color: DARK_PURPLE }}
                    >
                      Customer Status
                    </h5>

                    <p className="text-muted small">
                      Current customer account status.
                    </p>

                    <div style={{ width: "100%", height: 350 }}>
                      <ResponsiveContainer>
                        <PieChart>
                          <Pie
                            data={statusChartData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            outerRadius={110}
                            label
                          >
                            {statusChartData.map(
                              (_, index) => (
                                <Cell
                                  key={index}
                                  fill={
                                    colors[
                                      index %
                                        colors.length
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
                    </div>
                  </div>
                </div>
              </div>

              {/* BAR CHART */}
              <div className="col-12 col-lg-7">
                <div
                  className="card border-0 shadow-sm h-100"
                  style={{ borderRadius: "18px" }}
                >
                  <div className="card-body">
                    <h5
                      className="fw-bold"
                      style={{ color: DARK_PURPLE }}
                    >
                      Customer Growth
                    </h5>

                    <p className="text-muted small">
                      Customers registered by month.
                    </p>

                    {monthlyGrowthData.length === 0 ? (
                      <div className="text-center text-muted py-5">
                        Registration date information is
                        not available.
                      </div>
                    ) : (
                      <div
                        style={{
                          width: "100%",
                          height: 350,
                        }}
                      >
                        <ResponsiveContainer>
                          <BarChart
                            data={monthlyGrowthData}
                          >
                            <CartesianGrid strokeDasharray="3 3" />

                            <XAxis dataKey="month" />

                            <YAxis allowDecimals={false} />

                            <Tooltip />

                            <Legend />

                            <Bar
                              dataKey="customers"
                              name="Customers"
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
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* SUMMARY */}
            <div className="card border-0 shadow-sm mt-4">
              <div className="card-body">
                <h5
                  className="fw-bold"
                  style={{ color: DARK_PURPLE }}
                >
                  Customer Summary
                </h5>

                <div className="table-responsive">
                  <table className="table align-middle mb-0">
                    <thead>
                      <tr>
                        <th>Status</th>
                        <th>Customers</th>
                        <th>Percentage</th>
                      </tr>
                    </thead>

                    <tbody>
                      <tr>
                        <td>Active</td>
                        <td>{activeCustomers}</td>
                        <td>
                          {totalCustomers
                            ? (
                                (activeCustomers /
                                  totalCustomers) *
                                100
                              ).toFixed(1)
                            : 0}
                          %
                        </td>
                      </tr>

                      <tr>
                        <td>Blocked</td>
                        <td>{blockedCustomers}</td>
                        <td>
                          {totalCustomers
                            ? (
                                (blockedCustomers /
                                  totalCustomers) *
                                100
                              ).toFixed(1)
                            : 0}
                          %
                        </td>
                      </tr>

                      <tr>
                        <td>Unknown</td>
                        <td>{unknownCustomers}</td>
                        <td>
                          {totalCustomers
                            ? (
                                (unknownCustomers /
                                  totalCustomers) *
                                100
                              ).toFixed(1)
                            : 0}
                          %
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default CustomerAnalytics;