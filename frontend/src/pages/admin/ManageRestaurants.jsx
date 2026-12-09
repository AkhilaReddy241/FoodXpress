import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

const API_BASE_URL = import.meta.env.DEV
  ? "http://localhost:8080"
  : "https://foodxpress-fmpb.onrender.com";

const getImageSrc = (imageUrl) => {
  if (!imageUrl || typeof imageUrl !== "string") return "";

  const trimmedUrl = imageUrl.trim();
  if (!trimmedUrl) return "";

  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(trimmedUrl)) {
    return trimmedUrl.replace(
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i,
      API_BASE_URL
    );
  }

  if (trimmedUrl.startsWith("/")) {
    return `${API_BASE_URL}${trimmedUrl}`;
  }

  return trimmedUrl;
};

function ManageRestaurants() {
  const navigate = useNavigate();

  const [restaurants, setRestaurants] = useState([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busyId, setBusyId] = useState(null);

  const [selectedRestaurant, setSelectedRestaurant] = useState(null);
  const [showViewModal, setShowViewModal] = useState(false);
  const [loadingRestaurantDetails, setLoadingRestaurantDetails] =
    useState(false);

  // Restaurant application rejection
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectingRestaurant, setRejectingRestaurant] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");

  // FSSAI rejection
  const [showFssaiRejectModal, setShowFssaiRejectModal] = useState(false);
  const [fssaiRejectReason, setFssaiRejectReason] = useState("");

  // FSSAI document preview
  const [fssaiDocumentUrl, setFssaiDocumentUrl] = useState("");
  const [fssaiDocumentType, setFssaiDocumentType] = useState("");
  const [fssaiDocumentName, setFssaiDocumentName] = useState("");
  const [loadingFssaiDocument, setLoadingFssaiDocument] = useState(false);
  const [fssaiDocumentError, setFssaiDocumentError] = useState("");

  // =========================
  // ADMIN SESSION
  // =========================

  const clearAdminSession = () => {
    localStorage.removeItem("adminToken");
    localStorage.removeItem("adminName");
    localStorage.removeItem("adminEmail");
    navigate("/admin/login", { replace: true });
  };

  const getAdminToken = () => localStorage.getItem("adminToken");

  const showSuccessMessage = (message) => {
    setSuccess(message);
    window.setTimeout(() => setSuccess(""), 4000);
  };

  const parseResponse = async (response) => {
    const responseText = await response.text();

    if (!responseText) return {};

    try {
      return JSON.parse(responseText);
    } catch {
      return { message: responseText };
    }
  };

  const handleApiError = (response, data, fallback) => {
    if (response.status === 401) {
      clearAdminSession();
      return;
    }

    if (response.status === 403) {
      throw new Error(
        "Access denied. You are not authorized to perform this action."
      );
    }

    if (!response.ok) {
      throw new Error(
        data?.message || data?.error || fallback
      );
    }
  };

  // =========================
  // LOAD RESTAURANTS
  // =========================

  const loadRestaurants = useCallback(async () => {
    const token = getAdminToken();

    if (!token) {
      navigate("/admin/login", { replace: true });
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/restaurants`,
        {
          method: "GET",
          cache: "no-store",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        }
      );

      const data = await parseResponse(response);

      if (response.status === 401) {
        clearAdminSession();
        return;
      }

      if (response.status === 403) {
        throw new Error(
          "Access denied. You are not authorized to manage restaurants."
        );
      }

      if (!response.ok) {
        throw new Error(
          data?.message ||
            data?.error ||
            "Unable to load restaurants."
        );
      }

      setRestaurants(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Error loading restaurants:", err);
      setError(err?.message || "Unable to load restaurants.");
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadRestaurants();
  }, [loadRestaurants]);

  // Revoke temporary document URLs when replaced or when the component closes.
  useEffect(() => {
    return () => {
      if (fssaiDocumentUrl) {
        URL.revokeObjectURL(fssaiDocumentUrl);
      }
    };
  }, [fssaiDocumentUrl]);

  // =========================
  // UPDATE RESTAURANT IN UI
  // =========================

  const updateRestaurantInState = (updatedRestaurant) => {
    if (!updatedRestaurant?.id) return;

    setRestaurants((previous) =>
      previous.map((item) =>
        item.id === updatedRestaurant.id
          ? { ...item, ...updatedRestaurant }
          : item
      )
    );

    setSelectedRestaurant((previous) =>
      previous?.id === updatedRestaurant.id
        ? { ...previous, ...updatedRestaurant }
        : previous
    );
  };

  // =========================
  // RESTAURANT APPROVAL ACTIONS
  // =========================

  const performAction = async (
    restaurantId,
    action,
    label,
    requestBody = null
  ) => {
    const token = getAdminToken();

    if (!token) {
      navigate("/admin/login", { replace: true });
      return;
    }

    setBusyId(restaurantId);
    setError("");
    setSuccess("");

    try {
      const headers = {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      };

      if (requestBody) {
        headers["Content-Type"] = "application/json";
      }

      const response = await fetch(
        `${API_BASE_URL}/api/admin/restaurants/${restaurantId}/${action}`,
        {
          method: "PATCH",
          headers,
          ...(requestBody
            ? { body: JSON.stringify(requestBody) }
            : {}),
        }
      );

      const data = await parseResponse(response);

      if (response.status === 401) {
        clearAdminSession();
        return;
      }

      if (response.status === 403) {
        throw new Error(
          "Access denied. You are not authorized to perform this action."
        );
      }

      if (!response.ok) {
        throw new Error(
          data?.message ||
            data?.error ||
            `Unable to complete ${label.toLowerCase()}.`
        );
      }

      setShowRejectModal(false);
      setRejectingRestaurant(null);
      setRejectionReason("");

      await loadRestaurants();
      showSuccessMessage(`${label} successful.`);
    } catch (err) {
      console.error(`Error performing ${action}:`, err);
      setError(err?.message || "Something went wrong.");
    } finally {
      setBusyId(null);
    }
  };

  // =========================
  // RESTAURANT REJECTION
  // =========================

  const openRejectModal = (restaurant) => {
    setError("");
    setSuccess("");
    setRejectingRestaurant(restaurant);
    setRejectionReason("");
    setShowRejectModal(true);
  };

  const closeRejectModal = () => {
    if (busyId !== null) return;

    setShowRejectModal(false);
    setRejectingRestaurant(null);
    setRejectionReason("");
  };

  const confirmRejection = () => {
    const reason = rejectionReason.trim();

    if (reason.length < 5) {
      setError("Rejection reason must contain at least 5 characters.");
      return;
    }

    if (reason.length > 1000) {
      setError("Rejection reason cannot exceed 1000 characters.");
      return;
    }

    if (!rejectingRestaurant?.id) {
      setError("Restaurant ID is missing.");
      return;
    }

    performAction(
      rejectingRestaurant.id,
      "reject",
      "Rejection",
      { reason }
    );
  };

  // =========================
  // VIEW RESTAURANT DETAILS
  // =========================

  const openViewModal = async (restaurant) => {
    const token = getAdminToken();

    if (!token) {
      navigate("/admin/login", { replace: true });
      return;
    }

    if (!restaurant?.id) {
      setError("Restaurant ID is missing.");
      return;
    }

    closeFssaiDocumentPreview();
    setError("");
    setSuccess("");
    setLoadingRestaurantDetails(true);
    setSelectedRestaurant(restaurant);
    setShowViewModal(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/restaurants/${restaurant.id}`,
        {
          method: "GET",
          cache: "no-store",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        }
      );

      const data = await parseResponse(response);

      if (response.status === 401) {
        setShowViewModal(false);
        setSelectedRestaurant(null);
        clearAdminSession();
        return;
      }

      if (response.status === 403) {
        throw new Error(
          "Access denied. You are not authorized to view restaurant details."
        );
      }

      if (response.status === 404) {
        throw new Error(
          data?.message || "Restaurant details were not found."
        );
      }

      if (!response.ok) {
        throw new Error(
          data?.message ||
            data?.error ||
            "Unable to load restaurant details."
        );
      }

      setSelectedRestaurant(data);

      setRestaurants((previous) =>
        previous.map((item) =>
          item.id === data.id ? { ...item, ...data } : item
        )
      );
    } catch (err) {
      console.error("Error loading restaurant details:", err);
      setError(err?.message || "Unable to load restaurant details.");
      setShowViewModal(false);
      setSelectedRestaurant(null);
    } finally {
      setLoadingRestaurantDetails(false);
    }
  };

  const closeViewModal = () => {
    closeFssaiDocumentPreview();
    setShowViewModal(false);
    setSelectedRestaurant(null);
    setLoadingRestaurantDetails(false);
    setShowFssaiRejectModal(false);
    setFssaiRejectReason("");
  };

  // =========================
  // FSSAI DOCUMENT PREVIEW
  // =========================

  const closeFssaiDocumentPreview = () => {
    setFssaiDocumentUrl((previous) => {
      if (previous) {
        URL.revokeObjectURL(previous);
      }
      return "";
    });

    setFssaiDocumentType("");
    setFssaiDocumentName("");
    setFssaiDocumentError("");
  };

  const getFssaiFilename = (restaurant) => {
    return (
      restaurant?.fssaiDocumentFilename ||
      `fssai-document-${restaurant?.id || "restaurant"}`
    );
  };

  const loadFssaiDocument = async (restaurant, download = false) => {
    const token = getAdminToken();

    if (!token) {
      navigate("/admin/login", { replace: true });
      return;
    }

    if (!restaurant?.id) {
      setFssaiDocumentError("Restaurant ID is missing.");
      return;
    }

    setLoadingFssaiDocument(true);
    setFssaiDocumentError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/restaurants/${restaurant.id}/fssai-document`,
        {
          method: "GET",
          cache: "no-store",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/pdf,image/jpeg,image/png,*/*",
          },
        }
      );

      if (response.status === 401) {
        clearAdminSession();
        return;
      }

      if (response.status === 403) {
        throw new Error(
          "You are not authorized to access this FSSAI document."
        );
      }

      if (response.status === 404) {
        throw new Error(
          "FSSAI document was not found. The owner may need to upload it again."
        );
      }

      if (!response.ok) {
        const data = await parseResponse(response);
        throw new Error(
          data?.message || "Unable to load the FSSAI document."
        );
      }

      const blob = await response.blob();

      if (!blob || blob.size === 0) {
        throw new Error("The uploaded FSSAI document is empty.");
      }

      const filename = getFssaiFilename(restaurant);
      const contentType = (
        blob.type ||
        response.headers.get("Content-Type") ||
        ""
      ).toLowerCase();

      let fileType = "";

      if (
        contentType.includes("pdf") ||
        filename.toLowerCase().endsWith(".pdf")
      ) {
        fileType = "pdf";
      } else if (
        contentType.includes("png") ||
        filename.toLowerCase().endsWith(".png")
      ) {
        fileType = "image";
      } else if (
        contentType.includes("jpeg") ||
        contentType.includes("jpg") ||
        filename.toLowerCase().endsWith(".jpg") ||
        filename.toLowerCase().endsWith(".jpeg")
      ) {
        fileType = "image";
      } else {
        throw new Error(
          "Unsupported document format. Only PDF, JPG and PNG are supported."
        );
      }

      const objectUrl = URL.createObjectURL(blob);

      if (download) {
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(objectUrl);
      } else {
        closeFssaiDocumentPreview();
        setFssaiDocumentUrl(objectUrl);
        setFssaiDocumentType(fileType);
        setFssaiDocumentName(filename);
      }
    } catch (err) {
      console.error("FSSAI document error:", err);
      setFssaiDocumentError(
        err?.message || "Unable to access FSSAI document."
      );
    } finally {
      setLoadingFssaiDocument(false);
    }
  };

  // =========================
  // FSSAI VERIFY
  // =========================

  const verifyFssai = async () => {
    const restaurantId = selectedRestaurant?.id;
    const token = getAdminToken();

    if (!restaurantId || !token) {
      if (!token) navigate("/admin/login", { replace: true });
      return;
    }

    if (!hasFssaiDocument) {
      setError("This restaurant has not uploaded an FSSAI document.");
      return;
    }

    if (
      String(selectedRestaurant.fssaiVerificationStatus || "PENDING")
        .toUpperCase() !== "PENDING"
    ) {
      setError("Only pending FSSAI documents can be verified.");
      return;
    }

    setBusyId(restaurantId);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/restaurants/${restaurantId}/fssai/verify`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        }
      );

      const data = await parseResponse(response);

      if (response.status === 401) {
        clearAdminSession();
        return;
      }

      if (response.status === 403) {
        throw new Error(
          "You are not authorized to verify FSSAI documents."
        );
      }

      if (!response.ok) {
        throw new Error(
          data?.message || data?.error || "Unable to verify FSSAI document."
        );
      }

      updateRestaurantInState(data);
      await loadRestaurants();

      // Keep the details modal showing the updated record.
      setSelectedRestaurant((previous) =>
        previous?.id === restaurantId
          ? { ...previous, ...data }
          : previous
      );

      showSuccessMessage(
        "FSSAI document verified successfully. Restaurant approval status was not changed."
      );
    } catch (err) {
      console.error("FSSAI verification error:", err);
      setError(err?.message || "Unable to verify FSSAI document.");
    } finally {
      setBusyId(null);
    }
  };

  // =========================
  // FSSAI REJECTION
  // =========================

  const openFssaiRejectModal = () => {
    setError("");
    setFssaiRejectReason("");
    setShowFssaiRejectModal(true);
  };

  const closeFssaiRejectModal = () => {
    if (busyId !== null) return;

    setShowFssaiRejectModal(false);
    setFssaiRejectReason("");
  };

  const confirmFssaiRejection = async () => {
    const reason = fssaiRejectReason.trim();
    const restaurantId = selectedRestaurant?.id;
    const token = getAdminToken();

    if (reason.length < 5) {
      setError("FSSAI rejection reason must contain at least 5 characters.");
      return;
    }

    if (reason.length > 1000) {
      setError("FSSAI rejection reason cannot exceed 1000 characters.");
      return;
    }

    if (!restaurantId || !token) {
      if (!token) navigate("/admin/login", { replace: true });
      return;
    }

    setBusyId(restaurantId);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/restaurants/${restaurantId}/fssai/reject`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ reason }),
        }
      );

      const data = await parseResponse(response);

      if (response.status === 401) {
        clearAdminSession();
        return;
      }

      if (response.status === 403) {
        throw new Error(
          "You are not authorized to reject FSSAI documents."
        );
      }

      if (!response.ok) {
        throw new Error(
          data?.message || data?.error || "Unable to reject FSSAI document."
        );
      }

      updateRestaurantInState(data);
      setShowFssaiRejectModal(false);
      setFssaiRejectReason("");

      await loadRestaurants();

      setSelectedRestaurant((previous) =>
        previous?.id === restaurantId
          ? { ...previous, ...data }
          : previous
      );

      showSuccessMessage(
        "FSSAI document rejected. The restaurant application status was not changed."
      );
    } catch (err) {
      console.error("FSSAI rejection error:", err);
      setError(err?.message || "Unable to reject FSSAI document.");
    } finally {
      setBusyId(null);
    }
  };

  // =========================
  // SEARCH AND FILTER
  // =========================

  const filteredRestaurants = restaurants.filter((restaurant) => {
    const searchText = search.trim().toLowerCase();

    const searchableValues = [
      restaurant.restaurantName,
      restaurant.name,
      restaurant.email,
      restaurant.restaurantEmail,
      restaurant.ownerEmail,
      restaurant.ownerName,
      restaurant.ownerPhone,
      restaurant.phone,
      restaurant.phoneNumber,
      restaurant.restaurantPhone,
      restaurant.cuisine,
      restaurant.cuisineType,
      restaurant.address,
      restaurant.restaurantAddress,
      restaurant.fullAddress,
      restaurant.addressLine,
      restaurant.ownerAddress,
      restaurant.ownerCity,
      restaurant.ownerState,
      restaurant.ownerPincode,
      restaurant.city,
      restaurant.state,
      restaurant.pincode,
      restaurant.fssaiLicenseNumber,
      restaurant.fssaiVerificationReason,
      restaurant.rejectionReason,
      restaurant.restaurantCategory,
    ];

    const matchesSearch =
      !searchText ||
      searchableValues.some((value) =>
        String(value || "").toLowerCase().includes(searchText)
      );

    const matchesFilter =
      filter === "ALL" || restaurant.approvalStatus === filter;

    return matchesSearch && matchesFilter;
  });

  // =========================
  // STATUS HELPERS
  // =========================

  const getStatusStyle = (status, active) => {
    if (status === "PENDING") {
      return { background: "#fff3cd", color: "#856404" };
    }

    if (status === "REJECTED") {
      return { background: "#f8d7da", color: "#842029" };
    }

    if (!active) {
      return { background: "#e9ecef", color: "#495057" };
    }

    return { background: "#d1e7dd", color: "#0f5132" };
  };

  const getStatusLabel = (restaurant) => {
    if (restaurant.approvalStatus !== "APPROVED") {
      return restaurant.approvalStatus || "UNKNOWN";
    }

    return restaurant.active ? "ACTIVE" : "INACTIVE";
  };

  const getTierStyle = (category) => {
    const styles = {
      NEW: { background: "#e8f0fe", color: "#174ea6" },
      STANDARD: { background: "#fff3cd", color: "#856404" },
      PREMIUM: { background: "#f1e4ff", color: "#641bc2" },
    };

    return styles[category] || styles.NEW;
  };

  const getCommission = (restaurant) => {
    if (restaurant?.approvalStatus !== "APPROVED") return "—";

    const rate = Number(restaurant.commissionRate);

    return Number.isFinite(rate) ? `${rate.toFixed(2)}%` : "—";
  };

  const getProgress = (restaurant) => {
    if (restaurant?.approvalStatus !== "APPROVED") return 0;

    const progress = Number(restaurant.premiumProgressPercent ?? 0);

    if (!Number.isFinite(progress)) return 0;

    return Math.min(100, Math.max(0, progress));
  };

  const getDaysSinceApproval = (restaurant) => {
    if (restaurant?.approvalStatus !== "APPROVED") return "—";
    return `${restaurant.daysSinceApproval ?? 0} days`;
  };

  const getCompletedOrders = (restaurant) => {
    if (restaurant?.approvalStatus !== "APPROVED") return "—";
    return restaurant.completedOrders ?? 0;
  };

  // =========================
  // GENERIC VALUE HELPERS
  // =========================

  const getValue = (restaurant, possibleNames, fallback = "—") => {
    if (!restaurant) return fallback;

    for (const name of possibleNames) {
      const value = restaurant[name];

      if (value !== undefined && value !== null && value !== "") {
        return value;
      }
    }

    return fallback;
  };

  const formatDate = (value) => {
    if (!value) return "—";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? String(value)
      : date.toLocaleString();
  };

  const formatFieldName = (fieldName) =>
    fieldName
      .replace(/([A-Z])/g, " $1")
      .replace(/_/g, " ")
      .replace(/^./, (char) => char.toUpperCase());

  const formatFieldValue = (value) => {
    if (value === null || value === undefined || value === "") return "—";
    if (typeof value === "boolean") return value ? "Yes" : "No";
    if (typeof value === "object") return JSON.stringify(value, null, 2);
    return String(value);
  };

  const getRating = (restaurant) => {
    const rating = getValue(
      restaurant,
      ["rating", "averageRating", "restaurantRating"],
      0
    );

    const numericRating = Number(rating);

    if (Number.isNaN(numericRating)) return 0;

    return Math.min(5, Math.max(0, numericRating));
  };

  const renderStars = (rating) => {
    const rounded = Math.round(rating);

    return (
      <div style={{ fontSize: "25px", letterSpacing: "2px", color: "#f5a623" }}>
        {[1, 2, 3, 4, 5].map((star) => (
          <span key={star}>{star <= rounded ? "★" : "☆"}</span>
        ))}
      </div>
    );
  };

  const getOpenStatus = (restaurant) => {
    const value = getValue(
      restaurant,
      ["isOpen", "open", "currentlyOpen", "restaurantOpen"],
      null
    );

    if (value === null) return null;
    if (typeof value === "boolean") return value;

    const normalized = String(value).toLowerCase().trim();

    if (["true", "open", "opened", "yes", "1"].includes(normalized)) {
      return true;
    }

    if (["false", "closed", "close", "no", "0"].includes(normalized)) {
      return false;
    }

    return null;
  };

  // =========================
  // SELECTED RESTAURANT DETAILS
  // =========================

  const openingTime = selectedRestaurant
    ? getValue(selectedRestaurant, [
        "openingTime",
        "openTime",
        "opensAt",
        "openingHoursStart",
      ])
    : "—";

  const closingTime = selectedRestaurant
    ? getValue(selectedRestaurant, [
        "closingTime",
        "closeTime",
        "closesAt",
        "closingHoursEnd",
      ])
    : "—";

  const openingHours = selectedRestaurant
    ? getValue(
        selectedRestaurant,
        ["openingHours", "businessHours", "restaurantHours"],
        null
      )
    : null;

  const resolvedOpeningHours =
    openingHours ||
    (openingTime !== "—" && closingTime !== "—"
      ? `${openingTime} - ${closingTime}`
      : "—");

  const currentOpenStatus = selectedRestaurant
    ? getOpenStatus(selectedRestaurant)
    : null;

  const restaurantImage = selectedRestaurant
    ? getValue(
        selectedRestaurant,
        [
          "imageUrl",
          "restaurantImageUrl",
          "restaurantImage",
          "image",
          "photoUrl",
          "imageURL",
        ],
        null
      )
    : null;

  const resolvedRestaurantImage = getImageSrc(restaurantImage);

  const restaurantAddress = selectedRestaurant
    ? getValue(
        selectedRestaurant,
        [
          "address",
          "restaurantAddress",
          "fullAddress",
          "addressLine",
          "restaurantAddressLine",
        ],
        null
      )
    : null;

  const ownerAddress = selectedRestaurant
    ? getValue(
        selectedRestaurant,
        ["ownerAddress", "ownerFullAddress", "ownerAddressLine"],
        null
      )
    : null;

  const restaurantCity = selectedRestaurant
    ? getValue(selectedRestaurant, ["city", "restaurantCity", "ownerCity"], null)
    : null;

  const restaurantState = selectedRestaurant
    ? getValue(selectedRestaurant, ["state", "restaurantState", "ownerState"], null)
    : null;

  const restaurantPincode = selectedRestaurant
    ? getValue(
        selectedRestaurant,
        [
          "pincode",
          "pinCode",
          "postalCode",
          "restaurantPincode",
          "ownerPincode",
        ],
        null
      )
    : null;

  const addressParts = [
    restaurantCity,
    restaurantState,
    restaurantPincode,
  ].filter((value) => value !== undefined && value !== null && value !== "");

  const completeAddress =
    restaurantAddress ||
    ownerAddress ||
    (addressParts.length > 0 ? addressParts.join(", ") : "—");

  const deliveryTime = selectedRestaurant
    ? getValue(selectedRestaurant, [
        "estimatedDeliveryTime",
        "estimatedDeliveryTimeMinutes",
        "deliveryTime",
        "deliveryTimeMinutes",
      ])
    : "—";

  const deliveryCharge = selectedRestaurant
    ? getValue(selectedRestaurant, [
        "deliveryCharge",
        "deliveryFee",
        "deliveryCharges",
      ])
    : "—";

  const freeDelivery = selectedRestaurant
    ? getValue(
        selectedRestaurant,
        ["freeDelivery", "offerFreeDelivery", "isFreeDelivery"],
        null
      )
    : null;

  const description = selectedRestaurant
    ? getValue(
        selectedRestaurant,
        ["description", "restaurantDescription", "about"]
      )
    : "—";

  const restaurantEmail = selectedRestaurant
    ? getValue(selectedRestaurant, ["email", "restaurantEmail", "ownerEmail"])
    : "—";

  const restaurantPhone = selectedRestaurant
    ? getValue(
        selectedRestaurant,
        ["phone", "phoneNumber", "restaurantPhone", "ownerPhone"]
      )
    : "—";

  const cuisine = selectedRestaurant
    ? getValue(selectedRestaurant, ["cuisine", "cuisineType"])
    : "—";

  // =========================
  // FSSAI INFORMATION
  // =========================

  const fssaiLicenseNumber = selectedRestaurant
    ? getValue(selectedRestaurant, ["fssaiLicenseNumber"])
    : "—";

  const fssaiValidFrom = selectedRestaurant
    ? getValue(selectedRestaurant, ["fssaiValidFrom"])
    : "—";

  const fssaiValidUntil = selectedRestaurant
    ? getValue(selectedRestaurant, ["fssaiValidUntil"])
    : "—";

  const fssaiVerificationStatus = selectedRestaurant
    ? getValue(selectedRestaurant, ["fssaiVerificationStatus"], "PENDING")
    : "—";

  const fssaiVerificationReason = selectedRestaurant
    ? getValue(selectedRestaurant, ["fssaiVerificationReason"], "")
    : "";

  const hasFssaiDocument = Boolean(
    selectedRestaurant?.fssaiDocumentUploaded === true ||
      (
        typeof selectedRestaurant?.fssaiDocumentFilename === "string" &&
        selectedRestaurant.fssaiDocumentFilename.trim() !== ""
      )
  );

  const isFssaiPending =
    String(fssaiVerificationStatus).toUpperCase() === "PENDING";

  const getFssaiStatusStyle = (status) => {
    const normalized = String(status || "").toUpperCase();

    if (normalized === "VERIFIED" || normalized === "APPROVED") {
      return { background: "#d1e7dd", color: "#0f5132" };
    }

    if (normalized === "REJECTED" || normalized === "INVALID") {
      return { background: "#f8d7da", color: "#842029" };
    }

    return { background: "#fff3cd", color: "#856404" };
  };

  // =========================
  // ADDITIONAL BACKEND FIELDS
  // =========================

  const knownFields = [
    "id",
    "restaurantName",
    "name",
    "email",
    "restaurantEmail",
    "ownerEmail",
    "phone",
    "phoneNumber",
    "restaurantPhone",
    "ownerPhone",
    "address",
    "restaurantAddress",
    "fullAddress",
    "addressLine",
    "restaurantAddressLine",
    "ownerAddress",
    "ownerFullAddress",
    "ownerAddressLine",
    "city",
    "restaurantCity",
    "ownerCity",
    "state",
    "restaurantState",
    "ownerState",
    "pincode",
    "pinCode",
    "postalCode",
    "restaurantPincode",
    "ownerPincode",
    "cuisine",
    "cuisineType",
    "description",
    "restaurantDescription",
    "about",
    "imageUrl",
    "restaurantImageUrl",
    "restaurantImage",
    "image",
    "photoUrl",
    "imageURL",
    "estimatedDeliveryTime",
    "estimatedDeliveryTimeMinutes",
    "deliveryTime",
    "deliveryTimeMinutes",
    "deliveryCharge",
    "deliveryFee",
    "deliveryCharges",
    "freeDelivery",
    "offerFreeDelivery",
    "isFreeDelivery",
    "rating",
    "averageRating",
    "restaurantRating",
    "approvalStatus",
    "active",
    "openingTime",
    "openTime",
    "opensAt",
    "openingHoursStart",
    "closingTime",
    "closeTime",
    "closesAt",
    "closingHoursEnd",
    "openingHours",
    "businessHours",
    "restaurantHours",
    "isOpen",
    "open",
    "currentlyOpen",
    "restaurantOpen",
    "fssaiLicenseNumber",
    "fssaiValidFrom",
    "fssaiValidUntil",
    "fssaiVerificationStatus",
    "fssaiVerificationReason",
    "fssaiDocumentUploaded",
    "fssaiDocumentFilename",
    "rejectionReason",
    "restaurantCategory",
    "commissionRate",
    "registeredAt",
    "approvedAt",
    "categoryUpdatedAt",
    "daysSinceApproval",
    "completedOrders",
    "ordersRemainingForPremium",
    "premiumProgressPercent",
  ];

  const additionalFields = selectedRestaurant
    ? Object.entries(selectedRestaurant).filter(
        ([key]) => !knownFields.includes(key)
      )
    : [];

  // =========================
  // STATISTICS
  // =========================

  const totalRestaurants = restaurants.length;

  const pendingRestaurants = restaurants.filter(
    (restaurant) => restaurant.approvalStatus === "PENDING"
  ).length;

  const approvedRestaurants = restaurants.filter(
    (restaurant) => restaurant.approvalStatus === "APPROVED"
  ).length;

  const rejectedRestaurants = restaurants.filter(
    (restaurant) => restaurant.approvalStatus === "REJECTED"
  ).length;

  // =========================
  // UI
  // =========================

  return (
    <div
      className="admin-restaurants-responsive"
      style={{ minHeight: "100vh", background: "#f8f5ff" }}
    >
      <style>{`
        .admin-restaurants-responsive {
          width: 100%;
          max-width: 100%;
          overflow-x: hidden;
        }

        .admin-restaurants-responsive nav {
          min-width: 0;
          flex-wrap: wrap;
          gap: 10px;
        }

        .admin-restaurants-responsive input,
        .admin-restaurants-responsive select,
        .admin-restaurants-responsive textarea {
          min-width: 0;
          max-width: 100%;
        }

        .admin-restaurants-responsive .table-responsive {
          width: 100%;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }

        .admin-restaurants-responsive .table-responsive table {
          min-width: 1450px;
        }

        .admin-restaurants-responsive .action-buttons {
          min-width: 160px;
        }

        .admin-restaurants-responsive .modal-content {
          border: none;
          border-radius: 16px;
          overflow: hidden;
        }

        .admin-restaurants-responsive .information-card {
          border: 1px solid #e9ddff;
          border-radius: 14px;
          background: #fff;
          height: 100%;
        }

        .admin-restaurants-responsive .information-card-header {
          background: #f4edff;
          border-bottom: 1px solid #e9ddff;
          padding: 14px 16px;
        }

        .admin-restaurants-responsive .information-card-body {
          padding: 18px;
        }

        .admin-restaurants-responsive .field-label {
          font-size: .78rem;
          color: #6c757d;
          font-weight: 700;
          margin-bottom: 4px;
        }

        .admin-restaurants-responsive .field-value {
          color: #351078;
          font-weight: 600;
          word-break: break-word;
          white-space: pre-wrap;
        }

        .admin-restaurants-responsive .restaurant-image-wrapper {
          width: 100%;
          min-height: 180px;
          max-height: 320px;
          border: 1px solid #e9ddff;
          border-radius: 12px;
          background: #f8f5ff;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }

        .admin-restaurants-responsive .restaurant-image {
          width: 100%;
          height: 300px;
          max-width: 100%;
          object-fit: contain;
          border-radius: 10px;
          display: block;
        }

        .admin-restaurants-responsive .address-box {
          border: 1px solid #e9ddff;
          background: #faf8ff;
          border-radius: 12px;
          padding: 14px 16px;
        }

        .admin-restaurants-responsive .address-main {
          color: #351078;
          font-weight: 600;
          line-height: 1.7;
          white-space: pre-wrap;
          word-break: break-word;
        }

        .admin-restaurants-responsive .rating-box,
        .admin-restaurants-responsive .status-box {
          border: 1px solid #e9ddff;
          border-radius: 14px;
          background: #fff;
          padding: 18px;
        }

        .admin-restaurants-responsive .complete-details {
          border: 1px solid #e9ddff;
          border-radius: 14px;
          overflow: hidden;
          background: #fff;
        }

        .admin-restaurants-responsive .complete-details-row {
          display: grid;
          grid-template-columns: 260px minmax(0, 1fr);
          gap: 20px;
          padding: 14px 16px;
          border-bottom: 1px solid #eee7f8;
        }

        .admin-restaurants-responsive .complete-details-row:last-child {
          border-bottom: none;
        }

        .admin-restaurants-responsive .complete-details-key {
          color: #6c757d;
          font-weight: 700;
          word-break: break-word;
        }

        .admin-restaurants-responsive .complete-details-value {
          color: #351078;
          font-weight: 600;
          word-break: break-word;
          white-space: pre-wrap;
        }

        .admin-restaurants-responsive .opening-status {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-weight: 700;
        }

        .admin-restaurants-responsive .opening-dot {
          width: 10px;
          height: 10px;
          border-radius: 50%;
          display: inline-block;
        }

        .analytics-button {
          background: #641bc2 !important;
          border: none;
        }

        .analytics-button:hover {
          background: #4f149c !important;
        }

        .fssai-preview {
          width: 100%;
          height: 65vh;
          min-height: 350px;
          border: 1px solid #e9ddff;
          border-radius: 10px;
          background: #f8f5ff;
        }

        .fssai-preview-image {
          max-width: 100%;
          max-height: 65vh;
          object-fit: contain;
          display: block;
          margin: auto;
        }

        @media (max-width: 767.98px) {
          .admin-restaurants-responsive nav {
            padding-top: 12px;
            padding-bottom: 12px;
          }

          .admin-restaurants-responsive nav .navbar-brand {
            font-size: 1rem;
          }

          .admin-restaurants-responsive nav button {
            padding: 7px 11px;
            font-size: .875rem;
          }

          .admin-restaurants-responsive > .container-fluid {
            padding: 16px !important;
          }

          .admin-restaurants-responsive h3 {
            font-size: 1.5rem;
          }

          .admin-restaurants-responsive .complete-details-row {
            grid-template-columns: 1fr;
            gap: 5px;
          }

          .admin-restaurants-responsive .restaurant-image {
            height: 240px;
          }
        }

        @media (max-width: 575.98px) {
          .admin-restaurants-responsive nav {
            padding-left: 12px !important;
            padding-right: 12px !important;
          }

          .admin-restaurants-responsive nav .navbar-brand {
            font-size: .95rem;
          }

          .admin-restaurants-responsive nav button {
            padding: 6px 9px;
            font-size: .8rem;
          }

          .admin-restaurants-responsive > .container-fluid {
            padding: 12px !important;
          }

          .admin-restaurants-responsive h3 {
            font-size: 1.3rem;
          }

          .admin-restaurants-responsive .card-body {
            padding: 14px !important;
          }

          .admin-restaurants-responsive .restaurant-image {
            height: 200px;
          }
        }

        @media (max-width: 360px) {
          .admin-restaurants-responsive > .container-fluid {
            padding: 9px !important;
          }

          .admin-restaurants-responsive .card-body {
            padding: 11px !important;
          }

          .admin-restaurants-responsive h3 {
            font-size: 1.2rem;
          }
        }
      `}</style>

      {/* NAVBAR */}

      <nav
        className="navbar navbar-dark px-3 px-md-4"
        style={{ background: "#351078" }}
      >
        <span className="navbar-brand fw-bold">
          <span style={{ color: "#ff8a00" }}>♨</span> Food Xpress Admin
        </span>

        <button
          type="button"
          className="btn btn-light"
          onClick={() => navigate("/admin/dashboard")}
        >
          Back to Dashboard
        </button>
      </nav>

      <div className="container-fluid p-3 p-md-4">
        {/* PAGE HEADER */}

        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div>
            <h3 className="fw-bold mb-1" style={{ color: "#351078" }}>
              Manage Restaurants
            </h3>

            <p className="text-muted mb-0">
              Review applications and monitor automatic restaurant commission tiers.
            </p>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <button
              type="button"
              className="btn text-white analytics-button"
              onClick={() => navigate("/admin/restaurants/analytics")}
            >
              📊 View Analytics
            </button>

            <button
              type="button"
              className="btn text-white"
              style={{ background: "#641bc2" }}
              onClick={loadRestaurants}
              disabled={loading}
            >
              {loading ? "Refreshing..." : "Refresh"}
            </button>
          </div>
        </div>

        {/* STATISTICS */}

        <div className="row g-3 mb-4">
          {[
            { label: "Total Restaurants", value: totalRestaurants },
            { label: "Pending Approvals", value: pendingRestaurants },
            { label: "Approved", value: approvedRestaurants },
            { label: "Rejected", value: rejectedRestaurants },
          ].map((item) => (
            <div className="col-6 col-lg-3" key={item.label}>
              <div className="card border-0 shadow-sm h-100">
                <div className="card-body">
                  <p className="text-muted small mb-2">{item.label}</p>
                  <h3 className="fw-bold mb-0" style={{ color: "#641bc2" }}>
                    {item.value}
                  </h3>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* ERROR */}

        {error && (
          <div className="alert alert-danger">
            <strong>Error: </strong>
            {error}
            <button
              type="button"
              className="btn-close float-end"
              onClick={() => setError("")}
            />
          </div>
        )}

        {/* SUCCESS */}

        {success && (
          <div className="alert alert-success">
            {success}
            <button
              type="button"
              className="btn-close float-end"
              onClick={() => setSuccess("")}
            />
          </div>
        )}

        {/* SEARCH AND FILTER */}

        <div className="card border-0 shadow-sm mb-4">
          <div className="card-body">
            <div className="row g-3">
              <div className="col-md-8">
                <label htmlFor="restaurantSearch" className="form-label fw-semibold">
                  Search Restaurants
                </label>

                <input
                  id="restaurantSearch"
                  type="text"
                  className="form-control"
                  placeholder="Search restaurant, cuisine, owner, email or phone..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>

              <div className="col-md-4">
                <label htmlFor="restaurantFilter" className="form-label fw-semibold">
                  Filter by Status
                </label>

                <select
                  id="restaurantFilter"
                  className="form-select"
                  value={filter}
                  onChange={(event) => setFilter(event.target.value)}
                >
                  <option value="ALL">All Restaurants</option>
                  <option value="PENDING">Pending</option>
                  <option value="APPROVED">Approved</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* RESTAURANTS TABLE */}

        <div className="card border-0 shadow-sm">
          <div className="card-header bg-white py-3">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
              <h5 className="mb-0" style={{ color: "#351078" }}>
                Restaurant Applications ({filteredRestaurants.length})
              </h5>

              <small className="text-muted">
                Showing {filteredRestaurants.length} of {restaurants.length}
              </small>
            </div>
          </div>

          <div className="card-body p-0">
            {loading ? (
              <div className="text-center p-5">
                <div className="spinner-border" style={{ color: "#641bc2" }} />
                <p className="text-muted mt-3 mb-0">Loading restaurants...</p>
              </div>
            ) : filteredRestaurants.length === 0 ? (
              <div className="text-center text-muted p-5">
                <div style={{ fontSize: "42px" }}>🏪</div>
                <h5 className="fw-bold">No restaurants found</h5>
                <p className="mb-0">
                  No restaurants match your current search or filter.
                </p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead style={{ background: "#f4edff" }}>
                    <tr>
                      <th className="ps-3">Restaurant</th>
                      <th>Owner Details</th>
                      <th>Cuisine</th>
                      <th>Tier</th>
                      <th>Commission</th>
                      <th>Approval Days</th>
                      <th>Completed Orders</th>
                      <th>Premium Progress</th>
                      <th>Status</th>
                      <th className="text-center">View</th>
                      <th className="text-center">Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredRestaurants.map((restaurant) => (
                      <tr key={restaurant.id}>
                        <td className="ps-3">
                          <div className="fw-semibold">
                            {restaurant.restaurantName || restaurant.name || "—"}
                          </div>
                          <small className="text-muted">ID: {restaurant.id}</small>
                        </td>

                        <td>
                          <div>{restaurant.ownerName || "—"}</div>
                          <small className="text-muted">
                            {restaurant.ownerEmail || restaurant.email || "—"}
                          </small>
                          <br />
                          <small className="text-muted">
                            {restaurant.ownerPhone || restaurant.phone || "—"}
                          </small>
                        </td>

                        <td>{restaurant.cuisine || restaurant.cuisineType || "—"}</td>

                        <td>
                          {restaurant.approvalStatus === "APPROVED" ? (
                            <span
                              className="badge rounded-pill px-3 py-2"
                              style={getTierStyle(restaurant.restaurantCategory)}
                            >
                              {restaurant.restaurantCategory || "NEW"}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>

                        <td>
                          <span className="fw-bold" style={{ color: "#641bc2" }}>
                            {getCommission(restaurant)}
                          </span>
                        </td>

                        <td>{getDaysSinceApproval(restaurant)}</td>
                        <td>{getCompletedOrders(restaurant)}</td>

                        <td style={{ minWidth: "170px" }}>
                          {restaurant.approvalStatus === "APPROVED" ? (
                            <>
                              <div className="d-flex justify-content-between small mb-1">
                                <span>Premium</span>
                                <strong>{getProgress(restaurant).toFixed(1)}%</strong>
                              </div>

                              <div
                                className="progress"
                                role="progressbar"
                                aria-valuenow={getProgress(restaurant)}
                                aria-valuemin="0"
                                aria-valuemax="100"
                                style={{ height: "9px" }}
                              >
                                <div
                                  className="progress-bar"
                                  style={{
                                    width: `${getProgress(restaurant)}%`,
                                    background: "#641bc2",
                                  }}
                                />
                              </div>

                              <small className="text-muted">
                                {restaurant.ordersRemainingForPremium ?? 200} orders remaining
                              </small>
                            </>
                          ) : (
                            "—"
                          )}
                        </td>

                        <td>
                          <span
                            className="badge rounded-pill px-3 py-2"
                            style={getStatusStyle(
                              restaurant.approvalStatus,
                              restaurant.active
                            )}
                          >
                            {getStatusLabel(restaurant)}
                          </span>

                          {restaurant.approvalStatus === "REJECTED" &&
                            restaurant.rejectionReason && (
                              <div
                                className="small text-danger mt-1"
                                style={{ maxWidth: "180px" }}
                              >
                                {restaurant.rejectionReason}
                              </div>
                            )}
                        </td>

                        <td className="text-center">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => openViewModal(restaurant)}
                            disabled={loadingRestaurantDetails}
                          >
                            {loadingRestaurantDetails &&
                            selectedRestaurant?.id === restaurant.id
                              ? "Loading..."
                              : "View"}
                          </button>
                        </td>

                        <td>
                          <div className="d-flex flex-wrap justify-content-center gap-2 action-buttons">
                            {restaurant.approvalStatus === "PENDING" && (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-success"
                                  disabled={busyId === restaurant.id}
                                  onClick={() =>
                                    performAction(
                                      restaurant.id,
                                      "approve",
                                      "Approval"
                                    )
                                  }
                                >
                                  {busyId === restaurant.id ? "Updating..." : "Approve"}
                                </button>

                                <button
                                  type="button"
                                  className="btn btn-sm btn-danger"
                                  disabled={busyId === restaurant.id}
                                  onClick={() => openRejectModal(restaurant)}
                                >
                                  Reject
                                </button>
                              </>
                            )}

                            {restaurant.approvalStatus === "APPROVED" &&
                              restaurant.active && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-warning"
                                  disabled={busyId === restaurant.id}
                                  onClick={() =>
                                    performAction(
                                      restaurant.id,
                                      "deactivate",
                                      "Deactivation"
                                    )
                                  }
                                >
                                  {busyId === restaurant.id ? "Updating..." : "Deactivate"}
                                </button>
                              )}

                            {restaurant.approvalStatus === "APPROVED" &&
                              !restaurant.active && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-success"
                                  disabled={busyId === restaurant.id}
                                  onClick={() =>
                                    performAction(
                                      restaurant.id,
                                      "activate",
                                      "Activation"
                                    )
                                  }
                                >
                                  {busyId === restaurant.id ? "Updating..." : "Activate"}
                                </button>
                              )}

                            {restaurant.approvalStatus === "REJECTED" && (
                              <span className="text-danger small fw-semibold">
                                Application Rejected
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* RESTAURANT DETAILS MODAL */}

      {showViewModal && selectedRestaurant && (
        <div
          className="modal d-block"
          tabIndex="-1"
          role="dialog"
          aria-modal="true"
          style={{ backgroundColor: "rgba(0, 0, 0, 0.65)", zIndex: 1055 }}
          onClick={closeViewModal}
        >
          <div
            className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-content">
              <div
                className="modal-header text-white"
                style={{ background: "#351078" }}
              >
                <div>
                  <h4 className="modal-title mb-1">Restaurant Details</h4>
                  <small>
                    {loadingRestaurantDetails
                      ? "Loading latest restaurant information..."
                      : "Complete restaurant information"}
                  </small>
                </div>

                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={closeViewModal}
                />
              </div>

              <div className="modal-body p-3 p-md-4">
                {loadingRestaurantDetails ? (
                  <div className="text-center py-5">
                    <div className="spinner-border" style={{ color: "#641bc2" }} />
                    <p className="text-muted mt-3">
                      Loading latest restaurant details...
                    </p>
                  </div>
                ) : (
                  <>
                    {/* BASIC INFORMATION */}

                    <div className="information-card mb-4">
                      <div className="information-card-header">
                        <h5 className="fw-bold mb-0" style={{ color: "#351078" }}>
                          Basic Information
                        </h5>
                      </div>

                      <div className="information-card-body">
                        <div className="row g-4">
                          <div className="col-md-6">
                            <div className="field-label">Restaurant Name</div>
                            <div className="field-value fs-5">
                              {getValue(selectedRestaurant, ["restaurantName", "name"])}
                            </div>
                          </div>

                          <div className="col-md-6">
                            <div className="field-label">Email Address</div>
                            <div className="field-value">{restaurantEmail}</div>
                            <small className="text-muted">Email cannot be changed.</small>
                          </div>

                          <div className="col-md-6">
                            <div className="field-label">Phone Number</div>
                            <div className="field-value">{restaurantPhone}</div>
                          </div>

                          <div className="col-12">
                            <div className="field-label">Restaurant Address</div>
                            <div className="address-box">
                              <div className="address-main">{completeAddress}</div>
                            </div>
                          </div>

                          <div className="col-md-4">
                            <div className="field-label">City</div>
                            <div className="field-value">{restaurantCity || "—"}</div>
                          </div>

                          <div className="col-md-4">
                            <div className="field-label">State</div>
                            <div className="field-value">{restaurantState || "—"}</div>
                          </div>

                          <div className="col-md-4">
                            <div className="field-label">Pincode</div>
                            <div className="field-value">{restaurantPincode || "—"}</div>
                          </div>

                          <div className="col-md-6">
                            <div className="field-label">Cuisine Type</div>
                            <div className="field-value">{cuisine}</div>
                          </div>

                          <div className="col-12">
                            <div className="field-label">Restaurant Description</div>
                            <div className="field-value">{description}</div>
                          </div>

                          <div className="col-12">
                            <div className="field-label mb-2">Restaurant Image</div>

                            {resolvedRestaurantImage ? (
                              <div className="restaurant-image-wrapper">
                                <img
                                  src={resolvedRestaurantImage}
                                  alt={selectedRestaurant.restaurantName || "Restaurant"}
                                  className="restaurant-image"
                                  onError={(event) => {
                                    event.currentTarget.style.display = "none";
                                  }}
                                />
                              </div>
                            ) : (
                              <div className="text-muted">
                                No restaurant image available.
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* AUTOMATIC COMMISSION TIER */}

                    {selectedRestaurant.approvalStatus === "APPROVED" && (
                      <div className="information-card mb-4">
                        <div className="information-card-header">
                          <h5 className="fw-bold mb-0" style={{ color: "#351078" }}>
                            Automatic Commission Tier
                          </h5>
                        </div>

                        <div className="information-card-body">
                          <div className="row g-4">
                            <div className="col-md-4">
                              <div className="field-label">Current Tier</div>
                              <span
                                className="badge rounded-pill px-3 py-2"
                                style={getTierStyle(selectedRestaurant.restaurantCategory)}
                              >
                                {selectedRestaurant.restaurantCategory || "NEW"}
                              </span>
                            </div>

                            <div className="col-md-4">
                              <div className="field-label">Commission Rate</div>
                              <div className="field-value fs-4">
                                {getCommission(selectedRestaurant)}
                              </div>
                            </div>

                            <div className="col-md-4">
                              <div className="field-label">Days Since Approval</div>
                              <div className="field-value fs-4">
                                {selectedRestaurant.daysSinceApproval ?? 0} days
                              </div>
                            </div>

                            <div className="col-md-6">
                              <div className="field-label">Completed Orders</div>
                              <div className="field-value fs-4">
                                {selectedRestaurant.completedOrders ?? 0}
                              </div>
                            </div>

                            <div className="col-md-6">
                              <div className="field-label">Approval Date</div>
                              <div className="field-value">
                                {formatDate(selectedRestaurant.approvedAt)}
                              </div>
                            </div>

                            <div className="col-12">
                              <div className="d-flex justify-content-between mb-2">
                                <strong>Progress towards PREMIUM</strong>
                                <strong>
                                  {getProgress(selectedRestaurant).toFixed(1)}%
                                </strong>
                              </div>

                              <div className="progress" style={{ height: "12px" }}>
                                <div
                                  className="progress-bar"
                                  role="progressbar"
                                  aria-valuenow={getProgress(selectedRestaurant)}
                                  aria-valuemin="0"
                                  aria-valuemax="100"
                                  style={{
                                    width: `${getProgress(selectedRestaurant)}%`,
                                    background: "#641bc2",
                                  }}
                                />
                              </div>

                              <small className="text-muted d-block mt-2">
                                {selectedRestaurant.ordersRemainingForPremium ?? 200}{" "}
                                completed orders remaining for PREMIUM.
                              </small>
                            </div>

                            <div className="col-12">
                              <div className="alert alert-info mb-0">
                                <strong>Automatic tier rules:</strong>
                                <ul className="mb-0 mt-2">
                                  <li>NEW: 12% commission during the first 90 days.</li>
                                  <li>STANDARD: 18% commission after 90 days.</li>
                                  <li>PREMIUM: 20% commission after 200 completed orders.</li>
                                  <li>
                                    PREMIUM takes priority if 200 completed orders are
                                    reached before 90 days.
                                  </li>
                                </ul>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* RESTAURANT APPLICATION REJECTION */}

                    {selectedRestaurant.approvalStatus === "REJECTED" && (
                      <div className="alert alert-danger mb-4">
                        <h5 className="fw-bold">Restaurant Application Rejected</h5>
                        <div className="fw-semibold mb-2">
                          Restaurant Application Rejection Reason:
                        </div>
                        <p className="mb-0" style={{ whiteSpace: "pre-wrap" }}>
                          {selectedRestaurant.rejectionReason ||
                            "No rejection reason was provided."}
                        </p>
                      </div>
                    )}

                    {selectedRestaurant.approvalStatus === "PENDING" && (
                      <div className="alert alert-warning mb-4">
                        <strong>Application Pending:</strong>{" "}
                        This restaurant has not yet been approved. Commission tier
                        tracking begins when the application is approved.
                      </div>
                    )}

                    {/* DELIVERY INFORMATION */}

                    <div className="information-card mb-4">
                      <div className="information-card-header">
                        <h5 className="fw-bold mb-0" style={{ color: "#351078" }}>
                          Delivery Information
                        </h5>
                      </div>

                      <div className="information-card-body">
                        <div className="row g-4">
                          <div className="col-md-4">
                            <div className="field-label">Estimated Delivery Time</div>
                            <div className="field-value fs-5">
                              {deliveryTime !== "—" ? `${deliveryTime} minutes` : "—"}
                            </div>
                          </div>

                          <div className="col-md-4">
                            <div className="field-label">Delivery Charge</div>
                            <div className="field-value fs-5">
                              {deliveryCharge !== "—" ? `₹${deliveryCharge}` : "—"}
                            </div>
                          </div>

                          <div className="col-md-4">
                            <div className="field-label">Offer Free Delivery</div>
                            <div className="field-value fs-5">
                              {freeDelivery === null ? "—" : freeDelivery ? "Yes" : "No"}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* RATING */}

                    <div className="rating-box mb-4">
                      <div className="row align-items-center">
                        <div className="col-md-6">
                          <div className="field-label">Rating (0–5)</div>
                          <div className="field-value fs-4">
                            {getRating(selectedRestaurant).toFixed(1)} / 5.0
                          </div>
                        </div>

                        <div className="col-md-6 text-md-end">
                          {renderStars(getRating(selectedRestaurant))}
                          <div className="fw-semibold text-muted">
                            {getRating(selectedRestaurant).toFixed(1)} / 5.0
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* ACCOUNT STATUS */}

                    <div className="status-box mb-4">
                      <div className="field-label">Account Status</div>
                      <div className="d-flex flex-wrap align-items-center gap-3">
                        <span
                          className="badge rounded-pill px-3 py-2"
                          style={getStatusStyle(
                            selectedRestaurant.approvalStatus,
                            selectedRestaurant.active
                          )}
                        >
                          {getStatusLabel(selectedRestaurant)}
                        </span>

                        <span className="text-muted">
                          Approval Status:{" "}
                          <strong>{selectedRestaurant.approvalStatus || "—"}</strong>
                        </span>

                        <span className="text-muted">
                          Active:{" "}
                          <strong>{selectedRestaurant.active ? "Yes" : "No"}</strong>
                        </span>
                      </div>
                    </div>

                    {/* OPENING TIMINGS */}

                    <div className="information-card mb-4">
                      <div className="information-card-header">
                        <h5 className="fw-bold mb-0" style={{ color: "#351078" }}>
                          Opening Timings
                        </h5>
                      </div>

                      <div className="information-card-body">
                        <div className="row g-4">
                          <div className="col-md-4">
                            <div className="field-label">Opening Time</div>
                            <div className="field-value fs-5">{openingTime}</div>
                          </div>

                          <div className="col-md-4">
                            <div className="field-label">Closing Time</div>
                            <div className="field-value fs-5">{closingTime}</div>
                          </div>

                          <div className="col-md-4">
                            <div className="field-label">Opening Hours</div>
                            <div className="field-value">{resolvedOpeningHours}</div>
                          </div>

                          <div className="col-12">
                            <div className="field-label">
                              Current Restaurant Status
                            </div>

                            {currentOpenStatus === true ? (
                              <div className="opening-status" style={{ color: "#198754" }}>
                                <span
                                  className="opening-dot"
                                  style={{ background: "#198754" }}
                                />
                                Restaurant is OPEN
                              </div>
                            ) : currentOpenStatus === false ? (
                              <div className="opening-status" style={{ color: "#dc3545" }}>
                                <span
                                  className="opening-dot"
                                  style={{ background: "#dc3545" }}
                                />
                                Restaurant is CLOSED
                              </div>
                            ) : (
                              <div className="text-muted">
                                Current open/closed status is not available from the backend.
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* OWNER INFORMATION */}

                    <div className="information-card mb-4">
                      <div className="information-card-header">
                        <h5 className="fw-bold mb-0" style={{ color: "#351078" }}>
                          Owner Information
                        </h5>
                      </div>

                      <div className="information-card-body">
                        <div className="row g-4">
                          <div className="col-md-6">
                            <div className="field-label">Owner Name</div>
                            <div className="field-value">
                              {getValue(selectedRestaurant, ["ownerName"])}
                            </div>
                          </div>

                          <div className="col-md-6">
                            <div className="field-label">Owner Email</div>
                            <div className="field-value">
                              {getValue(selectedRestaurant, ["ownerEmail"])}
                            </div>
                          </div>

                          <div className="col-md-6">
                            <div className="field-label">Owner Phone</div>
                            <div className="field-value">
                              {getValue(selectedRestaurant, ["ownerPhone"])}
                            </div>
                          </div>

                          <div className="col-12">
                            <div className="field-label">Owner Address</div>
                            <div className="address-box">
                              <div className="address-main">
                                {ownerAddress || completeAddress}
                              </div>
                            </div>
                          </div>

                          <div className="col-md-6">
                            <div className="field-label">Restaurant ID</div>
                            <div className="field-value">
                              {selectedRestaurant.id ?? "—"}
                            </div>
                          </div>

                          <div className="col-md-6">
                            <div className="field-label">Registered At</div>
                            <div className="field-value">
                              {formatDate(selectedRestaurant.registeredAt)}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* FSSAI INFORMATION AND ACTIONS */}

                    <div className="information-card mb-4">
                      <div className="information-card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
                        <h5 className="fw-bold mb-0" style={{ color: "#351078" }}>
                          FSSAI Licence Information
                        </h5>

                        <span
                          className="badge rounded-pill px-3 py-2"
                          style={getFssaiStatusStyle(fssaiVerificationStatus)}
                        >
                          {String(fssaiVerificationStatus).toUpperCase()}
                        </span>
                      </div>

                      <div className="information-card-body">
                        <div className="row g-4">
                          <div className="col-md-6">
                            <div className="field-label">FSSAI Licence Number</div>
                            <div className="field-value fs-5">
                              {fssaiLicenseNumber}
                            </div>
                          </div>

                          <div className="col-md-6">
                            <div className="field-label">Verification Status</div>
                            <div className="field-value">
                              {fssaiVerificationStatus}
                            </div>
                          </div>

                          <div className="col-md-6">
                            <div className="field-label">Valid From</div>
                            <div className="field-value">{fssaiValidFrom}</div>
                          </div>

                          <div className="col-md-6">
                            <div className="field-label">Valid Until</div>
                            <div className="field-value">{fssaiValidUntil}</div>
                          </div>

                          <div className="col-12">
                            <div className="field-label">FSSAI Document</div>

                            {hasFssaiDocument ? (
                              <span
                                className="badge rounded-pill px-3 py-2"
                                style={{
                                  background: "#d1e7dd",
                                  color: "#0f5132",
                                }}
                              >
                                Document Uploaded
                              </span>
                            ) : (
                              <span
                                className="badge rounded-pill px-3 py-2"
                                style={{
                                  background: "#f8d7da",
                                  color: "#842029",
                                }}
                              >
                                Document Not Uploaded
                              </span>
                            )}
                          </div>

                          {hasFssaiDocument && (
                            <div className="col-12">
                              <div className="d-flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  className="btn btn-outline-primary"
                                  disabled={loadingFssaiDocument}
                                  onClick={() =>
                                    loadFssaiDocument(selectedRestaurant, false)
                                  }
                                >
                                  {loadingFssaiDocument
                                    ? "Loading Document..."
                                    : "View Document"}
                                </button>

                                <button
                                  type="button"
                                  className="btn btn-outline-success"
                                  disabled={loadingFssaiDocument}
                                  onClick={() =>
                                    loadFssaiDocument(selectedRestaurant, true)
                                  }
                                >
                                  Download Document
                                </button>
                              </div>

                              {fssaiDocumentError && (
                                <div className="alert alert-danger mt-3 mb-0">
                                  {fssaiDocumentError}
                                </div>
                              )}
                            </div>
                          )}

                          {fssaiVerificationReason && (
                            <div className="col-12">
                              <div className="alert alert-danger mb-0">
                                <strong>FSSAI Rejection Reason:</strong>
                                <p
                                  className="mb-0 mt-2"
                                  style={{ whiteSpace: "pre-wrap" }}
                                >
                                  {fssaiVerificationReason}
                                </p>
                              </div>
                            </div>
                          )}

                          {hasFssaiDocument && isFssaiPending && (
                            <div className="col-12">
                              <div className="alert alert-warning">
                                <strong>FSSAI Verification Pending</strong>
                                <p className="mb-0 mt-1">
                                  Review the uploaded document before verifying or
                                  rejecting it.
                                </p>
                              </div>

                              <div className="d-flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  className="btn btn-success"
                                  disabled={busyId === selectedRestaurant.id}
                                  onClick={verifyFssai}
                                >
                                  {busyId === selectedRestaurant.id
                                    ? "Processing..."
                                    : "Verify FSSAI"}
                                </button>

                                <button
                                  type="button"
                                  className="btn btn-danger"
                                  disabled={busyId === selectedRestaurant.id}
                                  onClick={openFssaiRejectModal}
                                >
                                  Reject FSSAI
                                </button>
                              </div>
                            </div>
                          )}

                          {String(fssaiVerificationStatus).toUpperCase() ===
                            "VERIFIED" && (
                            <div className="col-12">
                              <div className="alert alert-success mb-0">
                                <strong>FSSAI document verified.</strong>
                                <p className="mb-0 mt-1">
                                  This confirms the FSSAI document verification only.
                                  It does not automatically approve the restaurant
                                  application.
                                </p>
                              </div>
                            </div>
                          )}

                          {String(fssaiVerificationStatus).toUpperCase() ===
                            "REJECTED" && (
                            <div className="col-12">
                              <div className="alert alert-danger mb-0">
                                <strong>FSSAI document rejected.</strong>
                                <p className="mb-0 mt-1">
                                  The FSSAI verification status is separate from the
                                  restaurant application approval status.
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* ADDITIONAL BACKEND FIELDS */}

                    {additionalFields.length > 0 && (
                      <div className="complete-details mb-4">
                        <div
                          className="px-3 py-3"
                          style={{
                            background: "#f4edff",
                            borderBottom: "1px solid #e9ddff",
                          }}
                        >
                          <h5 className="fw-bold mb-1" style={{ color: "#351078" }}>
                            Additional Restaurant Information
                          </h5>
                          <small className="text-muted">
                            Additional fields returned by the backend.
                          </small>
                        </div>

                        {additionalFields.map(([fieldName, fieldValue], index) => (
                          <div
                            className="complete-details-row"
                            key={`${fieldName}-${index}`}
                          >
                            <div className="complete-details-key">
                              {formatFieldName(fieldName)}
                            </div>
                            <div className="complete-details-value">
                              {formatFieldValue(fieldValue)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closeViewModal}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FSSAI DOCUMENT PREVIEW MODAL */}

      {fssaiDocumentUrl && (
        <div
          className="modal d-block"
          tabIndex="-1"
          role="dialog"
          aria-modal="true"
          style={{
            backgroundColor: "rgba(0, 0, 0, 0.8)",
            zIndex: 1070,
          }}
          onClick={closeFssaiDocumentPreview}
        >
          <div
            className="modal-dialog modal-xl modal-dialog-centered"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-content">
              <div
                className="modal-header text-white"
                style={{ background: "#351078" }}
              >
                <div>
                  <h5 className="modal-title fw-bold mb-1">
                    FSSAI Document Preview
                  </h5>
                  <small>{fssaiDocumentName}</small>
                </div>

                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={closeFssaiDocumentPreview}
                />
              </div>

              <div className="modal-body p-2 p-md-3">
                {fssaiDocumentType === "pdf" ? (
                  <iframe
                    title="FSSAI PDF Document"
                    src={fssaiDocumentUrl}
                    className="fssai-preview"
                  />
                ) : (
                  <div className="text-center">
                    <img
                      src={fssaiDocumentUrl}
                      alt="FSSAI uploaded document"
                      className="fssai-preview-image"
                    />
                  </div>
                )}
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closeFssaiDocumentPreview}
                >
                  Close Preview
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FSSAI REJECTION REASON MODAL */}

      {showFssaiRejectModal && selectedRestaurant && (
        <div
          className="modal d-block"
          tabIndex="-1"
          role="dialog"
          aria-modal="true"
          style={{
            backgroundColor: "rgba(0, 0, 0, 0.7)",
            zIndex: 1080,
          }}
          onClick={closeFssaiRejectModal}
        >
          <div
            className="modal-dialog modal-dialog-centered"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-content">
              <div
                className="modal-header text-white"
                style={{ background: "#351078" }}
              >
                <h5 className="modal-title fw-bold">
                  Reject FSSAI Document
                </h5>

                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={closeFssaiRejectModal}
                  disabled={busyId !== null}
                />
              </div>

              <div className="modal-body">
                <p className="mb-2">
                  You are rejecting the FSSAI document for:
                </p>

                <h6 className="fw-bold mb-3" style={{ color: "#351078" }}>
                  {selectedRestaurant.restaurantName ||
                    selectedRestaurant.name ||
                    "Restaurant"}
                </h6>

                <label
                  htmlFor="fssaiRejectReason"
                  className="form-label fw-semibold"
                >
                  FSSAI Rejection Reason <span className="text-danger">*</span>
                </label>

                <textarea
                  id="fssaiRejectReason"
                  className="form-control"
                  rows="5"
                  maxLength={1000}
                  placeholder="Explain why the FSSAI document is being rejected..."
                  value={fssaiRejectReason}
                  onChange={(event) => setFssaiRejectReason(event.target.value)}
                  disabled={busyId !== null}
                />

                <div className="d-flex justify-content-between mt-2">
                  <small className="text-muted">Minimum 5 characters.</small>
                  <small className="text-muted">
                    {fssaiRejectReason.length}/1000
                  </small>
                </div>

                <div className="alert alert-warning mt-3 mb-0">
                  This reason is saved separately from the restaurant application
                  rejection reason. Rejecting FSSAI will not reject the restaurant
                  application.
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closeFssaiRejectModal}
                  disabled={busyId !== null}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={confirmFssaiRejection}
                  disabled={
                    busyId !== null || fssaiRejectReason.trim().length < 5
                  }
                >
                  {busyId === selectedRestaurant.id
                    ? "Rejecting..."
                    : "Confirm FSSAI Rejection"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* RESTAURANT APPLICATION REJECTION MODAL */}

      {showRejectModal && rejectingRestaurant && (
        <div
          className="modal d-block"
          tabIndex="-1"
          role="dialog"
          aria-modal="true"
          style={{
            backgroundColor: "rgba(0, 0, 0, 0.65)",
            zIndex: 1060,
          }}
          onClick={closeRejectModal}
        >
          <div
            className="modal-dialog modal-dialog-centered"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-content">
              <div
                className="modal-header text-white"
                style={{ background: "#351078" }}
              >
                <h5 className="modal-title fw-bold">
                  Reject Restaurant Application
                </h5>

                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={closeRejectModal}
                  disabled={busyId !== null}
                />
              </div>

              <div className="modal-body">
                <p className="mb-3">
                  You are rejecting the application for:
                </p>

                <h6 className="fw-bold mb-3" style={{ color: "#351078" }}>
                  {rejectingRestaurant.restaurantName ||
                    rejectingRestaurant.name ||
                    "Restaurant"}
                </h6>

                <label
                  htmlFor="rejectionReason"
                  className="form-label fw-semibold"
                >
                  Rejection Reason <span className="text-danger">*</span>
                </label>

                <textarea
                  id="rejectionReason"
                  className="form-control"
                  rows="5"
                  maxLength={1000}
                  placeholder="Explain why this restaurant application is being rejected..."
                  value={rejectionReason}
                  onChange={(event) => setRejectionReason(event.target.value)}
                  disabled={busyId !== null}
                />

                <div className="d-flex justify-content-between mt-2">
                  <small className="text-muted">Minimum 5 characters.</small>
                  <small className="text-muted">
                    {rejectionReason.length}/1000
                  </small>
                </div>

                <div className="alert alert-warning mt-3 mb-0">
                  The rejection reason will be saved and shown to the restaurant
                  owner.
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closeRejectModal}
                  disabled={busyId !== null}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={confirmRejection}
                  disabled={
                    busyId !== null || rejectionReason.trim().length < 5
                  }
                >
                  {busyId === rejectingRestaurant.id
                    ? "Rejecting..."
                    : "Confirm Rejection"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ManageRestaurants;