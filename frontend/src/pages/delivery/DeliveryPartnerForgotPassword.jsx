
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const API_URL = import.meta.env.DEV
  ? "http://localhost:8080/api/delivery-partners"
  : "https://foodxpress-fmpb.onrender.com/api/delivery-partners";

function DeliveryPartnerForgotPassword() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleEmailChange = (value) => {
    setEmail(value);
    setOtp("");
    setOtpSent(false);
    setOtpVerified(false);
    setMessage("");
    setError("");
  };

  const handleSendOtp = async (event) => {
    event.preventDefault();

    setError("");
    setMessage("");

    if (!email.trim()) {
      setError("Please enter your registered email address.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/forgot-password/send-otp`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
          }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to send OTP.");
      }

      setOtpSent(true);
      setOtpVerified(false);
      setMessage(data.message || "OTP sent successfully. Please check your email.");
    } catch (err) {
      setError(err.message || "Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (event) => {
    event.preventDefault();

    setError("");
    setMessage("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Please enter a valid six-digit OTP.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/forgot-password/verify-otp`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            otp: otp.trim(),
          }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "OTP verification failed.");
      }

      setOtpVerified(true);
      setMessage(
        data.message || "OTP verified successfully. You can reset your password."
      );
    } catch (err) {
      setError(err.message || "Unable to verify OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (event) => {
    event.preventDefault();

    setError("");
    setMessage("");

    if (newPassword.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("New password and confirm password do not match.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/forgot-password/reset`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            newPassword: newPassword,
          }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Password reset failed.");
      }

      setMessage(
        data.message || "Password reset successfully. Please log in."
      );

      setTimeout(() => {
        navigate("/delivery/login");
      }, 1800);
    } catch (err) {
      setError(err.message || "Unable to reset password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container-fluid min-vh-100 d-flex align-items-center justify-content-center bg-light py-5">
      <style>{`
        .delivery-forgot-card {
          max-width: 470px;
          border-radius: 18px;
        }

        .delivery-forgot-input {
          min-height: 46px;
        }

        .delivery-forgot-button {
          background: #641bc2;
          color: white;
          border: none;
          min-height: 46px;
        }

        .delivery-forgot-button:hover {
          background: #351078;
          color: white;
        }

        .delivery-forgot-button:disabled {
          opacity: 0.65;
        }

        @media (max-width: 575px) {
          .delivery-forgot-card {
            padding: 22px !important;
          }

          .delivery-forgot-input {
            font-size: 16px;
          }
        }
      `}</style>

      <div className="card delivery-forgot-card shadow-lg border-0 p-4 p-md-5 w-100">
        <h2 className="text-center fw-bold mb-2">
          ♨ Food <span style={{ color: "#641bc2" }}>Xpress</span>
        </h2>

        <p className="text-center text-secondary mb-4">
          Delivery Partner Password Reset
        </p>

        <div className="mb-4">
          <div className="d-flex justify-content-between text-center">
            {["Email", "Verify OTP", "New Password"].map((step, index) => {
              const completed =
                index === 0
                  ? otpSent
                  : index === 1
                    ? otpVerified
                    : false;

              return (
                <div key={step} className="flex-fill">
                  <div
                    className="rounded-circle mx-auto mb-2 d-flex align-items-center justify-content-center"
                    style={{
                      width: "32px",
                      height: "32px",
                      background: completed ? "#198754" : "#641bc2",
                      color: "white",
                      fontWeight: "bold",
                    }}
                  >
                    {completed ? "✓" : index + 1}
                  </div>
                  <small className="text-secondary">{step}</small>
                </div>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        )}

        {message && (
          <div className="alert alert-success" role="alert">
            {message}
          </div>
        )}

        <form onSubmit={handleSendOtp}>
          <div className="mb-3">
            <label htmlFor="deliveryForgotEmail" className="form-label fw-semibold">
              Registered Email Address
            </label>

            <input
              id="deliveryForgotEmail"
              type="email"
              className="form-control delivery-forgot-input"
              placeholder="Enter your registered email"
              value={email}
              onChange={(event) => handleEmailChange(event.target.value)}
              autoComplete="email"
              required
              disabled={loading || otpVerified}
            />
          </div>

          {!otpVerified && (
            <button
              type="submit"
              className="btn delivery-forgot-button w-100 fw-semibold"
              disabled={loading || (otpSent && !otpVerified)}
            >
              {loading
                ? "Please wait..."
                : otpSent
                  ? "OTP Sent"
                  : "Send OTP"}
            </button>
          )}
        </form>

        {otpSent && !otpVerified && (
          <form onSubmit={handleVerifyOtp} className="mt-4">
            <div className="mb-3">
              <label htmlFor="deliveryForgotOtp" className="form-label fw-semibold">
                Enter Six-Digit OTP
              </label>

              <input
                id="deliveryForgotOtp"
                type="text"
                className="form-control delivery-forgot-input text-center"
                placeholder="Enter OTP"
                value={otp}
                onChange={(event) =>
                  setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
                }
                inputMode="numeric"
                maxLength={6}
                required
                disabled={loading}
              />
            </div>

            <button
              type="submit"
              className="btn delivery-forgot-button w-100 fw-semibold"
              disabled={loading || otp.length !== 6}
            >
              {loading ? "Verifying..." : "Verify OTP"}
            </button>
          </form>
        )}

        {otpVerified && (
          <form onSubmit={handleResetPassword} className="mt-3">
            <div className="mb-3">
              <label htmlFor="deliveryNewPassword" className="form-label fw-semibold">
                New Password
              </label>

              <div className="position-relative">
                <input
                  id="deliveryNewPassword"
                  type={showPassword ? "text" : "password"}
                  className="form-control delivery-forgot-input"
                  style={{ paddingRight: "65px" }}
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  disabled={loading}
                />

                <button
                  type="button"
                  className="btn btn-sm position-absolute top-50 end-0 translate-middle-y"
                  onClick={() => setShowPassword((previous) => !previous)}
                  disabled={loading}
                  style={{ color: "#641bc2" }}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <div className="mb-3">
              <label htmlFor="deliveryConfirmPassword" className="form-label fw-semibold">
                Confirm New Password
              </label>

              <div className="position-relative">
                <input
                  id="deliveryConfirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  className="form-control delivery-forgot-input"
                  style={{ paddingRight: "65px" }}
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  disabled={loading}
                />

                <button
                  type="button"
                  className="btn btn-sm position-absolute top-50 end-0 translate-middle-y"
                  onClick={() =>
                    setShowConfirmPassword((previous) => !previous)
                  }
                  disabled={loading}
                  style={{ color: "#641bc2" }}
                >
                  {showConfirmPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn delivery-forgot-button w-100 fw-semibold mt-2"
              disabled={loading}
            >
              {loading ? "Resetting Password..." : "Reset Password"}
            </button>
          </form>
        )}

        <div className="text-center mt-4">
          <Link
            to="/delivery/login"
            className="text-decoration-none fw-semibold"
            style={{ color: "#641bc2" }}
          >
            Back to Delivery Partner Login
          </Link>
        </div>

        <div className="text-center mt-2">
          <Link
            to="/"
            className="text-decoration-none"
            style={{ color: "#641bc2" }}
          >
            Back to Food Xpress Home
          </Link>
        </div>
      </div>
    </div>
  );
}

export default DeliveryPartnerForgotPassword;
