
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const API_BASE_URL = import.meta.env.DEV
  ? "http://localhost:8080"
  : "https://foodxpress-fmpb.onrender.com";

const PURPLE = "#641bc2";
const DARK = "#351078";

function RestaurantApplicationStatus() {
  const navigate = useNavigate();

  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadApplicationStatus = useCallback(async () => {
    const token = localStorage.getItem("restaurantOwnerToken");

    if (!token) {
      setError("Please log in to check your application status.");
      setApplication(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${API_BASE_URL}/api/restaurant-owners/application-status`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        }
      );

      if (response.status === 401 || response.status === 403) {
        localStorage.removeItem("restaurantOwnerToken");
        throw new Error(
          "Your session has expired. Please log in again."
        );
      }

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to load your application status."
        );
      }

      setApplication(data);
    } catch (err) {
      setApplication(null);
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadApplicationStatus();
  }, [loadApplicationStatus]);

  const status = application?.approvalStatus?.toUpperCase();

  const statusDetails = {
    PENDING: {
      title: "Application Pending",
      message:
        "Your restaurant registration is waiting for Admin approval. Please check again later.",
      color: "#d97706",
      background: "#fff7ed",
      icon: "⏳",
    },
    APPROVED: {
      title: "Application Approved!",
      message:
        "Congratulations! Your restaurant has been approved. You can now access your restaurant dashboard.",
      color: "#15803d",
      background: "#f0fdf4",
      icon: "✓",
    },
    REJECTED: {
      title: "Application Rejected",
      message:
        "Unfortunately, your restaurant application has been rejected. Please review the reason below.",
      color: "#dc2626",
      background: "#fef2f2",
      icon: "✕",
    },
  };

  const details = statusDetails[status];

  return (
    <div
      className="min-vh-100 d-flex align-items-center justify-content-center p-3"
      style={{
        background: "linear-gradient(135deg, #f5f0ff, #eee5ff)",
      }}
    >
      <div
        className="card border-0 shadow-lg w-100"
        style={{
          maxWidth: "600px",
          borderRadius: "20px",
        }}
      >
        <div className="card-body p-4 p-md-5 text-center">
          <h3 className="fw-bold mb-2" style={{ color: DARK }}>
            ♨ Food Xpress
          </h3>

          <h4 className="fw-bold mt-4 mb-2">
            Restaurant Application Status
          </h4>

          <p className="text-muted mb-4">
            Track the approval status of your restaurant registration.
          </p>

          {loading && (
            <div className="py-4">
              <div
                className="spinner-border"
                style={{ color: PURPLE }}
                role="status"
              />
              <p className="text-muted mt-3 mb-0">
                Checking your application...
              </p>
            </div>
          )}

          {!loading && error && (
            <div className="alert alert-danger">
              <p className="mb-3">{error}</p>

              <button
                type="button"
                className="btn text-white me-2"
                style={{ background: PURPLE }}
                onClick={() => {
                  if (!localStorage.getItem("restaurantOwnerToken")) {
                    navigate("/restaurant/login");
                  } else {
                    loadApplicationStatus();
                  }
                }}
              >
                Try Again
              </button>

              <Link
                to="/restaurant/login"
                className="btn btn-outline-secondary"
              >
                Go to Login
              </Link>
            </div>
          )}

          {!loading && !error && details && (
            <>
              <div
                className="rounded-4 p-4 my-4"
                style={{
                  background: details.background,
                  border: `1px solid ${details.color}30`,
                }}
              >
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center mx-auto mb-3"
                  style={{
                    width: "65px",
                    height: "65px",
                    background: details.color,
                    color: "#fff",
                    fontSize: "30px",
                  }}
                >
                  {details.icon}
                </div>

                <h4 className="fw-bold" style={{ color: details.color }}>
                  {details.title}
                </h4>

                <p className="mb-2">{details.message}</p>

                {application?.restaurantName && (
                  <p className="fw-semibold mb-0">
                    Restaurant: {application.restaurantName}
                  </p>
                )}
              </div>

              {status === "REJECTED" && (
                <div className="text-start alert alert-danger">
                  <h6 className="fw-bold">
                    Admin's Rejection Reason
                  </h6>
                  <p className="mb-0">
                    {application?.rejectionReason ||
                      "No rejection reason was provided. Please contact Food Xpress support."}
                  </p>
                </div>
              )}

              {status === "APPROVED" && (
                <Link
                  to="/restaurant/dashboard"
                  className="btn text-white px-4 py-2"
                  style={{ background: PURPLE }}
                >
                  Go to Dashboard
                </Link>
              )}

              <button
                type="button"
                className="btn btn-outline-secondary ms-2 px-4 py-2"
                onClick={loadApplicationStatus}
                disabled={loading}
              >
                Refresh Status
              </button>
            </>
          )}

          {!loading && !error && !details && (
            <div className="alert alert-warning">
              Application status is unavailable. Please contact support.
            </div>
          )}

          <div className="mt-4">
            <Link
              to="/restaurant/login"
              className="text-decoration-none"
              style={{ color: PURPLE }}
            >
              Back to Restaurant Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default RestaurantApplicationStatus;
