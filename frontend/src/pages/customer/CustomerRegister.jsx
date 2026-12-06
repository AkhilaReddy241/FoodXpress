
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const API_URL = import.meta.env.DEV
  ? "http://localhost:8080"
  : "https://foodxpress-fmpb.onrender.com";

function CustomerRegister() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });

  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!success) return;

    const timer = setTimeout(() => {
      navigate("/customer/home", { replace: true });
    }, 2000);

    return () => clearTimeout(timer);
  }, [success, navigate]);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    if (name === "email" && otpSent) {
      setOtpSent(false);
      setEmailVerified(false);
      setOtp("");
      setMessage("");
    }
  };

  const readResponse = async (response) => {
    const responseText = await response.text();

    if (!responseText) return {};

    try {
      return JSON.parse(responseText);
    } catch {
      return { message: responseText };
    }
  };

  const getErrorMessage = (data) =>
    String(data.detail || data.message || data.error || "");

  const validateForm = () => {
    if (Object.values(form).some((value) => !value.trim())) {
      setError("Please fill in all fields.");
      return false;
    }

    const email = form.email.trim().toLowerCase();
    const phone = form.phone.trim();

    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError("Please enter a valid email address.");
      return false;
    }

    if (!/^\d{10}$/.test(phone)) {
      setError("Enter a valid 10-digit phone number.");
      return false;
    }

    if (form.password.length < 6) {
      setError("Password must contain at least 6 characters.");
      return false;
    }

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return false;
    }

    return true;
  };

  // STEP 1: Send email OTP
  const handleSendOtp = async () => {
    setError("");
    setMessage("");

    if (!validateForm()) return;

    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/api/customers/register/send-email-otp`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            name: form.name.trim(),
            email: form.email.trim().toLowerCase(),
            phone: form.phone.trim(),
            password: form.password,
            confirmPassword: form.confirmPassword,
          }),
        }
      );

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data) ||
            `Unable to send OTP (HTTP ${response.status}).`
        );
      }

      setOtpSent(true);
      setEmailVerified(false);
      setMessage(
        data.message || "Email OTP sent successfully. Please check your inbox."
      );
    } catch (err) {
      console.error("Send registration OTP error:", err);

      setError(
        err instanceof TypeError
          ? "Cannot connect to the backend. Please try again."
          : err.message
      );
    } finally {
      setLoading(false);
    }
  };

  // STEP 2: Verify email OTP
  const handleVerifyOtp = async () => {
    setError("");
    setMessage("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Please enter a valid 6-digit OTP.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/api/customers/register/verify-email-otp`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            email: form.email.trim().toLowerCase(),
            otp: otp.trim(),
          }),
        }
      );

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data) ||
            `OTP verification failed (HTTP ${response.status}).`
        );
      }

      setEmailVerified(true);
      setMessage(
        data.message || "Email verified successfully. You can now create your account."
      );
      setError("");
    } catch (err) {
      console.error("Email OTP verification error:", err);

      setError(
        err instanceof TypeError
          ? "Cannot connect to the backend. Please try again."
          : err.message
      );
    } finally {
      setLoading(false);
    }
  };

  // STEP 3: Create account after email verification
  const handleRegister = async () => {
    setError("");
    setMessage("");

    if (!emailVerified) {
      setError("Please verify your email before creating your account.");
      return;
    }

    if (!validateForm()) return;

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/customers/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone.trim(),
          password: form.password,
          confirmPassword: form.confirmPassword,
        }),
      });

      const data = await readResponse(response);
      const backendMessage = getErrorMessage(data);
      const normalizedMessage = backendMessage.toLowerCase();

      if (
        response.status === 409 ||
        normalizedMessage.includes("already registered") ||
        normalizedMessage.includes("already exists")
      ) {
        throw new Error("Email already exists. Please log in.");
      }

      if (!response.ok) {
        throw new Error(
          backendMessage ||
            `Registration failed (HTTP ${response.status}).`
        );
      }

      if (!data.token) {
        throw new Error(
          "Registration response did not contain a login token. Please check the backend response."
        );
      }

      sessionStorage.setItem("customerToken", data.token);
      sessionStorage.setItem("customerLoggedIn", "true");
      sessionStorage.setItem("customerName", data.name || form.name.trim());
      sessionStorage.setItem(
        "customerEmail",
        data.email || form.email.trim().toLowerCase()
      );

      if (data.id != null) {
        sessionStorage.setItem("customerId", String(data.id));
      }

      setSuccess(true);
    } catch (err) {
      console.error("Customer registration error:", err);

      setError(
        err instanceof TypeError
          ? "Cannot connect to the backend. Please check your connection."
          : err.message
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    if (success || loading) return;

    if (emailVerified) {
      handleRegister();
    } else {
      handleSendOtp();
    }
  };

  const inputStyle = {
    borderRadius: "8px",
    padding: "9px 11px",
    fontSize: "13px",
    borderColor: "#e3d9f5",
  };

  return (
    <div
      className="customer-register-responsive container-fluid min-vh-100 d-flex align-items-center justify-content-center p-3"
      style={{ background: "#faf7ff" }}
    >
      <style>{`
        .customer-register-responsive {
          width: 100%;
          min-width: 0;
          overflow-x: hidden;
        }

        .customer-register-responsive > .row {
          width: 100%;
          min-width: 0;
        }

        .customer-register-responsive > .row > div {
          min-width: 0;
        }

        .customer-register-responsive input {
          max-width: 100%;
          min-width: 0;
        }

        @media (max-width: 767.98px) {
          .customer-register-responsive {
            align-items: flex-start !important;
            padding-top: 20px !important;
            padding-bottom: 20px !important;
          }

          .customer-register-responsive > .row > div:first-child {
            min-height: auto !important;
          }

          .customer-register-responsive > .row > div:first-child > div:first-child {
            min-height: auto;
          }

          .customer-register-responsive > .row > div:first-child > div:last-child {
            height: 210px !important;
          }

          .customer-register-responsive > .row > div:last-child {
            padding: 0;
          }
        }

        @media (max-width: 575.98px) {
          .customer-register-responsive {
            padding-left: 12px !important;
            padding-right: 12px !important;
          }

          .customer-register-responsive > .row {
            border-radius: 12px;
          }

          .customer-register-responsive > .row > div:first-child {
            padding: 20px !important;
          }

          .customer-register-responsive > .row > div:first-child h2 {
            font-size: 23px !important;
          }

          .customer-register-responsive > .row > div:first-child > div:last-child {
            height: 190px !important;
          }

          .customer-register-responsive > .row > div:first-child > div:last-child img:first-child {
            height: 140px !important;
          }

          .customer-register-responsive > .row > div:first-child > div:last-child img:nth-child(2) {
            height: 100px !important;
          }

          .customer-register-responsive > .row > div:last-child > div {
            padding: 20px !important;
          }

          .customer-register-responsive > .row > div:last-child h2 {
            font-size: 23px !important;
          }
        }

        @media (max-width: 360px) {
          .customer-register-responsive > .row > div:first-child {
            padding: 15px !important;
          }

          .customer-register-responsive > .row > div:first-child h2 {
            font-size: 21px !important;
          }

          .customer-register-responsive > .row > div:last-child > div {
            padding: 15px !important;
          }
        }
      `}</style>

      <div
        className="row g-0 m-0 w-100 overflow-hidden shadow"
        style={{ maxWidth: "900px", borderRadius: "12px" }}
      >
        {/* LEFT SIDE */}
        <div
          className="col-md-5 text-white position-relative overflow-hidden p-3 p-lg-4 d-flex flex-column"
          style={{
            background:
              "linear-gradient(150deg, #4c168c 0%, #7024b9 65%, #a66bea 100%)",
            minHeight: "580px",
          }}
        >
          <div>
            <h3 className="fw-bold mb-1">
              ♨ Food <span style={{ color: "#d79bff" }}>Xpress</span>
            </h3>

            <p className="small mb-4" style={{ color: "#e4ccff" }}>
              Good Food · Happy Mood
            </p>

            <h2
              className="fw-bold mb-3"
              style={{ fontSize: "26px", lineHeight: 1.2 }}
            >
              Fresh Food Delivered to Your Doorstep!
            </h2>

            <p className="small mb-0">
              Delicious food, great taste, right at your fingertips.
            </p>
          </div>

          <div
            className="position-relative mt-3 flex-shrink-0"
            style={{ height: "250px" }}
          >
            <img
              src="https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=700&auto=format&fit=crop&q=85"
              alt="Fresh colourful salad"
              className="rounded-4 shadow"
              style={{
                position: "absolute",
                left: 0,
                bottom: "35px",
                width: "77%",
                height: "175px",
                objectFit: "cover",
                border: "3px solid rgba(255,255,255,0.4)",
              }}
            />

            <img
              src="https://images.unsplash.com/photo-1568901346375-23c9450c58bd?w=500&auto=format&fit=crop&q=85"
              alt="Delicious burger"
              className="rounded-4 shadow"
              style={{
                position: "absolute",
                right: 0,
                bottom: 0,
                width: "58%",
                height: "125px",
                objectFit: "cover",
                border: "3px solid rgba(255,255,255,0.4)",
              }}
            />

            <span
              className="position-absolute fw-bold"
              style={{
                right: 0,
                top: 0,
                width: "75px",
                fontSize: "16px",
                lineHeight: 1.1,
                transform: "rotate(-8deg)",
                color: "#f0c8ff",
              }}
            >
              Good Food,
              <br />
              Good Mood!
              <br />
              💜
            </span>
          </div>
        </div>

        {/* RIGHT SIDE */}
        <div
          className="col-md-7 d-flex align-items-center justify-content-center p-0"
          style={{ background: "#ffffff" }}
        >
          <div className="w-100 p-3 p-lg-4" style={{ maxWidth: "420px" }}>
            <div className="text-center mb-3">
              <h2
                className="fw-bold mb-2"
                style={{ color: "#7028bc", fontSize: "26px" }}
              >
                ♨ Food Xpress
              </h2>

              <h4 className="fw-bold mb-1" style={{ fontSize: "19px" }}>
                Create Your Account
              </h4>

              <p className="text-secondary small mb-0">
                Join us for delicious food!
              </p>
            </div>

            {success && (
              <div
                className="alert alert-success text-center py-3"
                role="status"
                aria-live="polite"
              >
                <div className="fw-bold">
                  ✅ Registration Successful!
                </div>
                <div className="small mt-1">
                  Welcome to Food Xpress! Redirecting to home...
                </div>
              </div>
            )}

            {message && !success && (
              <div
                className="alert alert-success py-2 small"
                role="status"
                aria-live="polite"
              >
                {message}
              </div>
            )}

            {error && (
              <div className="alert alert-danger py-2 small" role="alert">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="mb-2">
                <label
                  htmlFor="registerName"
                  className="form-label small fw-semibold mb-1"
                >
                  ♙ Full Name
                </label>
                <input
                  id="registerName"
                  type="text"
                  name="name"
                  className="form-control"
                  style={inputStyle}
                  placeholder="Enter your full name"
                  value={form.name}
                  onChange={handleChange}
                  autoComplete="name"
                  maxLength={100}
                  required
                  disabled={loading || success || otpSent}
                />
              </div>

              <div className="mb-2">
                <label
                  htmlFor="registerEmail"
                  className="form-label small fw-semibold mb-1"
                >
                  ✉ Email Address
                </label>
                <input
                  id="registerEmail"
                  type="email"
                  name="email"
                  className="form-control"
                  style={inputStyle}
                  placeholder="Enter your email"
                  value={form.email}
                  onChange={handleChange}
                  autoComplete="email"
                  maxLength={150}
                  required
                  disabled={loading || success || otpSent}
                />
              </div>

              <div className="mb-2">
                <label
                  htmlFor="registerPhone"
                  className="form-label small fw-semibold mb-1"
                >
                  ♧ Phone Number
                </label>
                <input
                  id="registerPhone"
                  type="tel"
                  name="phone"
                  className="form-control"
                  style={inputStyle}
                  placeholder="10-digit phone number"
                  value={form.phone}
                  onChange={(event) => {
                    if (/^\d{0,10}$/.test(event.target.value)) {
                      handleChange(event);
                    }
                  }}
                  maxLength={10}
                  inputMode="numeric"
                  autoComplete="tel"
                  required
                  disabled={loading || success || otpSent}
                />
              </div>

              <div className="mb-2">
                <label
                  htmlFor="registerPassword"
                  className="form-label small fw-semibold mb-1"
                >
                  ♙ Password
                </label>
                <input
                  id="registerPassword"
                  type="password"
                  name="password"
                  className="form-control"
                  style={inputStyle}
                  placeholder="At least 6 characters"
                  value={form.password}
                  onChange={handleChange}
                  autoComplete="new-password"
                  minLength={6}
                  required
                  disabled={loading || success || otpSent}
                />
              </div>

              <div className="mb-3">
                <label
                  htmlFor="confirmPassword"
                  className="form-label small fw-semibold mb-1"
                >
                  ♙ Confirm Password
                </label>
                <input
                  id="confirmPassword"
                  type="password"
                  name="confirmPassword"
                  className="form-control"
                  style={inputStyle}
                  placeholder="Re-enter your password"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  autoComplete="new-password"
                  minLength={6}
                  required
                  disabled={loading || success || otpSent}
                />
              </div>

              {/* OTP INPUT */}
              {otpSent && (
                <div className="mb-3">
                  <label
                    htmlFor="registrationOtp"
                    className="form-label small fw-semibold mb-1"
                  >
                    ✉ Enter Email OTP
                  </label>

                  <input
                    id="registrationOtp"
                    type="text"
                    className="form-control text-center"
                    style={{
                      ...inputStyle,
                      letterSpacing: "6px",
                      fontSize: "18px",
                      fontWeight: "bold",
                    }}
                    placeholder="6-digit OTP"
                    value={otp}
                    onChange={(event) => {
                      const value = event.target.value;
                      if (/^\d{0,6}$/.test(value)) {
                        setOtp(value);
                      }
                    }}
                    maxLength={6}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    disabled={loading || emailVerified || success}
                  />

                  {emailVerified && (
                    <div className="text-success small fw-bold mt-2">
                      ✓ Email verified successfully
                    </div>
                  )}

                  {!emailVerified && (
                    <button
                      type="button"
                      onClick={handleVerifyOtp}
                      disabled={loading || otp.length !== 6}
                      className="btn w-100 mt-2 text-white fw-bold py-2"
                      style={{
                        background: "#198754",
                        border: "none",
                        borderRadius: "9px",
                        fontSize: "13px",
                      }}
                    >
                      {loading ? "Verifying..." : "Verify Email OTP"}
                    </button>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || success || (otpSent && !emailVerified)}
                className="btn w-100 text-white fw-bold py-2"
                style={{
                  background: "linear-gradient(90deg, #912cf0, #7028bc)",
                  border: "none",
                  borderRadius: "9px",
                  fontSize: "13px",
                }}
              >
                {loading
                  ? "Please wait..."
                  : success
                    ? "Registration Successful ✓"
                    : emailVerified
                      ? "Create Account →"
                      : otpSent
                        ? "Verify Your Email First"
                        : "Send Email OTP →"}
              </button>

              {otpSent && !emailVerified && (
                <button
                  type="button"
                  className="btn btn-link w-100 small mt-1 text-decoration-none"
                  style={{ color: "#7028bc" }}
                  disabled={loading}
                  onClick={() => {
                    setOtpSent(false);
                    setOtp("");
                    setMessage("");
                    setError("");
                  }}
                >
                  Change details / Start again
                </button>
              )}
            </form>

            <p className="text-center text-secondary small mt-3 mb-0">
              Already have an account?{" "}
              <Link
                to="/customer/login"
                className="fw-bold text-decoration-none"
                style={{ color: "#7028bc" }}
              >
                Login
              </Link>
            </p>

            <p className="text-center mt-3 mb-0">
              <Link
                to="/customer/home"
                className="small text-decoration-none"
                style={{ color: "#7028bc" }}
              >
                ← Back to Home
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CustomerRegister;
