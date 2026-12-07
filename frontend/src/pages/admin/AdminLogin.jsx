
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const API_BASE_URL = import.meta.env.DEV
  ? "http://localhost:8080"
  : "https://foodxpress-fmpb.onrender.com";

function AdminLogin() {
  const navigate = useNavigate();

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
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const clearOtpSession = () => {
    sessionStorage.removeItem("adminLoginEmail");
    sessionStorage.removeItem("adminOtpSent");
    sessionStorage.removeItem("adminOtpVerified");
  };

  const handleEmailChange = (e) => {
    const value = e.target.value;

    setEmail(value);
    setOtp("");
    setPassword("");
    setOtpSent(false);
    setOtpVerified(false);
    setError("");
    setSuccess("");

    clearOtpSession();
  };

  // SEND OR RESEND OTP
  const handleSendOtp = async () => {
    const normalizedEmail = email.trim().toLowerCase();

    setError("");
    setSuccess("");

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
        data.message || "Login OTP sent successfully to your registered email."
      );
    } catch (err) {
      setError(err.message || "Unable to send OTP. Please try again.");
    } finally {
      setSendingOtp(false);
    }
  };

  // VERIFY OTP
  const handleVerifyOtp = async (e) => {
    // Prevent any accidental form submission or page refresh.
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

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

      // Save verified state and update the page without navigation.
      sessionStorage.setItem("adminLoginEmail", normalizedEmail);
      sessionStorage.setItem("adminOtpSent", "true");
      sessionStorage.setItem("adminOtpVerified", "true");

      setEmail(normalizedEmail);
      setOtp("");
      setOtpVerified(true);
      setOtpSent(true);
      setPassword("");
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

      const response = await fetch(`${API_BASE_URL}/api/admin/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: normalizedEmail,
          password,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Invalid email or password.");
      }

      const token = data.token || data.accessToken || data.jwt;

      if (!token) {
        throw new Error("Admin token was not received from the server.");
      }

      localStorage.setItem("adminToken", token);
      localStorage.setItem("adminName", data.name || "Admin");
      localStorage.setItem("adminEmail", normalizedEmail);

      clearOtpSession();

      navigate("/admin/dashboard", { replace: true });
    } catch (err) {
      setError(err.message || "Unable to login. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-login-page">
      <style>{`
        * {
          box-sizing: border-box;
        }

        .admin-login-page {
          min-height: 100vh;
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px 16px;
          background: #f4edff;
          font-family: Arial, Helvetica, sans-serif;
        }

        .admin-login-card {
          width: 75%;
          max-width: 450px;
          background: #ffffff;
          padding: 48px 40px 40px;
          border-radius: 22px;
          box-shadow: 0 8px 30px rgba(53, 16, 120, 0.10);
        }

        .admin-login-heading {
          text-align: center;
          margin-bottom: 36px;
        }

        .admin-brand {
          color: #641bc2;
          font-size: 30px;
          font-weight: 700;
          line-height: 1.2;
          margin: 0 0 20px;
          white-space: nowrap;
        }

        .admin-brand-icon {
          color: #e76b60;
          margin-right: 10px;
        }

        .admin-title {
          color: #222222;
          font-size: 21px;
          font-weight: 500;
          margin: 0 0 12px;
        }

        .admin-subtitle {
          color: #707070;
          font-size: 15px;
          line-height: 1.4;
          margin: 0;
        }

        .admin-field {
          margin-bottom: 24px;
        }

        .admin-field label {
          display: block;
          color: #292929;
          font-size: 19px;
          margin-bottom: 12px;
        }

        .admin-input {
          display: block;
          width: 100%;
          min-width: 0;
          height: 53px;
          padding: 10px 15px;
          border: 1px solid #d5d9e0;
          border-radius: 8px;
          background: #ffffff;
          color: #252525;
          font-size: 19px;
          outline: none;
        }

        .admin-input:focus {
          border-color: #86b7fe;
          box-shadow: 0 0 0 4px rgba(13, 110, 253, 0.20);
        }

        .admin-email-row {
          display: flex;
          align-items: stretch;
          gap: 12px;
        }

        .admin-email-row .admin-input {
          flex: 1;
        }

        .admin-primary-button {
          min-height: 53px;
          border: none;
          border-radius: 9px;
          padding: 10px 18px;
          background: #641bc2;
          color: #ffffff;
          font-size: 19px;
          font-weight: 600;
          cursor: pointer;
        }

        .admin-primary-button:hover:not(:disabled) {
          background: #50149f;
        }

        .admin-primary-button:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }

        .admin-verify-button {
          width: 100%;
          min-height: 63px;
          margin-top: -5px;
          background: #8063a7;
          font-size: 21px;
        }

        .admin-verify-button:hover:not(:disabled) {
          background: #684b91;
        }

        .admin-forgot-row {
          text-align: right;
          margin: 28px 0 24px;
        }

        .admin-forgot-link {
          color: #641bc2;
          font-size: 18px;
          font-weight: 600;
          text-decoration: none;
        }

        .admin-forgot-link:hover {
          text-decoration: underline;
        }

        .admin-message {
          width: 100%;
          padding: 23px 21px;
          border-radius: 8px;
          font-size: 19px;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .admin-success-message {
          color: #174c3b;
          background: #d1e7dd;
          border: 1px solid #a3cfbb;
        }

        .admin-error-message {
          color: #842029;
          background: #f8d7da;
          border: 1px solid #f5c2c7;
          margin-top: 18px;
        }

        .admin-password-wrapper {
          position: relative;
        }

        .admin-password-wrapper .admin-input {
          padding-right: 50px;
        }

        .admin-password-toggle {
          position: absolute;
          right: 12px;
          top: 50%;
          transform: translateY(-50%);
          border: none;
          background: transparent;
          color: #641bc2;
          cursor: pointer;
          font-size: 14px;
          font-weight: 600;
        }

        .admin-login-button {
          width: 100%;
          margin-top: 5px;
        }

        @media (max-width: 575px) {
          .admin-login-page {
            padding: 12px;
          }

          .admin-login-card {
            padding: 32px 20px;
            border-radius: 17px;
          }

          .admin-brand {
            font-size: clamp(27px, 7vw, 37px);
          }

          .admin-title {
            font-size: 28px;
          }

          .admin-subtitle {
            font-size: 16px;
          }

          .admin-field label {
            font-size: 17px;
          }

          .admin-input {
            height: 51px;
            font-size: 16px;
          }

          .admin-email-row {
            gap: 7px;
          }

          .admin-email-row .admin-primary-button {
            padding: 8px 10px;
            font-size: 14px;
            white-space: nowrap;
          }

          .admin-verify-button {
            min-height: 56px;
            font-size: 18px;
          }

          .admin-forgot-link {
            font-size: 16px;
          }

          .admin-message {
            padding: 16px;
            font-size: 16px;
          }
        }

        @media (max-width: 360px) {
          .admin-login-card {
            padding: 27px 14px;
          }

          .admin-brand {
            font-size: 26px;
          }

          .admin-email-row {
            flex-direction: column;
          }

          .admin-email-row .admin-primary-button {
            width: 100%;
          }
        }
      `}</style>

      <div className="admin-login-card">
        <div className="admin-login-heading">
          <h1 className="admin-brand">
            <span className="admin-brand-icon">♨️</span>
            Food Xpress
          </h1>

          <h2 className="admin-title">Admin Login</h2>

          <p className="admin-subtitle">
            Sign in securely to manage Food Xpress
          </p>
        </div>

        <form
          onSubmit={handleLogin}
          noValidate
        >
          {/* EMAIL ADDRESS */}
          <div className="admin-field">
            <label htmlFor="admin-email">Email Address</label>

            <div className="admin-email-row">
              <input
                id="admin-email"
                type="email"
                className="admin-input"
                placeholder="Enter admin email"
                value={email}
                onChange={handleEmailChange}
                disabled={sendingOtp || verifyingOtp || loading}
                autoComplete="email"
              />

              {!otpVerified && (
                <button
                  type="button"
                  className="admin-primary-button"
                  onClick={handleSendOtp}
                  disabled={sendingOtp || verifyingOtp || loading}
                >
                  {sendingOtp
                    ? "Sending..."
                    : otpSent
                      ? "Resend OTP"
                      : "Send OTP"}
                </button>
              )}

              {otpVerified && (
                <button
                  type="button"
                  className="admin-primary-button"
                  disabled
                  style={{
                    background: "#d1e7dd",
                    color: "#174c3b",
                  }}
                >
                  Verified ✓
                </button>
              )}
            </div>
          </div>

          {/* OTP INPUT */}
          {otpSent && !otpVerified && (
            <>
              <div className="admin-field">
                <label htmlFor="admin-otp">Six-Digit OTP</label>

                <input
                  id="admin-otp"
                  type="text"
                  className="admin-input"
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
                />
              </div>

              <button
                type="button"
                className="admin-primary-button admin-verify-button"
                onClick={handleVerifyOtp}
                disabled={verifyingOtp || otp.length !== 6 || loading}
              >
                {verifyingOtp ? "Verifying OTP..." : "Verify OTP"}
              </button>
            </>
          )}

          {/* PASSWORD - ONLY AFTER OTP VERIFICATION */}
          {otpVerified && (
            <div className="admin-field">
              <label htmlFor="admin-password">Password</label>

              <div className="admin-password-wrapper">
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  className="admin-input"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  disabled={loading}
                />

                <button
                  type="button"
                  className="admin-password-toggle"
                  onClick={() => setShowPassword((value) => !value)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>
          )}

          {/* FORGOT PASSWORD */}
          <div className="admin-forgot-row">
            <Link
              to="/admin/forgot-password"
              className="admin-forgot-link"
            >
              Forgot Password?
            </Link>
          </div>

          {/* LOGIN */}
          {otpVerified && (
            <button
              type="submit"
              className="admin-primary-button admin-login-button"
              disabled={loading || !password.trim()}
            >
              {loading ? "Logging in..." : "Login"}
            </button>
          )}

          {/* ERROR MESSAGE */}
          {error && (
            <div
              className="admin-message admin-error-message"
              role="alert"
            >
              {error}
            </div>
          )}

          {/* SUCCESS MESSAGE */}
          {success && (
            <div
              className="admin-message admin-success-message"
              role="status"
              style={{ marginTop: "24px" }}
            >
              {success}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

export default AdminLogin;
