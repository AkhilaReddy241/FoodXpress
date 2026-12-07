
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const API_BASE_URL = import.meta.env.DEV
  ? "http://localhost:8080"
  : "https://foodxpress-fmpb.onrender.com";

function AdminLogin() {
  const navigate = useNavigate();

  // Restore OTP state when the component remounts.
  const [email, setEmail] = useState(
    () => sessionStorage.getItem("adminLoginEmail") || ""
  );

  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");

  const [otpSent, setOtpSent] = useState(
    () =>
      sessionStorage.getItem("adminOtpSent") === "true" ||
      sessionStorage.getItem("adminOtpVerified") === "true"
  );

  const [otpVerified, setOtpVerified] = useState(
    () => sessionStorage.getItem("adminOtpVerified") === "true"
  );

  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [loading, setLoading] = useState(false);

  // EMAIL CHANGE
  const handleEmailChange = (e) => {
    const newEmail = e.target.value;

    setEmail(newEmail);
    setOtp("");
    setPassword("");
    setOtpSent(false);
    setOtpVerified(false);

    sessionStorage.removeItem("adminLoginEmail");
    sessionStorage.removeItem("adminOtpSent");
    sessionStorage.removeItem("adminOtpVerified");

    setError("");
    setSuccess("");
  };

  // SEND OTP
  const handleSendOtp = async () => {
    const normalizedEmail = email.trim().toLowerCase();

    setError("");
    setSuccess("");

    if (!normalizedEmail) {
      setError("Please enter your admin email address.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    setSendingOtp(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/login/send-otp`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: normalizedEmail,
          }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to send OTP.");
      }

      setEmail(normalizedEmail);
      setOtp("");
      setPassword("");
      setOtpSent(true);
      setOtpVerified(false);

      sessionStorage.setItem("adminLoginEmail", normalizedEmail);
      sessionStorage.setItem("adminOtpSent", "true");
      sessionStorage.removeItem("adminOtpVerified");

      setSuccess(
        data.message || "OTP sent successfully. Please check your email."
      );
    } catch (err) {
      setError(err.message || "Unable to send OTP. Please try again.");
    } finally {
      setSendingOtp(false);
    }
  };

  // VERIFY OTP
  const handleVerifyOtp = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    const enteredOtp = otp.trim();

    setError("");
    setSuccess("");

    if (!normalizedEmail) {
      setError("Please enter your admin email address.");
      return;
    }

    if (!/^\d{6}$/.test(enteredOtp)) {
      setError("Please enter a valid six-digit OTP.");
      return;
    }

    setVerifyingOtp(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/login/verify-otp`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: normalizedEmail,
            otp: enteredOtp,
          }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Invalid or expired OTP.");
      }

      // Save successful verification.
      sessionStorage.setItem("adminLoginEmail", normalizedEmail);
      sessionStorage.setItem("adminOtpSent", "true");
      sessionStorage.setItem("adminOtpVerified", "true");

      setEmail(normalizedEmail);
      setOtpSent(true);
      setOtpVerified(true);
      setPassword("");
      setOtp("");
      setError("");

      setSuccess(
        data.message ||
          "Email verified successfully. You can now enter your password."
      );
    } catch (err) {
      setError(err.message || "OTP verification failed.");
    } finally {
      setVerifyingOtp(false);
    }
  };

  // ADMIN LOGIN
  const handleLogin = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!otpVerified) {
      setError("Please verify your email OTP before logging in.");
      return;
    }

    if (!password.trim()) {
      setError("Please enter your password.");
      return;
    }

    setLoading(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();

      const response = await fetch(
        `${API_BASE_URL}/api/admin/login`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: normalizedEmail,
            password,
          }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Invalid email or password.");
      }

      const token = data.token || data.accessToken || data.jwt;

      if (!token) {
        throw new Error(
          "Admin token was not received from the server."
        );
      }

      localStorage.setItem("adminToken", token);
      localStorage.setItem("adminName", data.name || "Admin");
      localStorage.setItem("adminEmail", normalizedEmail);

      // Clear temporary OTP information after successful login.
      sessionStorage.removeItem("adminLoginEmail");
      sessionStorage.removeItem("adminOtpSent");
      sessionStorage.removeItem("adminOtpVerified");

      navigate("/admin/dashboard", { replace: true });
    } catch (err) {
      setError(err.message || "Unable to login. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="admin-login-responsive"
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#f4edff",
        padding: "20px",
      }}
    >
      <style>{`
        .admin-login-responsive {
          width: 100%;
          max-width: 100%;
          overflow-x: hidden;
        }

        .admin-login-responsive > div {
          min-width: 0;
        }

        .admin-login-responsive input {
          width: 100%;
          min-width: 0;
        }

        .admin-login-responsive p,
        .admin-login-responsive .alert {
          overflow-wrap: anywhere;
        }

        .admin-email-row {
          display: flex;
          align-items: stretch;
          gap: 9px;
        }

        .admin-email-row input {
          flex: 1;
          min-width: 0;
        }

        .admin-email-row button {
          flex-shrink: 0;
          min-width: 105px;
        }

        @media (max-width: 575.98px) {
          .admin-login-responsive {
            padding: 18px 12px !important;
          }

          .admin-login-responsive > div {
            padding: 24px 18px !important;
            border-radius: 14px !important;
          }

          .admin-login-responsive h2 {
            font-size: 1.65rem;
          }

          .admin-login-responsive h4 {
            font-size: 1.15rem;
          }

          .admin-email-row {
            gap: 6px;
          }

          .admin-email-row button {
            min-width: 95px;
            padding-left: 8px;
            padding-right: 8px;
            font-size: 13px;
          }
        }

        @media (max-width: 360px) {
          .admin-login-responsive {
            padding: 12px 8px !important;
          }

          .admin-login-responsive > div {
            padding: 19px 14px !important;
          }

          .admin-login-responsive h2 {
            font-size: 1.45rem;
          }

          .admin-email-row button {
            min-width: 85px;
            font-size: 12px;
          }
        }
      `}</style>

      <div
        style={{
          width: "100%",
          maxWidth: "430px",
          background: "#ffffff",
          padding: "35px",
          borderRadius: "16px",
          boxShadow: "0 8px 30px rgba(53, 16, 120, 0.12)",
        }}
      >
        {/* HEADER */}
        <div className="text-center mb-4">
          <h2 style={{ color: "#641bc2", fontWeight: "700" }}>
            ♨ Food Xpress
          </h2>

          <h4 className="mt-3">Admin Login</h4>

          <p className="text-muted">
            Sign in securely to manage Food Xpress
          </p>
        </div>

        <form onSubmit={handleLogin}>
          {/* EMAIL AND SEND OTP */}
          <div className="mb-3">
            <label className="form-label">Email Address</label>

            <div className="admin-email-row">
              <input
                type="email"
                className="form-control"
                placeholder="Enter admin email"
                value={email}
                onChange={handleEmailChange}
                disabled={sendingOtp || verifyingOtp || loading}
                required
              />

              {!otpVerified ? (
                <button
                  type="button"
                  className="btn text-white"
                  onClick={handleSendOtp}
                  disabled={sendingOtp || verifyingOtp || loading}
                  style={{
                    background: "#641bc2",
                    fontWeight: "600",
                  }}
                >
                  {sendingOtp
                    ? "Sending..."
                    : otpSent
                      ? "Resend OTP"
                      : "Send OTP"}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn"
                  disabled
                  style={{
                    background: "#d4edda",
                    color: "#155724",
                    fontWeight: "600",
                  }}
                >
                  Verified ✓
                </button>
              )}
            </div>
          </div>

          {/* OTP INPUT AND VERIFICATION */}
          {otpSent && !otpVerified && (
            <>
              <div className="mb-3">
                <label className="form-label">Six-Digit OTP</label>

                <input
                  type="text"
                  className="form-control"
                  placeholder="Enter OTP received by email"
                  value={otp}
                  onChange={(e) =>
                    setOtp(
                      e.target.value.replace(/\D/g, "").slice(0, 6)
                    )
                  }
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="one-time-code"
                  disabled={verifyingOtp || loading}
                  required
                />
              </div>

              <button
                type="button"
                className="btn w-100 text-white mb-3"
                onClick={handleVerifyOtp}
                disabled={verifyingOtp || otp.length !== 6 || loading}
                style={{
                  background: "#351078",
                  padding: "11px",
                  fontWeight: "600",
                }}
              >
                {verifyingOtp ? "Verifying OTP..." : "Verify OTP"}
              </button>
            </>
          )}

          {/* VERIFIED MESSAGE */}
          {otpVerified && (
            <div className="alert alert-success" role="status">
              <strong>Email verified successfully!</strong>
              <br />
              You can now enter your password.
            </div>
          )}

          {/* PASSWORD AFTER OTP VERIFICATION */}
          {otpVerified && (
            <>
              <div className="mb-2">
                <label className="form-label">Password</label>

                <div style={{ position: "relative" }}>
                  <input
                    type={showPassword ? "text" : "password"}
                    className="form-control"
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    disabled={loading}
                    style={{ paddingRight: "48px" }}
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowPassword((prev) => !prev)
                    }
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    title={
                      showPassword ? "Hide password" : "Show password"
                    }
                    style={{
                      position: "absolute",
                      right: "12px",
                      top: "50%",
                      transform: "translateY(-50%)",
                      border: "none",
                      background: "transparent",
                      color: "#641bc2",
                      padding: "3px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {showPassword ? (
                      <svg
                        width="23"
                        height="23"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M3 3l18 18" />
                        <path d="M10.6 10.6a2 2 0 002.8 2.8" />
                        <path d="M9.9 5.2A10.8 10.8 0 0112 5c5.5 0 9 7 9 7a16 16 0 01-3.1 3.9" />
                        <path d="M6.2 6.2C3.7 7.8 2 12 2 12s3.5 7 10 7c1 0 2-.2 2.9-.5" />
                      </svg>
                    ) : (
                      <svg
                        width="23"
                        height="23"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>
            </>
          )}

          {/* FORGOT PASSWORD - ALWAYS VISIBLE */}
          <div className="text-end mb-3">
            <Link
              to="/admin/forgot-password"
              style={{
                color: "#641bc2",
                fontSize: "14px",
                fontWeight: "600",
                textDecoration: "none",
              }}
            >
              Forgot Password?
            </Link>
          </div>

          {/* LOGIN BUTTON */}
          {otpVerified && (
            <button
              type="submit"
              className="btn w-100 text-white"
              disabled={loading || !password.trim()}
              style={{
                background: "#641bc2",
                padding: "11px",
                fontWeight: "600",
              }}
            >
              {loading ? "Logging in..." : "Login"}
            </button>
          )}

          {/* ERROR MESSAGE */}
          {error && (
            <div className="alert alert-danger mt-3" role="alert">
              {error}
            </div>
          )}

          {/* SUCCESS MESSAGE */}
          {success && (
            <div className="alert alert-success mt-3" role="status">
              {success}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

export default AdminLogin;
