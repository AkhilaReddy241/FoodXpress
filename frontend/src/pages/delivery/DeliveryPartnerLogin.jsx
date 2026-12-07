
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const API_URL = import.meta.env.DEV
  ? "http://localhost:8080/api/delivery-partners"
  : "https://foodxpress-fmpb.onrender.com/api/delivery-partners";

function DeliveryPartnerLogin() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
    setSuccess("");
  };

  const clearPartnerSession = () => {
    localStorage.removeItem("deliveryPartnerToken");
    localStorage.removeItem("deliveryPartnerId");
    localStorage.removeItem("deliveryPartnerName");
    localStorage.removeItem("deliveryPartnerEmail");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");
    setLoading(true);

    // Never reuse an old session while checking login.
    clearPartnerSession();

    try {
      const response = await fetch(`${API_URL}/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: formData.email.trim().toLowerCase(),
          password: formData.password,
        }),
      });

      const data = await response.json().catch(() => ({}));

      const applicationStatus = String(
        data.approvalStatus ||
          data.status ||
          data.applicationStatus ||
          ""
      )
        .trim()
        .toUpperCase();

      const serverMessage = String(data.message || "");

      // PENDING APPLICATION
      if (
        applicationStatus === "PENDING_APPROVAL" ||
        applicationStatus === "PENDING"
      ) {
        clearPartnerSession();

        setError(
          serverMessage ||
            "Your Food Xpress delivery partner application is currently under review. You will be notified by email once the admin approves or rejects your application."
        );

        return;
      }

      // REJECTED APPLICATION
      if (applicationStatus === "REJECTED") {
        clearPartnerSession();

        setError(
          serverMessage ||
            "Your delivery partner application has been rejected. Please check your registered email for the reason."
        );

        return;
      }

      // INVALID EMAIL OR PASSWORD / OTHER SERVER ERROR
      if (!response.ok) {
        clearPartnerSession();

        throw new Error(
          serverMessage || "Invalid email or password."
        );
      }

      // APPROVED APPLICATION
      if (
        applicationStatus !== "APPROVED" ||
        !data.token
      ) {
        clearPartnerSession();

        throw new Error(
          serverMessage ||
            "Your account is not approved or active yet. Please contact Food Xpress support."
        );
      }

      // SAVE SESSION ONLY FOR APPROVED PARTNERS
      localStorage.setItem(
        "deliveryPartnerToken",
        data.token
      );

      localStorage.setItem(
        "deliveryPartnerId",
        String(data.id)
      );

      localStorage.setItem(
        "deliveryPartnerName",
        data.fullName || ""
      );

      localStorage.setItem(
        "deliveryPartnerEmail",
        data.email || formData.email.trim().toLowerCase()
      );

      setSuccess(
        serverMessage ||
          "Your application has been approved! You can now log in to your delivery partner account."
      );

      navigate("/delivery/dashboard");

    } catch (err) {
      clearPartnerSession();

      setError(
        err.message ||
          "Unable to connect to the backend. Make sure Spring Boot is running."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container-fluid bg-light min-vh-100 d-flex align-items-center justify-content-center py-5 delivery-partner-login-responsive">
      <style>{`
        @media (max-width: 575.98px) {
          .delivery-partner-login-responsive {
            align-items: flex-start !important;
            padding-top: 24px !important;
            padding-bottom: 24px !important;
            padding-left: 12px;
            padding-right: 12px;
          }

          .delivery-partner-login-responsive > .card {
            margin-left: auto;
            margin-right: auto;
            padding: 22px !important;
          }

          .delivery-partner-login-responsive input {
            font-size: 16px;
          }
        }

        @media (max-width: 360px) {
          .delivery-partner-login-responsive {
            padding-left: 10px;
            padding-right: 10px;
          }

          .delivery-partner-login-responsive > .card {
            padding: 16px !important;
            border-radius: 14px !important;
          }

          .delivery-partner-login-responsive h2 {
            font-size: 25px;
          }

          .delivery-partner-login-responsive button {
            font-size: 14px;
          }
        }
      `}</style>

      <div
        className="card shadow-lg border-0 rounded-4 p-4 p-md-5 w-100"
        style={{ maxWidth: "450px" }}
      >
        <h2 className="text-center fw-bold mb-2">
          ♨ Food <span style={{ color: "#641bc2" }}>Xpress</span>
        </h2>

        <p className="text-center text-secondary mb-4">
          Delivery Partner Login
        </p>

        {error && (
          <div
            className="alert alert-danger"
            role="alert"
            style={{
              fontSize: "14px",
              lineHeight: "1.6",
              borderRadius: "10px",
            }}
          >
            <strong>Login Unsuccessful</strong>
            <div className="mt-1">{error}</div>
          </div>
        )}

        {success && (
          <div
            className="alert alert-success"
            role="alert"
            style={{
              fontSize: "14px",
              lineHeight: "1.6",
              borderRadius: "10px",
            }}
          >
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label htmlFor="email" className="form-label">
              Email Address
            </label>

            <input
              id="email"
              type="email"
              name="email"
              className="form-control"
              placeholder="Enter your registered email"
              value={formData.email}
              onChange={handleChange}
              autoComplete="email"
              required
              disabled={loading}
            />
          </div>

          <div className="mb-2">
            <label htmlFor="password" className="form-label">
              Password
            </label>

            <div className="position-relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                name="password"
                className="form-control"
                style={{ paddingRight: "42px" }}
                placeholder="Enter your password"
                value={formData.password}
                onChange={handleChange}
                autoComplete="current-password"
                required
                disabled={loading}
              />

              <button
                type="button"
                onClick={() =>
                  setShowPassword((previous) => !previous)
                }
                disabled={loading}
                aria-label={
                  showPassword ? "Hide password" : "Show password"
                }
                title={
                  showPassword ? "Hide password" : "Show password"
                }
                style={{
                  position: "absolute",
                  right: "10px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  border: "none",
                  background: "transparent",
                  color: "#641bc2",
                  cursor: loading ? "not-allowed" : "pointer",
                  padding: "4px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  {showPassword ? (
                    <>
                      <path d="M3 3l18 18" />
                      <path d="M10.6 10.6a2 2 0 002.8 2.8" />
                      <path d="M9.9 5.2A10.8 10.8 0 0112 5c5 0 9 7 9 7a14 14 0 01-3 3.7" />
                      <path d="M6.2 6.2C3.6 8 2 12 2 12s4 7 10 7a9.8 9.8 0 004-.8" />
                    </>
                  ) : (
                    <>
                      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z" />
                      <circle cx="12" cy="12" r="3" />
                    </>
                  )}
                </svg>
              </button>
            </div>
          </div>

          <div className="text-end mb-3">
            <Link
              to="/delivery/forgot-password"
              className="text-decoration-none fw-semibold"
              style={{
                color: "#641bc2",
                fontSize: "14px",
              }}
            >
              Forgot Password?
            </Link>
          </div>

          <button
            type="submit"
            className="btn w-100 mt-2 fw-semibold"
            style={{
              backgroundColor: "#641bc2",
              color: "#FFFFFF",
              border: "none",
              padding: "10px",
            }}
            disabled={loading}
          >
            {loading ? "Logging in..." : "Login"}
          </button>
        </form>

        <p className="text-center mt-4 mb-0">
          Don't have an account?{" "}
          <Link
            to="/delivery/register"
            className="text-decoration-none fw-semibold"
            style={{ color: "#641bc2" }}
          >
            Register
          </Link>
        </p>

        <p className="text-center mt-2 mb-0">
          <Link
            to="/"
            className="text-decoration-none"
            style={{ color: "#641bc2" }}
          >
            Back to Food Xpress
          </Link>
        </p>
      </div>
    </div>
  );
}

export default DeliveryPartnerLogin;
