
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const API_URL = `${
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8080"
}/api/restaurant-owners`;

function RestaurantLogin() {
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const navigate = useNavigate();

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: formData.email.trim(),
          password: formData.password,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Login failed. Check your email and password."
        );
      }

      if (!data.token) {
        throw new Error(
          "Login response did not contain a token. Check the backend response."
        );
      }

      if (data.id == null) {
        throw new Error(
          "Restaurant Owner ID was not returned by the backend."
        );
      }

      if (data.restaurantId == null) {
        throw new Error(
          "Restaurant ID was not returned by the backend. Please check RestaurantOwnerService.java."
        );
      }

      // Store restaurant owner's JWT.
      localStorage.setItem("restaurantOwnerToken", data.token);

      // Store Owner ID separately.
      localStorage.setItem(
        "restaurantOwnerId",
        String(data.id)
      );

      // Store actual Restaurant ID separately.
      localStorage.setItem(
        "restaurantId",
        String(data.restaurantId)
      );

      // Store restaurant owner information.
      localStorage.setItem(
        "restaurantOwnerName",
        data.restaurantName || ""
      );

      localStorage.setItem(
        "restaurantOwnerEmail",
        data.email || ""
      );

      navigate("/restaurant/dashboard");
    } catch (err) {
      setError(
        err.message ||
          "Unable to connect to the backend. Make sure Spring Boot is running."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="restaurant-login-responsive container-fluid bg-light min-vh-100 d-flex align-items-center justify-content-center py-5">
      <style>{`
        .restaurant-login-responsive {
          width: 100%;
          max-width: 100%;
          overflow-x: hidden;
        }

        .restaurant-login-responsive .card {
          width: 100%;
        }

        .restaurant-login-responsive input {
          width: 100%;
          min-width: 0;
        }

        .restaurant-login-responsive .password-input-wrapper {
          position: relative;
          width: 100%;
        }

        .restaurant-login-responsive .password-input-wrapper input {
          padding-right: 48px;
        }

        .restaurant-login-responsive .password-toggle {
          position: absolute;
          top: 50%;
          right: 12px;
          transform: translateY(-50%);
          border: none;
          background: transparent;
          color: #641bc2;
          cursor: pointer;
          padding: 4px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 20px;
        }

        .restaurant-login-responsive .password-toggle:focus {
          outline: 2px solid #641bc2;
          outline-offset: 2px;
          border-radius: 4px;
        }

        @media (max-width: 575.98px) {
          .restaurant-login-responsive {
            padding: 24px 12px !important;
          }

          .restaurant-login-responsive .card {
            padding: 22px 18px !important;
            border-radius: 14px !important;
          }

          .restaurant-login-responsive h2 {
            font-size: 1.65rem;
          }

          .restaurant-login-responsive .btn {
            max-width: 100%;
          }

          .restaurant-login-responsive p {
            overflow-wrap: anywhere;
          }
        }

        @media (max-width: 360px) {
          .restaurant-login-responsive {
            padding: 18px 8px !important;
          }

          .restaurant-login-responsive .card {
            padding: 18px 14px !important;
          }
        }
      `}</style>

      <div
        className="card shadow-lg border-0 rounded-4 p-4 p-md-5 w-100"
        style={{ maxWidth: "450px" }}
      >
        <h2 className="text-center fw-bold mb-2">
          ♨️ Food <span style={{ color: "#641bc2" }}>Xpress</span>
        </h2>

        <p className="text-center text-secondary mb-4">
          Restaurant Login
        </p>

        {error && (
          <div className="alert alert-danger" role="alert">
            {error}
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
              placeholder="Enter your email"
              value={formData.email}
              onChange={handleChange}
              autoComplete="email"
              required
            />
          </div>

          <div className="mb-3">
            <label htmlFor="password" className="form-label">
              Password
            </label>

            <div className="password-input-wrapper">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                name="password"
                className="form-control"
                placeholder="Enter your password"
                value={formData.password}
                onChange={handleChange}
                autoComplete="current-password"
                required
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() =>
                  setShowPassword((previous) => !previous)
                }
                aria-label={
                  showPassword ? "Hide password" : "Show password"
                }
                title={
                  showPassword ? "Hide password" : "Show password"
                }
              >
                {showPassword ? (
                  // Eye with a slash: password is visible.
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="21"
                    height="21"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M3 3l18 18" />
                    <path d="M10.58 10.58a2 2 0 0 0 2.83 2.83" />
                    <path d="M9.88 5.09A10.8 10.8 0 0 1 12 4.9c5 0 9 5.1 9 7.1a9.8 9.8 0 0 1-2.1 3.1" />
                    <path d="M6.61 6.61C4.2 8.1 3 10.4 3 12c0 2 4 7.1 9 7.1a10.8 10.8 0 0 0 4.1-.8" />
                  </svg>
                ) : (
                  // Normal eye: password is hidden.
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="21"
                    height="21"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>

            <div className="text-end mt-2">
              <Link
                to="/restaurant/forgot-password"
                className="text-decoration-none small fw-semibold"
                style={{ color: "#641bc2" }}
              >
                Forgot Password?
              </Link>
            </div>
          </div>

          <button
            type="submit"
            className="btn w-100 mt-3 fw-semibold"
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
          <button
            type="button"
            className="btn btn-link p-0 text-decoration-none"
            style={{ color: "#641bc2" }}
            onClick={() => navigate("/restaurant/register")}
          >
            Register
          </button>
        </p>
      </div>
    </div>
  );
}

export default RestaurantLogin;
