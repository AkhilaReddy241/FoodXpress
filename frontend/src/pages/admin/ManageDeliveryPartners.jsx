
import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";

const API_BASE_URL = import.meta.env.DEV
  ? "http://localhost:8080"
  : "https://foodxpress-fmpb.onrender.com";

const PURPLE = "#641bc2";
const DARK_PURPLE = "#351078";

const ManageDeliveryPartners = () => {
  const navigate = useNavigate();

  const [partners, setPartners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);

  const [selectedPartner, setSelectedPartner] = useState(null);
  const [showDetails, setShowDetails] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [availabilityFilter, setAvailabilityFilter] = useState("ALL");

  const [rejectPartner, setRejectPartner] = useState(null);
  const [rejectReason, setRejectReason] = useState("");

  const token = localStorage.getItem("adminToken");

  const authHeaders = {
    Authorization: `Bearer ${token}`,
  };

  // =========================================================
  // STATUS NORMALIZATION
  // =========================================================

  const normalizeStatus = (value) => {
    if (!value) return "";

    const status = String(value)
      .trim()
      .toUpperCase()
      .replace(/[\s-]+/g, "_");

    if (
      [
        "PENDING",
        "PENDING_APPROVAL",
        "WAITING_FOR_APPROVAL",
        "AWAITING_APPROVAL",
        "UNDER_REVIEW",
        "SUBMITTED",
      ].includes(status)
    ) {
      return "PENDING";
    }

    if (
      ["APPROVED", "ACCEPTED", "ACTIVE"].includes(status)
    ) {
      return "APPROVED";
    }

    if (
      ["REJECTED", "DECLINED", "DENIED"].includes(status)
    ) {
      return "REJECTED";
    }

    return status;
  };

  const getStatus = (partner) => {
    if (!partner) return "PENDING";

    const approvalValue =
      partner.approvalStatus ??
      partner.approval_status ??
      partner.applicationStatus ??
      partner.application_status ??
      partner.reviewStatus ??
      partner.review_status;

    if (
      approvalValue !== null &&
      approvalValue !== undefined &&
      approvalValue !== ""
    ) {
      return normalizeStatus(approvalValue);
    }

    if (partner.approved === true) return "APPROVED";
    if (partner.rejected === true) return "REJECTED";

    return normalizeStatus(partner.status) || "PENDING";
  };

  // =========================================================
  // COMMON API ERROR HANDLER
  // =========================================================

  const getErrorMessage = async (response) => {
    try {
      const data = await response.json();

      return (
        data.message ||
        data.error ||
        `Request failed (${response.status})`
      );
    } catch {
      const text = await response.text().catch(() => "");

      return text || `Request failed (${response.status})`;
    }
  };

  // =========================================================
  // LOAD ALL DELIVERY PARTNERS
  // =========================================================

  const loadPartners = useCallback(async () => {
    try {
      setLoading(true);

      if (!token) {
        alert("Admin session expired. Please login again.");
        navigate("/admin/login");
        return;
      }

      const response = await fetch(
        `${API_BASE_URL}/api/admin/delivery-partners`,
        {
          method: "GET",
          headers: {
            ...authHeaders,
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      const data = await response.json();

      const partnerList = Array.isArray(data)
        ? data
        : data.deliveryPartners ||
          data.partners ||
          data.content ||
          [];

      console.log("Delivery partners:", partnerList);

      setPartners(partnerList);
    } catch (error) {
      console.error("Error loading delivery partners:", error);
      alert(error.message || "Unable to load delivery partners.");
    } finally {
      setLoading(false);
    }
  }, [navigate, token]);

  useEffect(() => {
    loadPartners();
  }, [loadPartners]);

  // =========================================================
  // LOAD INDIVIDUAL PARTNER DETAILS
  // =========================================================

  const loadPartnerDetails = async (id) => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/delivery-partners/${id}`,
        {
          headers: {
            ...authHeaders,
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      const data = await response.json();

      setSelectedPartner(data);
      setShowDetails(true);
    } catch (error) {
      console.error("Partner details error:", error);
      alert(error.message || "Unable to load partner details.");
    }
  };

  // =========================================================
  // APPROVE DELIVERY PARTNER
  // =========================================================

  const approvePartner = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to approve this delivery partner?"
    );

    if (!confirmed) return;

    try {
      setActionLoading(`approve-${id}`);

      const response = await fetch(
        `${API_BASE_URL}/api/admin/delivery-partners/${id}/approve`,
        {
          method: "PATCH",
          headers: authHeaders,
        }
      );

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      alert("Delivery partner approved successfully.");

      await loadPartners();

      if (selectedPartner?.id === id) {
        await loadPartnerDetails(id);
      }
    } catch (error) {
      console.error("Approve error:", error);
      alert(error.message || "Unable to approve delivery partner.");
    } finally {
      setActionLoading(null);
    }
  };

  // =========================================================
  // OPEN REJECTION MODAL
  // =========================================================

  const openRejectModal = (partner) => {
    setRejectPartner(partner);
    setRejectReason("");
  };

  // =========================================================
  // REJECT DELIVERY PARTNER WITH REASON
  // =========================================================

  const rejectPartnerAction = async () => {
    if (!rejectPartner) return;

    const reason = rejectReason.trim();

    if (!reason) {
      alert("Please enter a rejection reason.");
      return;
    }

    if (reason.length > 1000) {
      alert("Rejection reason cannot exceed 1000 characters.");
      return;
    }

    const id = rejectPartner.id;

    try {
      setActionLoading(`reject-${id}`);

      const response = await fetch(
        `${API_BASE_URL}/api/admin/delivery-partners/${id}/reject`,
        {
          method: "PATCH",
          headers: {
            ...authHeaders,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            reason: reason,
          }),
        }
      );

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      alert("Delivery partner rejected successfully.");

      setRejectPartner(null);
      setRejectReason("");

      await loadPartners();

      if (selectedPartner?.id === id) {
        await loadPartnerDetails(id);
      }
    } catch (error) {
      console.error("Reject error:", error);
      alert(error.message || "Unable to reject delivery partner.");
    } finally {
      setActionLoading(null);
    }
  };

  // =========================================================
  // VIEW ID PROOF
  // =========================================================

  const viewIdProof = async (id) => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/delivery-partners/${id}/id-proof`,
        {
          headers: authHeaders,
        }
      );

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);

      const newWindow = window.open(url, "_blank");

      if (!newWindow) {
        URL.revokeObjectURL(url);
        alert("Please allow pop-ups to view the document.");
        return;
      }

      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) {
      console.error("ID proof error:", error);
      alert(error.message || "Unable to open ID proof.");
    }
  };

  // =========================================================
  // VIEW LICENSE PROOF
  // =========================================================

  const viewLicenseProof = async (id) => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/delivery-partners/${id}/license-proof`,
        {
          headers: authHeaders,
        }
      );

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);

      const newWindow = window.open(url, "_blank");

      if (!newWindow) {
        URL.revokeObjectURL(url);
        alert("Please allow pop-ups to view the document.");
        return;
      }

      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) {
      console.error("License proof error:", error);
      alert(error.message || "Unable to open license proof.");
    }
  };

  // =========================================================
  // AVAILABILITY
  // =========================================================

  const getAvailability = (partner) => {
    return partner.available === true ||
      partner.isAvailable === true
      ? "ONLINE"
      : "OFFLINE";
  };

  // =========================================================
  // STATUS BADGE
  // =========================================================

  const getStatusBadge = (status) => {
    const normalized = normalizeStatus(status);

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

    if (normalized === "PENDING") {
      return (
        <span className="badge bg-warning text-dark px-3 py-2">
          Pending Approval
        </span>
      );
    }

    return (
      <span className="badge bg-secondary px-3 py-2">
        {normalized || "Unknown"}
      </span>
    );
  };

  // =========================================================
  // AVAILABILITY BADGE
  // =========================================================

  const getAvailabilityBadge = (partner) => {
    const availability = getAvailability(partner);

    return availability === "ONLINE" ? (
      <span className="badge bg-success-subtle text-success px-3 py-2">
        ● Online
      </span>
    ) : (
      <span className="badge bg-secondary-subtle text-secondary px-3 py-2">
        ● Offline
      </span>
    );
  };

  // =========================================================
  // SEARCH AND FILTER
  // =========================================================

  const filteredPartners = partners.filter((partner) => {
    const search = searchTerm.trim().toLowerCase();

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
      partner.address,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    const matchesSearch =
      !search || searchableText.includes(search);

    const status = getStatus(partner);

    const matchesStatus =
      statusFilter === "ALL" || status === statusFilter;

    const availability = getAvailability(partner);

    const matchesAvailability =
      availabilityFilter === "ALL" ||
      availability === availabilityFilter;

    return (
      matchesSearch &&
      matchesStatus &&
      matchesAvailability
    );
  });

  // =========================================================
  // DASHBOARD COUNTS
  // =========================================================

  const totalPartners = partners.length;

  const pendingPartners = partners.filter(
    (partner) => getStatus(partner) === "PENDING"
  ).length;

  const approvedPartners = partners.filter(
    (partner) => getStatus(partner) === "APPROVED"
  ).length;

  const rejectedPartners = partners.filter(
    (partner) => getStatus(partner) === "REJECTED"
  ).length;

  const onlinePartners = partners.filter(
    (partner) => getAvailability(partner) === "ONLINE"
  ).length;

  // =========================================================
  // FORMAT DATE
  // =========================================================

  const formatDate = (value) => {
    if (!value) return "Not available";

    try {
      return new Date(value).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      });
    } catch {
      return "Not available";
    }
  };

  // =========================================================
  // CLOSE MODALS
  // =========================================================

  const closeDetails = () => {
    setShowDetails(false);
    setSelectedPartner(null);
  };

  const closeRejectModal = () => {
    setRejectPartner(null);
    setRejectReason("");
  };

  // =========================================================
  // LOGOUT
  // =========================================================

  const logout = () => {
    localStorage.removeItem("adminToken");
    localStorage.removeItem("adminName");
    localStorage.removeItem("adminEmail");

    navigate("/admin/login");
  };

  // =========================================================
  // RENDER
  // =========================================================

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
              onClick={() => navigate("/admin/dashboard")}
            >
              ← Back to Dashboard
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

      <main className="container-fluid px-3 px-md-4 py-4">

        {/* PAGE HEADING */}

        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div>
            <h2
              className="fw-bold mb-1"
              style={{ color: DARK_PURPLE }}
            >
              Delivery Partner Management
            </h2>

            <p className="text-muted mb-0">
              Manage registration, approval and delivery partner availability.
            </p>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <button
              className="btn text-white fw-semibold"
              style={{ background: PURPLE }}
              onClick={() =>
                navigate("/admin/delivery-partners/analytics")
              }
            >
              📊 View Analytics
            </button>

            <button
              className="btn text-white fw-semibold"
              style={{ background: PURPLE }}
              onClick={loadPartners}
              disabled={loading}
            >
              {loading ? "Refreshing..." : "↻ Refresh"}
            </button>
          </div>
        </div>

        {/* STATISTICS */}

        <div className="row g-3 mb-4">
          {[
            {
              title: "Total Partners",
              count: totalPartners,
              color: DARK_PURPLE,
            },
            {
              title: "Pending Approval",
              count: pendingPartners,
              color: "#d39e00",
            },
            {
              title: "Approved",
              count: approvedPartners,
              color: "#198754",
            },
            {
              title: "Rejected",
              count: rejectedPartners,
              color: "#dc3545",
            },
            {
              title: "Online Now",
              count: onlinePartners,
              color: "#198754",
            },
          ].map((item) => (
            <div
              className="col-6 col-md-4 col-xl"
              key={item.title}
            >
              <div
                className="card border-0 shadow-sm h-100"
                style={{ borderRadius: "14px" }}
              >
                <div className="card-body">
                  <div className="text-muted small mb-2">
                    {item.title}
                  </div>

                  <div
                    className="fw-bold fs-3"
                    style={{ color: item.color }}
                  >
                    {item.count}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* SEARCH AND FILTERS */}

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

                <div className="input-group">
                  <span className="input-group-text">
                    🔍
                  </span>

                  <input
                    type="text"
                    className="form-control"
                    placeholder="Name, phone, email, vehicle, license, UPI..."
                    value={searchTerm}
                    onChange={(e) =>
                      setSearchTerm(e.target.value)
                    }
                  />
                </div>
              </div>

              <div className="col-12 col-md-6 col-lg-3">
                <label className="form-label fw-semibold">
                  Approval Status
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
                  Availability
                </label>

                <select
                  className="form-select"
                  value={availabilityFilter}
                  onChange={(e) =>
                    setAvailabilityFilter(e.target.value)
                  }
                >
                  <option value="ALL">All Availability</option>
                  <option value="ONLINE">Online</option>
                  <option value="OFFLINE">Offline</option>
                </select>
              </div>

              <div className="col-12 col-lg-1 d-flex align-items-end">
                <button
                  className="btn btn-outline-secondary w-100"
                  onClick={() => {
                    setSearchTerm("");
                    setStatusFilter("ALL");
                    setAvailabilityFilter("ALL");
                  }}
                >
                  Clear
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* PARTNER TABLE */}

        <div
          className="card border-0 shadow-sm"
          style={{ borderRadius: "14px" }}
        >
          <div className="card-body p-0">
            <div className="d-flex justify-content-between align-items-center p-3 border-bottom">
              <div>
                <h5
                  className="fw-bold mb-1"
                  style={{ color: DARK_PURPLE }}
                >
                  Delivery Partners
                </h5>

                <small className="text-muted">
                  Showing {filteredPartners.length} of{" "}
                  {partners.length} partners
                </small>
              </div>
            </div>

            {loading ? (
              <div className="text-center py-5">
                <div
                  className="spinner-border"
                  style={{ color: PURPLE }}
                  role="status"
                />

                <p className="text-muted mt-3 mb-0">
                  Loading delivery partners...
                </p>
              </div>
            ) : filteredPartners.length === 0 ? (
              <div className="text-center py-5 px-3">
                <div className="fs-1 mb-2">🚚</div>

                <h5 className="fw-bold">
                  No delivery partners found
                </h5>

                <p className="text-muted mb-0">
                  Try changing your search or filters.
                </p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead style={{ background: "#f4effb" }}>
                    <tr>
                      <th className="px-3 py-3">Partner</th>
                      <th className="py-3">Phone</th>
                      <th className="py-3">Vehicle</th>
                      <th className="py-3">ID Proof</th>
                      <th className="py-3">Status</th>
                      <th className="py-3">Availability</th>
                      <th className="py-3">Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredPartners.map((partner) => {
                      const status = getStatus(partner);

                      return (
                        <tr key={partner.id}>
                          <td className="px-3">
                            <div className="fw-semibold">
                              {partner.fullName ||
                                partner.name ||
                                `${partner.firstName || ""} ${partner.lastName || ""}`.trim() ||
                                "N/A"}
                            </div>

                            <small className="text-muted">
                              {partner.email || "No email"}
                            </small>
                          </td>

                          <td>
                            {partner.phone ||
                              partner.mobile ||
                              "N/A"}
                          </td>

                          <td>
                            <div className="fw-semibold">
                              {partner.vehicleType || "N/A"}
                            </div>

                            <small className="text-muted">
                              {partner.vehicleNumber || "No number"}
                            </small>
                          </td>

                          <td>
                            {partner.idProofUploaded ? (
                              <button
                                className="btn btn-sm btn-outline-primary"
                                onClick={() =>
                                  viewIdProof(partner.id)
                                }
                              >
                                View
                              </button>
                            ) : (
                              <span className="text-muted">
                                Not uploaded
                              </span>
                            )}
                          </td>

                          <td>
                            {getStatusBadge(status)}
                          </td>

                          <td>
                            {getAvailabilityBadge(partner)}
                          </td>

                          <td>
                            <div className="d-flex flex-wrap gap-2">
                              <button
                                className="btn btn-sm btn-outline-dark"
                                onClick={() =>
                                  loadPartnerDetails(partner.id)
                                }
                              >
                                View Details
                              </button>

                              {status === "PENDING" && (
                                <>
                                  <button
                                    className="btn btn-sm btn-success"
                                    onClick={() =>
                                      approvePartner(partner.id)
                                    }
                                    disabled={
                                      actionLoading ===
                                      `approve-${partner.id}`
                                    }
                                  >
                                    {actionLoading ===
                                    `approve-${partner.id}`
                                      ? "Approving..."
                                      : "Approve"}
                                  </button>

                                  <button
                                    className="btn btn-sm btn-danger"
                                    onClick={() =>
                                      openRejectModal(partner)
                                    }
                                    disabled={
                                      actionLoading ===
                                      `reject-${partner.id}`
                                    }
                                  >
                                    Reject
                                  </button>
                                </>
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
          </div>
        </div>
      </main>

      {/* =====================================================
          PARTNER DETAILS MODAL
      ===================================================== */}

      {showDetails && selectedPartner && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ background: "rgba(0,0,0,0.55)" }}
        >
          <div className="modal-dialog modal-xl modal-dialog-scrollable">
            <div className="modal-content border-0 shadow-lg">

              <div
                className="modal-header text-white"
                style={{ background: DARK_PURPLE }}
              >
                <div>
                  <h5 className="modal-title fw-bold">
                    Delivery Partner Details
                  </h5>

                  <small className="opacity-75">
                    Partner ID: #{selectedPartner.id}
                  </small>
                </div>

                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={closeDetails}
                />
              </div>

              <div className="modal-body">
                <div className="row g-4">

                  {/* PERSONAL INFORMATION */}

                  <div className="col-12 col-lg-6">
                    <div className="card h-100 border-0 bg-light">
                      <div className="card-body">
                        <h6
                          className="fw-bold mb-3"
                          style={{ color: DARK_PURPLE }}
                        >
                          Personal Information
                        </h6>

                        <div className="row g-3">
                          <div className="col-12">
                            <label className="small text-muted">
                              Name
                            </label>

                            <div className="fw-semibold">
                              {selectedPartner.fullName ||
                                selectedPartner.name ||
                                "N/A"}
                            </div>
                          </div>

                          <div className="col-md-6">
                            <label className="small text-muted">
                              Phone
                            </label>

                            <div className="fw-semibold">
                              {selectedPartner.phone ||
                                selectedPartner.mobile ||
                                "N/A"}
                            </div>
                          </div>

                          <div className="col-md-6">
                            <label className="small text-muted">
                              Email
                            </label>

                            <div className="fw-semibold">
                              {selectedPartner.email || "N/A"}
                            </div>
                          </div>

                          <div className="col-12">
                            <label className="small text-muted">
                              Address
                            </label>

                            <div className="fw-semibold">
                              {selectedPartner.address || "N/A"}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* IDENTITY INFORMATION */}

                  <div className="col-12 col-lg-6">
                    <div className="card h-100 border-0 bg-light">
                      <div className="card-body">
                        <h6
                          className="fw-bold mb-3"
                          style={{ color: DARK_PURPLE }}
                        >
                          Identity Information
                        </h6>

                        <div className="row g-3">
                          <div className="col-md-6">
                            <label className="small text-muted">
                              ID Proof Type
                            </label>

                            <div className="fw-semibold">
                              {selectedPartner.idProofType || "N/A"}
                            </div>
                          </div>

                          <div className="col-md-6">
                            <label className="small text-muted">
                              ID Proof Number
                            </label>

                            <div className="fw-semibold">
                              {selectedPartner.idProofNumber || "N/A"}
                            </div>
                          </div>

                          <div className="col-12">
                            {selectedPartner.idProofUploaded ? (
                              <button
                                className="btn btn-outline-primary"
                                onClick={() =>
                                  viewIdProof(selectedPartner.id)
                                }
                              >
                                📄 View ID Proof
                              </button>
                            ) : (
                              <span className="text-muted">
                                ID proof not uploaded
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* VEHICLE AND LICENSE */}

                  <div className="col-12 col-lg-6">
                    <div className="card h-100 border-0 bg-light">
                      <div className="card-body">
                        <h6
                          className="fw-bold mb-3"
                          style={{ color: DARK_PURPLE }}
                        >
                          Vehicle & License
                        </h6>

                        <div className="row g-3">
                          <div className="col-md-6">
                            <label className="small text-muted">
                              Vehicle Type
                            </label>

                            <div className="fw-semibold">
                              {selectedPartner.vehicleType || "N/A"}
                            </div>
                          </div>

                          <div className="col-md-6">
                            <label className="small text-muted">
                              Vehicle Number
                            </label>

                            <div className="fw-semibold">
                              {selectedPartner.vehicleNumber || "N/A"}
                            </div>
                          </div>

                          <div className="col-md-6">
                            <label className="small text-muted">
                              License Number
                            </label>

                            <div className="fw-semibold">
                              {selectedPartner.licenseNumber || "N/A"}
                            </div>
                          </div>

                          <div className="col-12">
                            {selectedPartner.licenseProofUploaded ? (
                              <button
                                className="btn btn-outline-primary"
                                onClick={() =>
                                  viewLicenseProof(selectedPartner.id)
                                }
                              >
                                📄 View License Proof
                              </button>
                            ) : (
                              <span className="text-muted">
                                License proof not uploaded
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* BANK AND PAYMENT */}

                  <div className="col-12 col-lg-6">
                    <div className="card h-100 border-0 bg-light">
                      <div className="card-body">
                        <h6
                          className="fw-bold mb-3"
                          style={{ color: DARK_PURPLE }}
                        >
                          Bank & Payment Information
                        </h6>

                        <div className="row g-3">
                          <div className="col-md-6">
                            <label className="small text-muted">
                              Account Holder
                            </label>

                            <div className="fw-semibold">
                              {selectedPartner.bankAccountHolderName ||
                                "N/A"}
                            </div>
                          </div>

                          <div className="col-md-6">
                            <label className="small text-muted">
                              Bank Name
                            </label>

                            <div className="fw-semibold">
                              {selectedPartner.bankName || "N/A"}
                            </div>
                          </div>

                          <div className="col-md-6">
                            <label className="small text-muted">
                              Account Number
                            </label>

                            <div className="fw-semibold">
                              {selectedPartner.bankAccountNumber ||
                                "Not provided"}
                            </div>
                          </div>

                          <div className="col-md-6">
                            <label className="small text-muted">
                              IFSC
                            </label>

                            <div className="fw-semibold">
                              {selectedPartner.ifscCode || "N/A"}
                            </div>
                          </div>

                          <div className="col-12">
                            <label className="small text-muted">
                              UPI ID
                            </label>

                            <div className="fw-semibold">
                              {selectedPartner.upiId || "N/A"}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* APPROVAL INFORMATION */}

                  <div className="col-12">
                    <div className="card border-0 bg-light">
                      <div className="card-body">
                        <h6
                          className="fw-bold mb-3"
                          style={{ color: DARK_PURPLE }}
                        >
                          Approval Information
                        </h6>

                        <div className="row g-3">
                          <div className="col-md-4">
                            <label className="small text-muted">
                              Status
                            </label>

                            <div className="mt-1">
                              {getStatusBadge(
                                getStatus(selectedPartner)
                              )}
                            </div>
                          </div>

                          <div className="col-md-4">
                            <label className="small text-muted">
                              Availability
                            </label>

                            <div className="mt-1">
                              {getAvailabilityBadge(selectedPartner)}
                            </div>
                          </div>

                          {selectedPartner.rejectionReason && (
                            <div className="col-12">
                              <label className="small text-muted">
                                Rejection Reason
                              </label>

                              <div className="alert alert-danger mb-0 mt-1">
                                {selectedPartner.rejectionReason}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                </div>
              </div>

              <div className="modal-footer">
                {getStatus(selectedPartner) === "PENDING" && (
                  <>
                    <button
                      className="btn btn-success"
                      onClick={() =>
                        approvePartner(selectedPartner.id)
                      }
                      disabled={
                        actionLoading ===
                        `approve-${selectedPartner.id}`
                      }
                    >
                      {actionLoading ===
                      `approve-${selectedPartner.id}`
                        ? "Approving..."
                        : "Approve Partner"}
                    </button>

                    <button
                      className="btn btn-danger"
                      onClick={() =>
                        openRejectModal(selectedPartner)
                      }
                    >
                      Reject Partner
                    </button>
                  </>
                )}

                <button
                  className="btn btn-secondary"
                  onClick={closeDetails}
                >
                  Close
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* =====================================================
          REJECTION REASON MODAL
      ===================================================== */}

      {rejectPartner && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ background: "rgba(0,0,0,0.55)" }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg">

              <div
                className="modal-header text-white"
                style={{ background: "#dc3545" }}
              >
                <h5 className="modal-title fw-bold">
                  Reject Delivery Partner
                </h5>

                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={closeRejectModal}
                />
              </div>

              <div className="modal-body">
                <p className="mb-3">
                  You are rejecting{" "}
                  <strong>
                    {rejectPartner.fullName ||
                      rejectPartner.name ||
                      "this delivery partner"}
                  </strong>
                  .
                </p>

                <label className="form-label fw-semibold">
                  Rejection Reason
                </label>

                <textarea
                  className="form-control"
                  rows="4"
                  maxLength={1000}
                  placeholder="Enter the reason for rejection..."
                  value={rejectReason}
                  onChange={(e) =>
                    setRejectReason(e.target.value)
                  }
                />

                <small className="text-muted">
                  {rejectReason.length}/1000 characters
                </small>
              </div>

              <div className="modal-footer">
                <button
                  className="btn btn-secondary"
                  onClick={closeRejectModal}
                  disabled={
                    actionLoading ===
                    `reject-${rejectPartner.id}`
                  }
                >
                  Cancel
                </button>

                <button
                  className="btn btn-danger"
                  onClick={rejectPartnerAction}
                  disabled={
                    actionLoading ===
                      `reject-${rejectPartner.id}` ||
                    !rejectReason.trim()
                  }
                >
                  {actionLoading ===
                  `reject-${rejectPartner.id}`
                    ? "Rejecting..."
                    : "Confirm Rejection"}
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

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
              Admin Delivery Partner Management
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default ManageDeliveryPartners;
