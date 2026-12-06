
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

const API_URL = import.meta.env.DEV
  ? "http://localhost:8080/api/restaurant-owners"
  : "https://foodxpress-fmpb.onrender.com/api/restaurant-owners";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

function RestaurantRegister() {
  const [formData, setFormData] = useState({
    restaurantName: "",
    email: "",
    phone: "",
    address: "",
    street: "",
    city: "",
    state: "",
    pincode: "",
    cuisine: "",
    description: "",
    openingTime: "",
    closingTime: "",
    openingHours: "",
    open: true,
    deliveryTimeMinutes: "30",
    deliveryCharge: "40",
    freeDelivery: false,
    fssaiLicenseNumber: "",
    fssaiValidFrom: "",
    fssaiValidUntil: "",
    password: "",
    confirmPassword: "",
  });

  const [restaurantImage, setRestaurantImage] = useState(null);
  const [restaurantImagePreview, setRestaurantImagePreview] = useState("");
  const [fssaiDocument, setFssaiDocument] = useState(null);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // EMAIL OTP STATES
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [otpMessage, setOtpMessage] = useState("");

  const navigate = useNavigate();

  useEffect(() => {
    return () => {
      if (restaurantImagePreview) {
        URL.revokeObjectURL(restaurantImagePreview);
      }
    };
  }, [restaurantImagePreview]);

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));

    if (name === "email") {
      setError("");
      setOtp("");
      setOtpSent(false);
      setEmailVerified(false);
      setOtpMessage("");
    }
  };

  // ==========================================
  // SEND REGISTRATION OTP
  // ==========================================

  const handleSendOtp = async () => {
    setError("");
    setOtpMessage("");

    const email = formData.email.trim().toLowerCase();

    if (!email) {
      setError("Please enter your email address first.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }

    setOtpLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/registration/send-otp`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ email }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to send OTP. Please try again."
        );
      }

      setOtpSent(true);
      setEmailVerified(false);
      setOtp("");
      setOtpMessage(
        data.message || "OTP sent successfully. Please check your email."
      );

    } catch (err) {
      setError(
        err.message || "Unable to send OTP. Please try again."
      );
    } finally {
      setOtpLoading(false);
    }
  };

  // ==========================================
  // VERIFY REGISTRATION OTP
  // ==========================================

  const handleVerifyOtp = async () => {
    setError("");
    setOtpMessage("");

    const email = formData.email.trim().toLowerCase();

    if (!otpSent) {
      setError("Please send an OTP to your email first.");
      return;
    }

    if (!/^\d{6}$/.test(otp)) {
      setError("Please enter the complete 6-digit OTP.");
      return;
    }

    setVerifyLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/registration/verify-otp`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email,
            otp: otp.trim(),
          }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Invalid or expired OTP. Please try again."
        );
      }

      setEmailVerified(true);
      setOtpMessage(
        data.message || "Email verified successfully!"
      );

    } catch (err) {
      setEmailVerified(false);
      setError(
        err.message || "OTP verification failed. Please try again."
      );
    } finally {
      setVerifyLoading(false);
    }
  };

  // ==========================================
  // RESTAURANT PHOTO UPLOAD
  // ==========================================

  const handleRestaurantImageChange = (event) => {
    const file = event.target.files?.[0];

    setError("");

    if (!file) {
      setRestaurantImage(null);
      setRestaurantImagePreview("");
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      event.target.value = "";
      setRestaurantImage(null);
      setRestaurantImagePreview("");
      setError("Restaurant photo must be JPG, JPEG, PNG or WEBP.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      event.target.value = "";
      setRestaurantImage(null);
      setRestaurantImagePreview("");
      setError("Restaurant photo must not exceed 10 MB.");
      return;
    }

    setRestaurantImage(file);
    setRestaurantImagePreview(URL.createObjectURL(file));
  };

  // ==========================================
  // FSSAI DOCUMENT UPLOAD
  // ==========================================

  const handleFssaiDocumentChange = (event) => {
    const file = event.target.files?.[0];

    setError("");

    if (!file) {
      setFssaiDocument(null);
      return;
    }

    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
    ];

    if (!allowedTypes.includes(file.type)) {
      setFssaiDocument(null);
      event.target.value = "";
      setError("FSSAI document must be PDF, JPG, JPEG or PNG.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setFssaiDocument(null);
      event.target.value = "";
      setError("FSSAI document must not exceed 10 MB.");
      return;
    }

    setFssaiDocument(file);
  };

  // ==========================================
  // FORM SUBMISSION
  // ==========================================

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!emailVerified) {
      setError("Please verify your email address before registering.");
      return;
    }

    if (!restaurantImage) {
      setError("Please upload your restaurant photo.");
      return;
    }

    if (formData.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (
      Number(formData.deliveryTimeMinutes) < 1 ||
      Number(formData.deliveryTimeMinutes) > 300
    ) {
      setError("Delivery time must be between 1 and 300 minutes.");
      return;
    }

    if (
      !formData.freeDelivery &&
      (formData.deliveryCharge === "" ||
        Number(formData.deliveryCharge) < 0)
    ) {
      setError("Enter a valid delivery charge.");
      return;
    }

    if (
      formData.openingTime &&
      formData.closingTime &&
      formData.openingTime === formData.closingTime
    ) {
      setError("Opening time and closing time cannot be the same.");
      return;
    }

    if (
      formData.pincode &&
      !/^\d{6}$/.test(formData.pincode.trim())
    ) {
      setError("PIN code must contain exactly 6 digits.");
      return;
    }

    if (!/^\d{14}$/.test(formData.fssaiLicenseNumber.trim())) {
      setError("FSSAI license number must contain exactly 14 digits.");
      return;
    }

    if (!formData.fssaiValidFrom || !formData.fssaiValidUntil) {
      setError("Please enter both FSSAI license validity dates.");
      return;
    }

    if (
      new Date(formData.fssaiValidUntil) <=
      new Date(formData.fssaiValidFrom)
    ) {
      setError("FSSAI valid until date must be after the valid from date.");
      return;
    }

    if (!fssaiDocument) {
      setError("Please upload your FSSAI license document.");
      return;
    }

    setLoading(true);

    try {
      const normalizedEmail = formData.email.trim().toLowerCase();

      const registrationData = new FormData();

      registrationData.append(
        "restaurantName",
        formData.restaurantName.trim()
      );

      registrationData.append("email", normalizedEmail);
      registrationData.append("registrationOtp", otp.trim());
      registrationData.append("phone", formData.phone.trim());

      registrationData.append("address", formData.address.trim());
      registrationData.append("street", formData.street.trim());
      registrationData.append("city", formData.city.trim());
      registrationData.append("state", formData.state.trim());
      registrationData.append("pincode", formData.pincode.trim());

      registrationData.append("cuisine", formData.cuisine);

      registrationData.append(
        "description",
        formData.description.trim()
      );

      registrationData.append("openingTime", formData.openingTime);
      registrationData.append("closingTime", formData.closingTime);

      registrationData.append(
        "openingHours",
        formData.openingHours.trim()
      );

      registrationData.append("open", String(formData.open));

      registrationData.append(
        "deliveryTimeMinutes",
        String(Number(formData.deliveryTimeMinutes))
      );

      registrationData.append(
        "deliveryCharge",
        String(
          formData.freeDelivery
            ? 0
            : Number(formData.deliveryCharge)
        )
      );

      registrationData.append(
        "freeDelivery",
        String(formData.freeDelivery)
      );

      registrationData.append("restaurantImage", restaurantImage);

      registrationData.append(
        "fssaiLicenseNumber",
        formData.fssaiLicenseNumber.trim()
      );

      registrationData.append(
        "fssaiValidFrom",
        formData.fssaiValidFrom
      );

      registrationData.append(
        "fssaiValidUntil",
        formData.fssaiValidUntil
      );

      registrationData.append("fssaiDocument", fssaiDocument);
      registrationData.append("password", formData.password);

      registrationData.append(
        "confirmPassword",
        formData.confirmPassword
      );

      const response = await fetch(`${API_URL}/register`, {
        method: "POST",
        body: registrationData,
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const serverMessage = String(
          data.message || ""
        ).toLowerCase();

        if (
          serverMessage.includes("email") &&
          (
            serverMessage.includes("already") ||
            serverMessage.includes("exists") ||
            serverMessage.includes("duplicate")
          )
        ) {
          throw new Error(
            "This email is already registered. Please login with your existing account."
          );
        }

        if (
          serverMessage.includes("duplicate entry") ||
          serverMessage.includes("uk_restaurant_owner_email")
        ) {
          throw new Error(
            "This email is already registered. Please login with your existing account."
          );
        }

        throw new Error(
          data.message ||
          "Restaurant registration failed. Please try again."
        );
      }

      alert(
        "Restaurant registered successfully! Your application is waiting for Admin approval. Your FSSAI verification status is PENDING."
      );

      navigate("/restaurant/login");

    } catch (err) {
      setError(
        err.message ||
        "Unable to connect to the backend. Check that Spring Boot is running."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="restaurant-register-responsive container-fluid bg-light min-vh-100 d-flex align-items-center justify-content-center py-5">

      <style>{`
        .restaurant-register-responsive {
          width: 100%;
          max-width: 100%;
          overflow-x: hidden;
        }

        .restaurant-register-responsive .card {
          width: 100%;
          min-width: 0;
        }

        .restaurant-register-responsive input,
        .restaurant-register-responsive select,
        .restaurant-register-responsive textarea {
          width: 100%;
          min-width: 0;
        }

        .restaurant-register-responsive textarea {
          resize: vertical;
        }

        .restaurant-photo-preview {
          width: 100%;
          max-width: 320px;
          height: 210px;
          object-fit: cover;
          border-radius: 12px;
          border: 1px solid #ded2f2;
          display: block;
        }

        .otp-action-button {
          background: #641bc2;
          color: white;
          border: none;
          border-radius: 6px;
          padding: 9px 16px;
          font-weight: 600;
          white-space: nowrap;
        }

        .otp-action-button:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }

        .otp-verified {
          color: #198754;
          font-weight: 600;
        }

        @media (max-width: 767.98px) {
          .restaurant-register-responsive {
            padding: 28px 14px !important;
          }

          .restaurant-register-responsive .card {
            padding: 28px 22px !important;
          }
        }

        @media (max-width: 575.98px) {
          .restaurant-register-responsive {
            padding: 20px 10px !important;
          }

          .restaurant-register-responsive .card {
            padding: 20px 15px !important;
            border-radius: 14px !important;
          }

          .restaurant-register-responsive h2 {
            font-size: 1.6rem;
          }

          .restaurant-register-responsive h5 {
            font-size: 1rem;
          }

          .restaurant-register-responsive hr {
            margin-top: 1.2rem !important;
            margin-bottom: 1.2rem !important;
          }

          .restaurant-register-responsive .form-label {
            font-size: 0.9rem;
          }

          .restaurant-register-responsive .form-control,
          .restaurant-register-responsive .form-select {
            font-size: 0.92rem;
          }

          .restaurant-register-responsive .btn {
            max-width: 100%;
          }

          .restaurant-register-responsive p,
          .restaurant-register-responsive small,
          .restaurant-register-responsive .alert {
            overflow-wrap: anywhere;
          }
        }

        @media (max-width: 360px) {
          .restaurant-register-responsive {
            padding: 14px 7px !important;
          }

          .restaurant-register-responsive .card {
            padding: 17px 12px !important;
          }
        }
      `}</style>

      <div
        className="card shadow-lg border-0 rounded-4 p-4 p-md-5 w-100"
        style={{ maxWidth: "750px" }}
      >

        <h2 className="text-center fw-bold mb-2">
          ♨ Food <span style={{ color: "#641bc2" }}>Xpress</span>
        </h2>

        <p className="text-center text-secondary mb-4">
          Register your restaurant and add its details
        </p>

        {error && (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>

          {/* RESTAURANT INFORMATION */}

          <h5 className="fw-bold mb-3" style={{ color: "#351078" }}>
            Restaurant Information
          </h5>

          <div className="row g-3">

            <div className="col-md-6">
              <label htmlFor="restaurantName" className="form-label">
                Restaurant Name *
              </label>

              <input
                id="restaurantName"
                type="text"
                name="restaurantName"
                className="form-control"
                placeholder="Enter restaurant name"
                value={formData.restaurantName}
                onChange={handleChange}
                maxLength={120}
                required
              />
            </div>


                <div className="col-md-6">
  <label htmlFor="cuisine" className="form-label">
    Cuisine *
  </label>

  <select
    id="cuisine"
    name="cuisine"
    className="form-select"
    value={formData.cuisine}
    onChange={handleChange}
    required
  >
    <option value="">Select Cuisine</option>
    <option value="Indian">Indian</option>
    <option value="South Indian">South Indian</option>
    <option value="North Indian">North Indian</option>
    <option value="Chinese">Chinese</option>
    <option value="Italian">Italian</option>
    <option value="Continental">Continental</option>
    <option value="Mexican">Mexican</option>
    <option value="Fast Food">Fast Food</option>
    <option value="Biryani">Biryani</option>
    <option value="Bakery">Bakery</option>
    <option value="Desserts">Desserts</option>
    <option value="Multi-Cuisine">Multi-Cuisine</option>

      <option value="Multi-Cuisine">other</option>
  </select>
</div>

           

            <div className="col-12">
              <label htmlFor="description" className="form-label">
                Restaurant Description *
              </label>

              <textarea
                id="description"
                name="description"
                className="form-control"
                rows="3"
                placeholder="Describe your restaurant and its specialties"
                value={formData.description}
                onChange={handleChange}
                maxLength={150}
                required
              />

              <small className="text-secondary">
                Maximum 150 characters.
              </small>
            </div>

            {/* RESTAURANT PHOTO */}

            <div className="col-12">
              <label htmlFor="restaurantImage" className="form-label fw-semibold">
                Restaurant Photo *
              </label>

              <input
                id="restaurantImage"
                type="file"
                className="form-control"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={handleRestaurantImageChange}
                required
              />

              <small className="text-secondary">
                Select a restaurant photo from your phone or computer.
                Accepted formats: JPG, JPEG, PNG and WEBP. Maximum size: 10 MB.
              </small>

              {restaurantImage && (
                <div className="mt-3">
                  <p className="text-success small mb-2">
                    Selected photo: {restaurantImage.name}
                  </p>

                  {restaurantImagePreview && (
                    <img
                      src={restaurantImagePreview}
                      alt="Restaurant photo preview"
                      className="restaurant-photo-preview"
                    />
                  )}
                </div>
              )}
            </div>

          </div>

          <hr className="my-4" />

          {/* FSSAI LICENSE DETAILS */}

          <h5 className="fw-bold mb-3" style={{ color: "#351078" }}>
            FSSAI License Details
          </h5>

          <div className="row g-3">

            <div className="col-12">
              <label htmlFor="fssaiLicenseNumber" className="form-label">
                FSSAI License Number *
              </label>

              <input
                id="fssaiLicenseNumber"
                type="text"
                name="fssaiLicenseNumber"
                className="form-control"
                placeholder="Enter 14-digit FSSAI license number"
                value={formData.fssaiLicenseNumber}
                onChange={(event) => {
                  const value = event.target.value
                    .replace(/\D/g, "")
                    .slice(0, 14);

                  setFormData((previous) => ({
                    ...previous,
                    fssaiLicenseNumber: value,
                  }));
                }}
                inputMode="numeric"
                maxLength={14}
                pattern="[0-9]{14}"
                required
              />

              <small className="text-secondary">
                Enter exactly 14 digits.
              </small>
            </div>

            <div className="col-md-6">
              <label htmlFor="fssaiValidFrom" className="form-label">
                Valid From *
              </label>

              <input
                id="fssaiValidFrom"
                type="date"
                name="fssaiValidFrom"
                className="form-control"
                value={formData.fssaiValidFrom}
                onChange={handleChange}
                required
              />
            </div>

            <div className="col-md-6">
              <label htmlFor="fssaiValidUntil" className="form-label">
                Valid Until *
              </label>

              <input
                id="fssaiValidUntil"
                type="date"
                name="fssaiValidUntil"
                className="form-control"
                value={formData.fssaiValidUntil}
                min={formData.fssaiValidFrom || undefined}
                onChange={handleChange}
                required
              />
            </div>

            <div className="col-12">
              <label htmlFor="fssaiDocument" className="form-label fw-semibold">
                Upload FSSAI License Document *
              </label>

              <input
                id="fssaiDocument"
                type="file"
                className="form-control"
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                onChange={handleFssaiDocumentChange}
                required
              />

              <small className="text-secondary">
                Accepted formats: PDF, JPG, JPEG and PNG.
                Maximum size: 10 MB.
              </small>

              {fssaiDocument && (
                <div className="mt-2 text-success small">
                  Selected document: {fssaiDocument.name}
                </div>
              )}
            </div>

          </div>

          <hr className="my-4" />

          {/* RESTAURANT ADDRESS */}

          <h5 className="fw-bold mb-3" style={{ color: "#351078" }}>
            Restaurant Address
          </h5>

          <div className="row g-3">

            <div className="col-12">
              <label htmlFor="address" className="form-label">
                Restaurant Address *
              </label>

              <textarea
                id="address"
                name="address"
                className="form-control"
                rows="2"
                placeholder="Enter complete restaurant address"
                value={formData.address}
                onChange={handleChange}
                required
              />
            </div>

            <div className="col-md-6">
              <label htmlFor="street" className="form-label">
                Street / Address Line
              </label>

              <input
                id="street"
                type="text"
                name="street"
                className="form-control"
                placeholder="Enter street / locality"
                value={formData.street}
                onChange={handleChange}
              />
            </div>

            <div className="col-md-6">
              <label htmlFor="city" className="form-label">
                City
              </label>

              <input
                id="city"
                type="text"
                name="city"
                className="form-control"
                placeholder="Enter city"
                value={formData.city}
                onChange={handleChange}
              />
            </div>

            <div className="col-md-6">
              <label htmlFor="state" className="form-label">
                State
              </label>

              <input
                id="state"
                type="text"
                name="state"
                className="form-control"
                placeholder="Enter state"
                value={formData.state}
                onChange={handleChange}
              />
            </div>

            <div className="col-md-6">
              <label htmlFor="pincode" className="form-label">
                PIN Code
              </label>

              <input
                id="pincode"
                type="text"
                name="pincode"
                inputMode="numeric"
                maxLength="6"
                className="form-control"
                placeholder="Enter 6-digit PIN code"
                value={formData.pincode}
                onChange={handleChange}
              />
            </div>

          </div>

          <hr className="my-4" />

          {/* OPENING AND CLOSING TIMINGS */}

          <h5 className="fw-bold mb-3" style={{ color: "#351078" }}>
            Opening & Closing Timings
          </h5>

          <div className="row g-3">

            <div className="col-md-6">
              <label htmlFor="openingTime" className="form-label">
                Opening Time
              </label>

              <input
                id="openingTime"
                type="time"
                name="openingTime"
                className="form-control"
                value={formData.openingTime}
                onChange={handleChange}
              />
            </div>

            <div className="col-md-6">
              <label htmlFor="closingTime" className="form-label">
                Closing Time
              </label>

              <input
                id="closingTime"
                type="time"
                name="closingTime"
                className="form-control"
                value={formData.closingTime}
                onChange={handleChange}
              />
            </div>

            <div className="col-md-6">
              <label htmlFor="openingHours" className="form-label">
                Opening Hours
              </label>

              <input
                id="openingHours"
                type="text"
                name="openingHours"
                className="form-control"
                placeholder="Example: Monday - Sunday"
                value={formData.openingHours}
                onChange={handleChange}
              />

              <small className="text-secondary">
                Enter the days or schedule when your restaurant operates.
              </small>
            </div>

            <div className="col-md-6">
              <div className="form-check form-switch mt-md-4 pt-md-2">
                <input
                  id="open"
                  type="checkbox"
                  name="open"
                  className="form-check-input"
                  checked={formData.open}
                  onChange={handleChange}
                  role="switch"
                />

                <label
                  htmlFor="open"
                  className="form-check-label fw-semibold"
                >
                  Restaurant Currently Open
                </label>
              </div>

              <small className="text-secondary">
                {formData.open
                  ? "Restaurant will be shown as open."
                  : "Restaurant will be shown as closed."}
              </small>
            </div>

          </div>

          <hr className="my-4" />

          {/* DELIVERY INFORMATION */}

          <h5 className="fw-bold mb-3" style={{ color: "#351078" }}>
            Delivery Information
          </h5>

          <div className="row g-3">

            <div className="col-md-6">
              <label htmlFor="deliveryTimeMinutes" className="form-label">
                Estimated Delivery Time (minutes) *
              </label>

              <input
                id="deliveryTimeMinutes"
                type="number"
                name="deliveryTimeMinutes"
                className="form-control"
                min="1"
                max="300"
                value={formData.deliveryTimeMinutes}
                onChange={handleChange}
                required
              />
            </div>

            <div className="col-md-6">
              <label htmlFor="deliveryCharge" className="form-label">
                Delivery Charge (₹) *
              </label>

              <input
                id="deliveryCharge"
                type="number"
                name="deliveryCharge"
                className="form-control"
                min="0"
                step="0.01"
                value={
                  formData.freeDelivery
                    ? "0"
                    : formData.deliveryCharge
                }
                onChange={handleChange}
                disabled={formData.freeDelivery}
                required={!formData.freeDelivery}
              />
            </div>

            <div className="col-12">
              <div className="form-check form-switch">
                <input
                  id="freeDelivery"
                  type="checkbox"
                  name="freeDelivery"
                  className="form-check-input"
                  checked={formData.freeDelivery}
                  onChange={handleChange}
                  role="switch"
                />

                <label
                  htmlFor="freeDelivery"
                  className="form-check-label fw-semibold"
                >
                  Offer Free Delivery
                </label>
              </div>

              <small className="text-secondary">
                When enabled, the delivery charge is set to ₹0.
              </small>
            </div>

          </div>

          <hr className="my-4" />

          {/* OWNER INFORMATION */}

          <h5 className="fw-bold mb-3" style={{ color: "#351078" }}>
            Owner Information
          </h5>

          <div className="row g-3">

            {/* EMAIL */}

            <div className="col-12">
              <label htmlFor="email" className="form-label">
                Email *
              </label>

              <div className="d-flex flex-column flex-sm-row gap-2">
                <input
                  id="email"
                  type="email"
                  name="email"
                  className="form-control"
                  placeholder="Enter email"
                  value={formData.email}
                  onChange={handleChange}
                  autoComplete="email"
                  disabled={emailVerified}
                  required
                />

                {!emailVerified && (
                  <button
                    type="button"
                    className="otp-action-button"
                    onClick={handleSendOtp}
                    disabled={otpLoading || !formData.email.trim()}
                  >
                    {otpLoading
                      ? "Sending..."
                      : otpSent
                        ? "Resend OTP"
                        : "Send OTP"}
                  </button>
                )}
              </div>

              {emailVerified && (
                <div className="otp-verified mt-2">
                  ✓ Email address verified successfully.
                </div>
              )}

              {otpSent && !emailVerified && (
                <div className="mt-3">
                  <label htmlFor="registrationOtp" className="form-label">
                    Enter 6-digit OTP *
                  </label>

                  <div className="d-flex flex-column flex-sm-row gap-2">
                    <input
                      id="registrationOtp"
                      type="text"
                      className="form-control"
                      placeholder="Enter OTP"
                      value={otp}
                      onChange={(event) => {
                        setOtp(
                          event.target.value
                            .replace(/\D/g, "")
                            .slice(0, 6)
                        );
                      }}
                      inputMode="numeric"
                      maxLength={6}
                      autoComplete="one-time-code"
                    />

                    <button
                      type="button"
                      className="otp-action-button"
                      onClick={handleVerifyOtp}
                      disabled={verifyLoading || otp.length !== 6}
                    >
                      {verifyLoading ? "Verifying..." : "Verify OTP"}
                    </button>
                  </div>

                  <small className="text-secondary d-block mt-2">
                    OTP is valid for 5 minutes. You can request another
                    OTP after the resend waiting period.
                  </small>
                </div>
              )}

              {otpMessage && (
                <div
                  className={`small mt-2 ${
                    emailVerified ? "text-success" : "text-primary"
                  }`}
                  role="status"
                >
                  {otpMessage}
                </div>
              )}

              {!otpSent && !emailVerified && (
                <small className="text-secondary d-block mt-2">
                  Verify your email address before submitting registration.
                </small>
              )}

            </div>

            <div className="col-md-6">
              <label htmlFor="phone" className="form-label">
                Phone Number *
              </label>

              <input
                id="phone"
                type="tel"
                name="phone"
                className="form-control"
                placeholder="Enter phone number"
                value={formData.phone}
                onChange={handleChange}
                autoComplete="tel"
                required
              />
            </div>

            <div className="col-md-6">
              <label htmlFor="password" className="form-label">
                Password *
              </label>

              <input
                id="password"
                type="password"
                name="password"
                className="form-control"
                placeholder="Minimum 8 characters"
                value={formData.password}
                onChange={handleChange}
                minLength={8}
                autoComplete="new-password"
                required
              />
            </div>

            <div className="col-md-6">
              <label htmlFor="confirmPassword" className="form-label">
                Confirm Password *
              </label>

              <input
                id="confirmPassword"
                type="password"
                name="confirmPassword"
                className="form-control"
                placeholder="Re-enter password"
                value={formData.confirmPassword}
                onChange={handleChange}
                minLength={8}
                autoComplete="new-password"
                required
              />
            </div>

          </div>

          <button
            type="submit"
            className="btn w-100 mt-4 fw-semibold"
            style={{
              backgroundColor: "#641bc2",
              color: "#FFFFFF",
              border: "none",
            }}
            disabled={loading || !emailVerified}
          >
            {loading
              ? "Registering..."
              : !emailVerified
                ? "Verify Email to Register"
                : "Register Restaurant"}
          </button>

        </form>

        <p className="text-center mt-4 mb-0">
          Already registered?{" "}

          <button
            type="button"
            className="btn btn-link p-0 text-decoration-none"
            onClick={() => navigate("/restaurant/login")}
          >
            Login
          </button>
        </p>

      </div>
    </div>
  );
}

export default RestaurantRegister;
