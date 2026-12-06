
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

const CHART_COLORS = [
  "#641bc2",
  "#8b5cf6",
  "#c084fc",
  "#f59e0b",
  "#10b981",
  "#ef4444",
];

const DeliveryPartnerAnalytics = () => {
  const navigate = useNavigate();

  const [partners, setPartners] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [vehicleFilter, setVehicleFilter] = useState("ALL");

  const token = localStorage.getItem("adminToken");

  useEffect(() => {
    loadPartners();
  }, []);

  const loadPartners = async () => {
    try {
      setLoading(true);

      const response = await fetch(
        `${API_BASE_URL}/api/admin/delivery-partners`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) {
        throw new Error(
          `Failed to load delivery partners (${response.status})`
        );
      }

      const data = await response.json();

      const partnerList = Array.isArray(data)
        ? data
        : data.deliveryPartners ||
          data.partners ||
          data.content ||
          [];

      setPartners(partnerList);
    } catch (error) {
      console.error("Delivery partner analytics error:", error);
      alert(error.message || "Unable to load delivery partner analytics.");
    } finally {
      setLoading(false);
    }
  };

  const getStatus = (partner) => {
    return (
      partner.status ||
      partner.approvalStatus ||
      (partner.approved === true
        ? "APPROVED"
        : partner.rejected === true
        ? "REJECTED"
        : "PENDING")
    );
  };

  const getAvailability = (partner) => {
    return partner.available === true ||
      partner.isAvailable === true
      ? "ONLINE"
      : "OFFLINE";
  };

  const getVehicleType = (partner) => {
    return (
      partner.vehicleType ||
      partner.vehicle ||
      "UNKNOWN"
    ).toUpperCase();
  };

  const filteredPartners = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    return partners.filter((partner) => {
      const searchableText = [
        partner.name,
        partner.fullName,
        partner.firstName,
        partner.lastName,
        partner.phone,
        partner.mobile,
        partner.email,
        partner.vehicleType,
        partner.vehicleNumber,
        partner.licenseNumber,
        partner.idProofNumber,
        partner.upiId,
        partner.city,
        partner.state,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        !search || searchableText.includes(search);

      const status = String(getStatus(partner)).toUpperCase();

      const matchesStatus =
        statusFilter === "ALL" ||
        status === statusFilter;

      const vehicle = getVehicleType(partner);

      const matchesVehicle =
        vehicleFilter === "ALL" ||
        vehicle === vehicleFilter;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesVehicle
      );
    });
  }, [
    partners,
    searchTerm,
    statusFilter,
    vehicleFilter,
  ]);

  const totalPartners = partners.length;

  const pendingPartners = partners.filter(
    (p) =>
      String(getStatus(p)).toUpperCase() === "PENDING"
  ).length;

  const approvedPartners = partners.filter(
    (p) =>
      String(getStatus(p)).toUpperCase() === "APPROVED"
  ).length;

  const rejectedPartners = partners.filter(
    (p) =>
      String(getStatus(p)).toUpperCase() === "REJECTED"
  ).length;

  const onlinePartners = partners.filter(
    (p) => getAvailability(p) === "ONLINE"
  ).length;

  const offlinePartners =
    totalPartners - onlinePartners;

  const approvalRate =
    totalPartners > 0
      ? ((approvedPartners / totalPartners) * 100).toFixed(1)
      : "0.0";

  const rejectionRate =
    totalPartners > 0
      ? ((rejectedPartners / totalPartners) * 100).toFixed(1)
      : "0.0";

  const pendingRate =
    totalPartners > 0
      ? ((pendingPartners / totalPartners) * 100).toFixed(1)
      : "0.0";

  const statusData = [
    {
      name: "Approved",
      value: approvedPartners,
    },
    {
      name: "Pending",
      value: pendingPartners,
    },
    {
      name: "Rejected",
      value: rejectedPartners,
    },
  ];

  const availabilityData = [
    {
      name: "Online",
      value: onlinePartners,
    },
    {
      name: "Offline",
      value: offlinePartners,
    },
  ];

  const vehicleCounts = {};

  partners.forEach((partner) => {
    const vehicle = getVehicleType(partner);

    vehicleCounts[vehicle] =
      (vehicleCounts[vehicle] || 0) + 1;
  });

  const vehicleData = Object.entries(vehicleCounts)
    .map(([name, value]) => ({
      name,
      value,
    }))
    .sort((a, b) => b.value - a.value);

  const topVehicle =
    vehicleData.length > 0
      ? vehicleData[0]
      : null;

  const activeApprovalData = [
    {
      name: "Approved",
      count: approvedPartners,
    },
    {
      name: "Pending",
      count: pendingPartners,
    },
    {
      name: "Rejected",
      count: rejectedPartners,
    },
  ];

  const getPartnerName = (partner) => {
    return (
      partner.name ||
      partner.fullName ||
      `${partner.firstName || ""} ${
        partner.lastName || ""
      }`.trim() ||
      "N/A"
    );
  };

  const getStatusBadge = (status) => {
    const normalized = String(status).toUpperCase();

    if (normalized === "APPROVED") {
      return (
        <span className="badge bg-success px-3 py-2">
          Approved
        </span>
      );
    }

    if (normalized === "REJECTED") {
      return (
        <span className="badge bg-danger px-3 py-2">
          Rejected
        </span>
      );
    }

    return (
      <span className="badge bg-warning text-dark px-3 py-2">
        Pending
      </span>
    );
  };

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("ALL");
    setVehicleFilter("ALL");
  };

  const logout = () => {
    localStorage.removeItem("adminToken");
    localStorage.removeItem("adminName");
    localStorage.removeItem("adminEmail");

    navigate("/admin/login");
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f6f3fb",
      }}
    >
      {/* NAVBAR */}
      <nav
        className="navbar navbar-expand-lg shadow-sm"
        style={{
          background: DARK_PURPLE,
          minHeight: "70px",
        }}
      >
        <div className="container-fluid px-3 px-md-4">
          <div
            className="navbar-brand mb-0"
            style={{ cursor: "pointer" }}
            onClick={() => navigate("/admin/dashboard")}
          >
            <span
              className="fw-bold fs-4 text-white"
              style={{ whiteSpace: "nowrap" }}
            >
              <span style={{ color: "#ff8a00" }}>♨</span>{" "}
              Food <span style={{ color: "#c99bff" }}>Xpress</span>
            </span>
          </div>

          <div className="d-flex align-items-center gap-2 ms-auto">
            <button
              className="btn btn-light btn-sm fw-semibold"
              onClick={() => navigate("/admin/delivery-partners")}
            >
              ← Back to Delivery Partners
            </button>

            <button
              className="btn btn-outline-light btn-sm"
              onClick={logout}
            >
              Logout
            </button>
          </div>
        </div>
      </nav>

      {/* CONTENT */}
      <main className="container-fluid px-3 px-md-4 py-4">
        {/* HEADER */}
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div>
            <h2
              className="fw-bold mb-1"
              style={{ color: DARK_PURPLE }}
            >
              Delivery Partner Analytics
            </h2>

            <p className="text-muted mb-0">
              Analyze delivery partner registration, approval,
              availability and vehicle data.
            </p>
          </div>

          <button
            className="btn text-white fw-semibold"
            style={{ background: PURPLE }}
            onClick={loadPartners}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "↻ Refresh"}
          </button>
        </div>

        {/* MAIN STATS */}
        <div className="row g-3 mb-4">
          <div className="col-6 col-md-4 col-xl-3">
            <div
              className="card border-0 shadow-sm h-100"
              style={{ borderRadius: "14px" }}
            >
              <div className="card-body">
                <div className="text-muted small">
                  Total Partners
                </div>

                <div
                  className="fs-2 fw-bold mt-2"
                  style={{ color: DARK_PURPLE }}
                >
                  {totalPartners}
                </div>

                <small className="text-muted">
                  Registered partners
                </small>
              </div>
            </div>
          </div>

          <div className="col-6 col-md-4 col-xl-3">
            <div
              className="card border-0 shadow-sm h-100"
              style={{ borderRadius: "14px" }}
            >
              <div className="card-body">
                <div className="text-muted small">
                  Pending Approval
                </div>

                <div className="fs-2 fw-bold text-warning mt-2">
                  {pendingPartners}
                </div>

                <small className="text-muted">
                  {pendingRate}% of total
                </small>
              </div>
            </div>
          </div>

          <div className="col-6 col-md-4 col-xl-3">
            <div
              className="card border-0 shadow-sm h-100"
              style={{ borderRadius: "14px" }}
            >
              <div className="card-body">
                <div className="text-muted small">
                  Approved Partners
                </div>

                <div className="fs-2 fw-bold text-success mt-2">
                  {approvedPartners}
                </div>

                <small className="text-muted">
                  {approvalRate}% approval rate
                </small>
              </div>
            </div>
          </div>

          <div className="col-6 col-md-4 col-xl-3">
            <div
              className="card border-0 shadow-sm h-100"
              style={{ borderRadius: "14px" }}
            >
              <div className="card-body">
                <div className="text-muted small">
                  Rejected Partners
                </div>

                <div className="fs-2 fw-bold text-danger mt-2">
                  {rejectedPartners}
                </div>

                <small className="text-muted">
                  {rejectionRate}% of total
                </small>
              </div>
            </div>
          </div>
        </div>

        {/* ONLINE / OFFLINE STATS */}
        <div className="row g-3 mb-4">
          <div className="col-6 col-md-3">
            <div
              className="card border-0 shadow-sm"
              style={{ borderRadius: "14px" }}
            >
              <div className="card-body">
                <div className="text-muted small">
                  Online Now
                </div>

                <div className="fs-3 fw-bold text-success mt-1">
                  {onlinePartners}
                </div>

                <small className="text-muted">
                  Currently available
                </small>
              </div>
            </div>
          </div>

          <div className="col-6 col-md-3">
            <div
              className="card border-0 shadow-sm"
              style={{ borderRadius: "14px" }}
            >
              <div className="card-body">
                <div className="text-muted small">
                  Offline
                </div>

                <div className="fs-3 fw-bold text-secondary mt-1">
                  {offlinePartners}
                </div>

                <small className="text-muted">
                  Currently unavailable
                </small>
              </div>
            </div>
          </div>

          <div className="col-6 col-md-3">
            <div
              className="card border-0 shadow-sm"
              style={{ borderRadius: "14px" }}
            >
              <div className="card-body">
                <div className="text-muted small">
                  Top Vehicle
                </div>

                <div
                  className="fs-3 fw-bold mt-1"
                  style={{ color: PURPLE }}
                >
                  {topVehicle ? topVehicle.name : "N/A"}
                </div>

                <small className="text-muted">
                  {topVehicle
                    ? `${topVehicle.value} partners`
                    : "No data"}
                </small>
              </div>
            </div>
          </div>

          <div className="col-6 col-md-3">
            <div
              className="card border-0 shadow-sm"
              style={{ borderRadius: "14px" }}
            >
              <div className="card-body">
                <div className="text-muted small">
                  Vehicle Types
                </div>

                <div
                  className="fs-3 fw-bold mt-1"
                  style={{ color: DARK_PURPLE }}
                >
                  {vehicleData.length}
                </div>

                <small className="text-muted">
                  Different vehicle categories
                </small>
              </div>
            </div>
          </div>
        </div>

        {/* FILTERS */}
        <div
          className="card border-0 shadow-sm mb-4"
          style={{ borderRadius: "14px" }}
        >
          <div className="card-body">
            <div className="row g-3">
              <div className="col-12 col-lg-5">
                <label className="form-label fw-semibold">
                  Search Partner
                </label>

                <input
                  type="text"
                  className="form-control"
                  placeholder="Name, phone, email, vehicle, license..."
                  value={searchTerm}
                  onChange={(e) =>
                    setSearchTerm(e.target.value)
                  }
                />
              </div>

              <div className="col-12 col-md-6 col-lg-3">
                <label className="form-label fw-semibold">
                  Status
                </label>

                <select
                  className="form-select"
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value)
                  }
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PENDING">Pending</option>
                  <option value="APPROVED">Approved</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </div>

              <div className="col-12 col-md-6 col-lg-3">
                <label className="form-label fw-semibold">
                  Vehicle Type
                </label>

                <select
                  className="form-select"
                  value={vehicleFilter}
                  onChange={(e) =>
                    setVehicleFilter(e.target.value)
                  }
                >
                  <option value="ALL">
                    All Vehicle Types
                  </option>

                  {vehicleData.map((vehicle) => (
                    <option
                      key={vehicle.name}
                      value={vehicle.name}
                    >
                      {vehicle.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-12 col-lg-1 d-flex align-items-end">
                <button
                  className="btn btn-outline-secondary w-100"
                  onClick={clearFilters}
                >
                  Clear
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* CHARTS */}
        <div className="row g-4 mb-4">
          {/* STATUS CHART */}
          <div className="col-12 col-lg-6">
            <div
              className="card border-0 shadow-sm h-100"
              style={{ borderRadius: "14px" }}
            >
              <div className="card-body">
                <h5
                  className="fw-bold mb-1"
                  style={{ color: DARK_PURPLE }}
                >
                  Partner Approval Status
                </h5>

                <p className="text-muted small">
                  Distribution of delivery partner approval status.
                </p>

                <div style={{ width: "100%", height: 330 }}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie
                        data={statusData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={105}
                        label
                      >
                        {statusData.map((entry, index) => (
  <Cell
    key={`status-${index}`}
    fill={
      index === 0
        ? "#22c55e"   // Approved - Green
        : index === 1
        ? "#f59e0b"   // Pending - Orange
        : "#ef4444"   // Rejected - Red
    }
  
                          />
                        ))}
                      </Pie>

                      <Tooltip />

                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>

          {/* AVAILABILITY CHART */}
          <div className="col-12 col-lg-6">
            <div
              className="card border-0 shadow-sm h-100"
              style={{ borderRadius: "14px" }}
            >
              <div className="card-body">
                <h5
                  className="fw-bold mb-1"
                  style={{ color: DARK_PURPLE }}
                >
                  Online vs Offline
                </h5>

                <p className="text-muted small">
                  Current delivery partner availability.
                </p>

                <div style={{ width: "100%", height: 330 }}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie
                        data={availabilityData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={105}
                        label
                      >
                        {availabilityData.map(
                          (entry, index) => (
                            <Cell
                              key={`availability-${index}`}
                              fill={
                                index === 0
                                  ? "#10b981"
                                  : "#6b7280"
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

          {/* VEHICLE CHART */}
          <div className="col-12">
            <div
              className="card border-0 shadow-sm"
              style={{ borderRadius: "14px" }}
            >
              <div className="card-body">
                <h5
                  className="fw-bold mb-1"
                  style={{ color: DARK_PURPLE }}
                >
                  Vehicle Type Distribution
                </h5>

                <p className="text-muted small">
                  Number of delivery partners by vehicle type.
                </p>

                <div style={{ width: "100%", height: 350 }}>
                  <ResponsiveContainer>
                    <BarChart
                      data={vehicleData}
                      margin={{
                        top: 10,
                        right: 20,
                        left: 0,
                        bottom: 10,
                      }}
                    >
                      <CartesianGrid strokeDasharray="3 3" />

                      <XAxis dataKey="name" />

                      <YAxis allowDecimals={false} />

                      <Tooltip />

                      <Bar
                        dataKey="value"
                        name="Partners"
                        fill={PURPLE}
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>

          {/* APPROVAL BAR CHART */}
          <div className="col-12">
            <div
              className="card border-0 shadow-sm"
              style={{ borderRadius: "14px" }}
            >
              <div className="card-body">
                <h5
                  className="fw-bold mb-1"
                  style={{ color: DARK_PURPLE }}
                >
                  Approval Performance
                </h5>

                <p className="text-muted small">
                  Partner count by approval stage.
                </p>

                <div style={{ width: "100%", height: 330 }}>
                  <ResponsiveContainer>
                    <BarChart
                      data={activeApprovalData}
                      margin={{
                        top: 10,
                        right: 20,
                        left: 0,
                        bottom: 10,
                      }}
                    >
                      <CartesianGrid strokeDasharray="3 3" />

                      <XAxis dataKey="name" />

                      <YAxis allowDecimals={false} />

                      <Tooltip />

                      <Bar
                        dataKey="count"
                        name="Partners"
                        fill="#8b5cf6"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* SUMMARY CARDS */}
        <div className="row g-4 mb-4">
          <div className="col-12 col-md-4">
            <div
              className="card border-0 shadow-sm h-100"
              style={{ borderRadius: "14px" }}
            >
              <div className="card-body">
                <div className="fs-2 mb-2">✅</div>

                <h6 className="fw-bold">
                  Approval Rate
                </h6>

                <div
                  className="fs-3 fw-bold"
                  style={{ color: PURPLE }}
                >
                  {approvalRate}%
                </div>

                <p className="text-muted small mb-0">
                  Percentage of registered partners who
                  are approved.
                </p>
              </div>
            </div>
          </div>

          <div className="col-12 col-md-4">
            <div
              className="card border-0 shadow-sm h-100"
              style={{ borderRadius: "14px" }}
            >
              <div className="card-body">
                <div className="fs-2 mb-2">⏳</div>

                <h6 className="fw-bold">
                  Pending Review
                </h6>

                <div className="fs-3 fw-bold text-warning">
                  {pendingPartners}
                </div>

                <p className="text-muted small mb-0">
                  Partners waiting for admin approval.
                </p>
              </div>
            </div>
          </div>

          <div className="col-12 col-md-4">
            <div
              className="card border-0 shadow-sm h-100"
              style={{ borderRadius: "14px" }}
            >
              <div className="card-body">
                <div className="fs-2 mb-2">🚚</div>

                <h6 className="fw-bold">
                  Online Partners
                </h6>

                <div className="fs-3 fw-bold text-success">
                  {onlinePartners}
                </div>

                <p className="text-muted small mb-0">
                  Partners currently available for deliveries.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* PERFORMANCE TABLE */}
        <div
          className="card border-0 shadow-sm mb-4"
          style={{ borderRadius: "14px" }}
        >
          <div className="card-body p-0">
            <div className="p-3 border-bottom">
              <h5
                className="fw-bold mb-1"
                style={{ color: DARK_PURPLE }}
              >
                Delivery Partner Analysis
              </h5>

              <small className="text-muted">
                Showing {filteredPartners.length} of{" "}
                {partners.length} partners
              </small>
            </div>

            {loading ? (
              <div className="text-center py-5">
                <div
                  className="spinner-border"
                  style={{ color: PURPLE }}
                ></div>

                <p className="text-muted mt-3 mb-0">
                  Loading analytics...
                </p>
              </div>
            ) : filteredPartners.length === 0 ? (
              <div className="text-center py-5">
                <div className="fs-1">🚚</div>

                <h5 className="fw-bold mt-2">
                  No partners found
                </h5>

                <p className="text-muted mb-0">
                  Try changing your filters.
                </p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead
                    style={{
                      background: "#f4effb",
                    }}
                  >
                    <tr>
                      <th className="px-3 py-3">
                        Partner
                      </th>

                      <th className="py-3">
                        Vehicle
                      </th>

                      <th className="py-3">
                        Status
                      </th>

                      <th className="py-3">
                        Availability
                      </th>

                      <th className="py-3">
                        Phone
                      </th>

                      <th className="py-3">
                        Email
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredPartners.map((partner) => (
                      <tr key={partner.id}>
                        <td className="px-3">
                          <div className="fw-semibold">
                            {getPartnerName(partner)}
                          </div>

                          <small className="text-muted">
                            ID: #{partner.id}
                          </small>
                        </td>

                        <td>
                          <div className="fw-semibold">
                            {getVehicleType(partner)}
                          </div>

                          <small className="text-muted">
                            {partner.vehicleNumber ||
                              "No vehicle number"}
                          </small>
                        </td>

                        <td>
                          {getStatusBadge(
                            getStatus(partner)
                          )}
                        </td>

                        <td>
                          {getAvailability(partner) ===
                          "ONLINE" ? (
                            <span className="badge bg-success-subtle text-success px-3 py-2">
                              ● Online
                            </span>
                          ) : (
                            <span className="badge bg-secondary-subtle text-secondary px-3 py-2">
                              ● Offline
                            </span>
                          )}
                        </td>

                        <td>
                          {partner.phone ||
                            partner.mobile ||
                            "N/A"}
                        </td>

                        <td>
                          {partner.email || "N/A"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* INSIGHTS */}
        <div
          className="card border-0 shadow-sm mb-4"
          style={{ borderRadius: "14px" }}
        >
          <div className="card-body">
            <h5
              className="fw-bold mb-3"
              style={{ color: DARK_PURPLE }}
            >
              Analytics Insights
            </h5>

            <div className="row g-3">
              <div className="col-12 col-md-6">
                <div className="p-3 bg-light rounded">
                  <div className="fw-semibold">
                    Approval Performance
                  </div>

                  <div className="text-muted small mt-1">
                    {approvedPartners} out of{" "}
                    {totalPartners} registered partners
                    are currently approved.
                  </div>
                </div>
              </div>

              <div className="col-12 col-md-6">
                <div className="p-3 bg-light rounded">
                  <div className="fw-semibold">
                    Pending Work
                  </div>

                  <div className="text-muted small mt-1">
                    {pendingPartners} partner
                    {pendingPartners === 1 ? "" : "s"}{" "}
                    {pendingPartners === 1 ? "is" : "are"}{" "}
                    waiting for approval.
                  </div>
                </div>
              </div>

              <div className="col-12 col-md-6">
                <div className="p-3 bg-light rounded">
                  <div className="fw-semibold">
                    Availability
                  </div>

                  <div className="text-muted small mt-1">
                    {onlinePartners} of{" "}
                    {totalPartners} partners are
                    currently online.
                  </div>
                </div>
              </div>

              <div className="col-12 col-md-6">
                <div className="p-3 bg-light rounded">
                  <div className="fw-semibold">
                    Most Common Vehicle
                  </div>

                  <div className="text-muted small mt-1">
                    {topVehicle
                      ? `${topVehicle.name} is the most common vehicle type with ${topVehicle.value} partner${
                          topVehicle.value === 1
                            ? ""
                            : "s"
                        }.`
                      : "Vehicle data is not available."}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* FOOTER */}
      <footer
        className="text-white mt-5"
        style={{ background: DARK_PURPLE }}
      >
        <div className="container-fluid px-3 px-md-4 py-3">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div>
              <span style={{ color: "#ff8a00" }}>♨</span>{" "}
              <strong>Food Xpress</strong>
            </div>

            <div className="small opacity-75">
              Delivery Partner Analytics
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default DeliveryPartnerAnalytics;
