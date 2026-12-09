
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import LocationPicker from "../components/location/LocationPicker.jsx";

const PURPLE = "#641bc2";
const DARK = "#351078";

const API_URL = import.meta.env.DEV
  ? "http://localhost:8080/api/restaurant-owners"
  : "https://foodxpress-fmpb.onrender.com/api/restaurant-owners";

const emptyProfile = {
  restaurantName: "",
  email: "",
  phone: "",
  address: "",
  street: "",
  city: "",
  state: "",
  pincode: "",
  cuisine: "",
  active: true,
  description: "",
  imageUrl: "",
  deliveryTimeMinutes: 30,
  deliveryCharge: 40,
  freeDelivery: false,
  rating: 0,
  openingTime: "",
  closingTime: "",
  openingHours: "",
  open: true,
  latitude: null,
  longitude: null,
};

const emptyFssai = {
  fssaiLicenseNumber: "",
  fssaiValidFrom: "",
  fssaiValidUntil: "",
  fssaiVerificationStatus: "PENDING",
  fssaiDocumentUploaded: false,
};

function RestaurantProfile() {
  const navigate = useNavigate();

  const [profile, setProfile] = useState({ ...emptyProfile });
  const [savedProfile, setSavedProfile] = useState({ ...emptyProfile });

  const [fssai, setFssai] = useState({ ...emptyFssai });
  const [savedFssai, setSavedFssai] = useState({ ...emptyFssai });
  const [isEditingFssai, setIsEditingFssai] = useState(false);
  const [fssaiFile, setFssaiFile] = useState(null);
  const [fssaiPreviewUrl, setFssaiPreviewUrl] = useState("");
  const [fssaiPreviewType, setFssaiPreviewType] = useState("");
  const [savingFssai, setSavingFssai] = useState(false);
  const [loadingFssaiDocument, setLoadingFssaiDocument] = useState(false);
  const [fssaiMessage, setFssaiMessage] = useState("");
  const [fssaiError, setFssaiError] = useState("");

  const [restaurantImageFile, setRestaurantImageFile] = useState(null);
  const [restaurantImagePreview, setRestaurantImagePreview] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageMessage, setImageMessage] = useState("");
  const [imageError, setImageError] = useState("");

  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [showLocationPicker, setShowLocationPicker] = useState(false);

  const clearOwnerSession = () => {
    localStorage.removeItem("restaurantOwnerToken");
    localStorage.removeItem("restaurantOwnerId");
    localStorage.removeItem("restaurantOwnerName");
    localStorage.removeItem("restaurantOwnerEmail");
  };

  const logout = () => {
    clearOwnerSession();
    navigate("/restaurant/login", { replace: true });
  };

  const handleUnauthorized = () => {
    clearOwnerSession();
    navigate("/restaurant/login", { replace: true });
  };

  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      const token = localStorage.getItem("restaurantOwnerToken");

      if (!token) {
        navigate("/restaurant/login", { replace: true });
        return;
      }

      try {
        const response = await fetch(`${API_URL}/profile`, {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        });

        const data = await response.json().catch(() => ({}));

        if (response.status === 401) {
          handleUnauthorized();
          return;
        }

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to load restaurant profile."
          );
        }

        const loadedProfile = {
          restaurantName: data.restaurantName ?? "",
          email: data.email ?? "",
          phone: data.phone ?? "",
          address: data.address ?? "",
          street:
            data.street ??
            data.addressLine ??
            data.restaurantAddressLine ??
            "",
          city: data.city ?? "",
          state: data.state ?? "",
          pincode:
            data.pincode ??
            data.pinCode ??
            data.postalCode ??
            "",
          cuisine: data.cuisine ?? "",
          active: data.active ?? true,
          description: data.description ?? "",
          imageUrl: data.imageUrl ?? "",
          deliveryTimeMinutes: data.deliveryTimeMinutes ?? 30,
          deliveryCharge: data.deliveryCharge ?? 40,
          freeDelivery: data.freeDelivery ?? false,
          rating: data.rating ?? 0,
          openingTime:
            data.openingTime ??
            data.openTime ??
            data.opensAt ??
            data.openingHoursStart ??
            "",
          closingTime:
            data.closingTime ??
            data.closeTime ??
            data.closesAt ??
            data.closingHoursEnd ??
            "",
          openingHours:
            data.openingHours ??
            data.businessHours ??
            data.restaurantHours ??
            "",
          open:
            data.open ??
            data.isOpen ??
            data.currentlyOpen ??
            data.restaurantOpen ??
            true,
          latitude:
            data.latitude !== null && data.latitude !== undefined
              ? Number(data.latitude)
              : null,
          longitude:
            data.longitude !== null && data.longitude !== undefined
              ? Number(data.longitude)
              : null,
        };

        const loadedFssai = {
          fssaiLicenseNumber: data.fssaiLicenseNumber ?? "",
          fssaiValidFrom: data.fssaiValidFrom ?? "",
          fssaiValidUntil: data.fssaiValidUntil ?? "",
          fssaiVerificationStatus:
            data.fssaiVerificationStatus ?? "PENDING",
          fssaiDocumentUploaded:
            data.fssaiDocumentUploaded ?? false,
        };

        if (cancelled) return;

        setProfile(loadedProfile);
        setSavedProfile(loadedProfile);

        setFssai(loadedFssai);
        setSavedFssai(loadedFssai);
        setIsEditingFssai(false);

        localStorage.setItem(
          "restaurantOwnerName",
          loadedProfile.restaurantName
        );

        localStorage.setItem(
          "restaurantOwnerEmail",
          loadedProfile.email
        );
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load restaurant profile.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  useEffect(() => {
    return () => {
      if (restaurantImagePreview) {
        URL.revokeObjectURL(restaurantImagePreview);
      }
    };
  }, [restaurantImagePreview]);

  useEffect(() => {
    return () => {
      if (fssaiPreviewUrl) {
        URL.revokeObjectURL(fssaiPreviewUrl);
      }
    };
  }, [fssaiPreviewUrl]);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setProfile((previous) => ({
      ...previous,
      [name]: value,
    }));

    setMessage("");
    setError("");
  };

  const handleOpenStatusChange = (event) => {
    setProfile((previous) => ({
      ...previous,
      open: event.target.checked,
    }));

    setMessage("");
    setError("");
  };

  const handleFreeDeliveryChange = (event) => {
    const checked = event.target.checked;

    setProfile((previous) => ({
      ...previous,
      freeDelivery: checked,
      deliveryCharge: checked ? 0 : previous.deliveryCharge,
    }));

    setMessage("");
    setError("");
  };

  const handleEdit = (event) => {
    event.preventDefault();
    setSavedProfile({ ...profile });
    setIsEditing(true);
    setMessage("");
    setError("");
  };

  const handleCancel = () => {
    setProfile({ ...savedProfile });
    setIsEditing(false);
    setShowLocationPicker(false);

    setRestaurantImageFile(null);
    setRestaurantImagePreview("");
    setImageError("");
    setImageMessage("");

    const fileInput = document.getElementById("restaurantImage");
    if (fileInput) fileInput.value = "";

    setError("");
    setMessage("Changes cancelled.");
  };

  const handleLocationConfirmed = (locationData) => {
    if (!locationData) return;

    setProfile((previous) => ({
      ...previous,
      latitude: Number(locationData.latitude),
      longitude: Number(locationData.longitude),
      address:
        locationData.formattedAddress || previous.address,
    }));

    setShowLocationPicker(false);
    setMessage("Restaurant location selected successfully.");
    setError("");
  };

  // RESTAURANT PHOTO UPLOAD

  const handleRestaurantImageChange = (event) => {
    const file = event.target.files?.[0];

    setImageMessage("");
    setImageError("");

    if (!file) {
      setRestaurantImageFile(null);
      setRestaurantImagePreview("");
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setImageError(
        "Only JPG, JPEG, PNG and WEBP images are allowed."
      );
      event.target.value = "";
      setRestaurantImageFile(null);
      setRestaurantImagePreview("");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setImageError("Restaurant image must not exceed 5 MB.");
      event.target.value = "";
      setRestaurantImageFile(null);
      setRestaurantImagePreview("");
      return;
    }

    setRestaurantImageFile(file);
    setRestaurantImagePreview(URL.createObjectURL(file));
  };

  const handleUploadRestaurantImage = async () => {
    setImageError("");
    setImageMessage("");

    const token = localStorage.getItem("restaurantOwnerToken");

    if (!token) {
      navigate("/restaurant/login", { replace: true });
      return;
    }

    if (!restaurantImageFile) {
      setImageError("Please select a restaurant photo first.");
      return;
    }

    const formData = new FormData();
    formData.append("restaurantImage", restaurantImageFile);

    setUploadingImage(true);

    try {
      const response = await fetch(`${API_URL}/profile/image`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        body: formData,
      });

      const data = await response.json().catch(() => ({}));

      if (response.status === 401) {
        handleUnauthorized();
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to upload restaurant image."
        );
      }

      if (!data.imageUrl) {
        throw new Error(
          "The server did not return the uploaded image URL. Please reload your profile to check the saved photo."
        );
      }

      setProfile((previous) => ({
        ...previous,
        imageUrl: data.imageUrl,
      }));

      setSavedProfile((previous) => ({
        ...previous,
        imageUrl: data.imageUrl,
      }));

      setRestaurantImageFile(null);
      setRestaurantImagePreview("");
      setImageMessage("Restaurant photo uploaded successfully!");

      const fileInput = document.getElementById("restaurantImage");
      if (fileInput) fileInput.value = "";
    } catch (err) {
      setImageError(
        err.message || "Unable to upload restaurant image."
      );
    } finally {
      setUploadingImage(false);
    }
  };

  // SAVE RESTAURANT PROFILE

  const handleSave = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    const token = localStorage.getItem("restaurantOwnerToken");

    if (!token) {
      navigate("/restaurant/login", { replace: true });
      return;
    }

    const payload = {
      restaurantName: profile.restaurantName.trim(),
      phone: profile.phone.trim(),
      address: profile.address.trim(),
      street: profile.street.trim(),
      city: profile.city.trim(),
      state: profile.state.trim(),
      pincode: profile.pincode.trim(),
      cuisine: profile.cuisine,
      description: profile.description.trim(),
      deliveryTimeMinutes: Number(profile.deliveryTimeMinutes),
      deliveryCharge: profile.freeDelivery
        ? 0
        : Number(profile.deliveryCharge),
      freeDelivery: profile.freeDelivery,
      rating: Number(profile.rating),
      openingTime: profile.openingTime,
      closingTime: profile.closingTime,
      openingHours: profile.openingHours.trim(),
      open: profile.open,
      latitude:
        profile.latitude !== null &&
        profile.latitude !== undefined &&
        profile.latitude !== ""
          ? Number(profile.latitude)
          : null,
      longitude:
        profile.longitude !== null &&
        profile.longitude !== undefined &&
        profile.longitude !== ""
          ? Number(profile.longitude)
          : null,
    };

    if (
      !payload.restaurantName ||
      !payload.phone ||
      !payload.address ||
      !payload.cuisine
    ) {
      setError("Please fill in all required fields.");
      return;
    }

    if (
      !Number.isInteger(payload.deliveryTimeMinutes) ||
      payload.deliveryTimeMinutes < 1
    ) {
      setError(
        "Delivery time must be a whole number of at least 1 minute."
      );
      return;
    }

    if (
      !Number.isFinite(payload.deliveryCharge) ||
      payload.deliveryCharge < 0
    ) {
      setError("Delivery charge cannot be negative.");
      return;
    }

    if (
      !Number.isFinite(payload.rating) ||
      payload.rating < 0 ||
      payload.rating > 5
    ) {
      setError("Customer rating must be between 0 and 5.");
      return;
    }

    if (
      payload.openingTime &&
      payload.closingTime &&
      payload.openingTime === payload.closingTime
    ) {
      setError(
        "Opening time and closing time cannot be the same."
      );
      return;
    }

    if (
      (payload.latitude !== null &&
        (!Number.isFinite(payload.latitude) ||
          payload.latitude < -90 ||
          payload.latitude > 90)) ||
      (payload.longitude !== null &&
        (!Number.isFinite(payload.longitude) ||
          payload.longitude < -180 ||
          payload.longitude > 180))
    ) {
      setError("Please select a valid restaurant location.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(`${API_URL}/profile`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));

      if (response.status === 401) {
        handleUnauthorized();
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to update restaurant profile."
        );
      }

      const updatedProfile = {
        restaurantName: data.restaurantName ?? payload.restaurantName,
        email: data.email ?? profile.email,
        phone: data.phone ?? payload.phone,
        address: data.address ?? payload.address,
        street:
          data.street ??
          data.addressLine ??
          data.restaurantAddressLine ??
          payload.street,
        city: data.city ?? payload.city,
        state: data.state ?? payload.state,
        pincode:
          data.pincode ??
          data.pinCode ??
          data.postalCode ??
          payload.pincode,
        cuisine: data.cuisine ?? payload.cuisine,
        active: data.active ?? profile.active,
        description: data.description ?? payload.description,
        imageUrl: data.imageUrl ?? profile.imageUrl,
        deliveryTimeMinutes:
          data.deliveryTimeMinutes ?? payload.deliveryTimeMinutes,
        deliveryCharge:
          data.deliveryCharge ?? payload.deliveryCharge,
        freeDelivery:
          data.freeDelivery ?? payload.freeDelivery,
        rating: data.rating ?? payload.rating,
        openingTime:
          data.openingTime ??
          data.openTime ??
          data.opensAt ??
          data.openingHoursStart ??
          payload.openingTime,
        closingTime:
          data.closingTime ??
          data.closeTime ??
          data.closesAt ??
          data.closingHoursEnd ??
          payload.closingTime,
        openingHours:
          data.openingHours ??
          data.businessHours ??
          data.restaurantHours ??
          payload.openingHours,
        open:
          data.open ??
          data.isOpen ??
          data.currentlyOpen ??
          data.restaurantOpen ??
          payload.open,
        latitude:
          data.latitude !== null && data.latitude !== undefined
            ? Number(data.latitude)
            : payload.latitude,
        longitude:
          data.longitude !== null && data.longitude !== undefined
            ? Number(data.longitude)
            : payload.longitude,
      };

      setProfile(updatedProfile);
      setSavedProfile(updatedProfile);
      setIsEditing(false);
      setShowLocationPicker(false);
      setMessage("Restaurant profile updated successfully!");

      localStorage.setItem(
        "restaurantOwnerName",
        updatedProfile.restaurantName
      );

      localStorage.setItem(
        "restaurantOwnerEmail",
        updatedProfile.email
      );
    } catch (err) {
      setError(err.message || "Unable to update restaurant profile.");
    } finally {
      setSaving(false);
    }
  };

  // FSSAI FORM HANDLERS

  const handleFssaiChange = (event) => {
    const { name, value } = event.target;

    setFssai((previous) => ({
      ...previous,
      [name]: value,
    }));

    setFssaiMessage("");
    setFssaiError("");
  };

  const handleEditFssai = () => {
    setSavedFssai({ ...fssai });
    setIsEditingFssai(true);
    setFssaiFile(null);
    setFssaiError("");
    setFssaiMessage("");

    const fileInput = document.getElementById("fssaiDocument");
    if (fileInput) fileInput.value = "";
  };

  const handleCancelFssai = () => {
    setFssai({ ...savedFssai });
    setFssaiFile(null);
    setIsEditingFssai(false);
    setFssaiError("");
    setFssaiMessage("FSSAI changes cancelled.");
    setFssaiPreviewUrl("");
    setFssaiPreviewType("");

    const fileInput = document.getElementById("fssaiDocument");
    if (fileInput) fileInput.value = "";
  };

  const handleFssaiFileChange = (event) => {
    const file = event.target.files?.[0];

    setFssaiMessage("");
    setFssaiError("");
    setFssaiPreviewUrl("");
    setFssaiPreviewType("");

    if (!file) {
      setFssaiFile(null);
      return;
    }

    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
    ];

    if (!allowedTypes.includes(file.type)) {
      setFssaiError(
        "Only PDF, JPG, JPEG and PNG files are allowed."
      );
      event.target.value = "";
      setFssaiFile(null);
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setFssaiError("FSSAI document must not exceed 10 MB.");
      event.target.value = "";
      setFssaiFile(null);
      return;
    }

    setFssaiFile(file);
    setFssaiPreviewUrl(URL.createObjectURL(file));
    setFssaiPreviewType(file.type);
  };

  const handleViewUploadedFssai = async () => {
    const token = localStorage.getItem("restaurantOwnerToken");

    if (!token) {
      navigate("/restaurant/login", { replace: true });
      return;
    }

    setFssaiError("");
    setFssaiMessage("");
    setLoadingFssaiDocument(true);

    try {
      const response = await fetch(
        `${API_URL}/profile/fssai/document`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/pdf,image/jpeg,image/png",
          },
        }
      );

      if (response.status === 401) {
        handleUnauthorized();
        return;
      }

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(
          data.message || "Unable to view uploaded FSSAI document."
        );
      }

      const blob = await response.blob();

      if (
        ![
          "application/pdf",
          "image/jpeg",
          "image/png",
        ].includes(blob.type)
      ) {
        throw new Error("The uploaded document has an unsupported format.");
      }

      setFssaiPreviewUrl(URL.createObjectURL(blob));
      setFssaiPreviewType(blob.type);
    } catch (err) {
      setFssaiError(
        err.message || "Unable to view uploaded FSSAI document."
      );
    } finally {
      setLoadingFssaiDocument(false);
    }
  };

  const handleSaveFssai = async (event) => {
    event.preventDefault();
    setFssaiError("");
    setFssaiMessage("");

    const token = localStorage.getItem("restaurantOwnerToken");

    if (!token) {
      navigate("/restaurant/login", { replace: true });
      return;
    }

    const licenseNumber = fssai.fssaiLicenseNumber.trim();

    if (!/^\d{14}$/.test(licenseNumber)) {
      setFssaiError(
        "FSSAI licence number must contain exactly 14 digits."
      );
      return;
    }

    if (!fssai.fssaiValidFrom || !fssai.fssaiValidUntil) {
      setFssaiError("Please enter both FSSAI validity dates.");
      return;
    }

    if (
      new Date(fssai.fssaiValidUntil) <=
      new Date(fssai.fssaiValidFrom)
    ) {
      setFssaiError(
        "Valid-until date must be after valid-from date."
      );
      return;
    }

    if (!fssai.fssaiDocumentUploaded && !fssaiFile) {
      setFssaiError("Please upload your FSSAI document.");
      return;
    }

    const formData = new FormData();

    formData.append("fssaiLicenseNumber", licenseNumber);
    formData.append("fssaiValidFrom", fssai.fssaiValidFrom);
    formData.append("fssaiValidUntil", fssai.fssaiValidUntil);

    if (fssaiFile) {
      formData.append("fssaiDocument", fssaiFile);
    }

    setSavingFssai(true);

    try {
      const response = await fetch(`${API_URL}/profile/fssai`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        body: formData,
      });

      const data = await response.json().catch(() => ({}));

      if (response.status === 401) {
        handleUnauthorized();
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to update FSSAI details."
        );
      }

      const updatedFssai = {
        fssaiLicenseNumber:
          data.fssaiLicenseNumber ?? licenseNumber,
        fssaiValidFrom:
          data.fssaiValidFrom ?? fssai.fssaiValidFrom,
        fssaiValidUntil:
          data.fssaiValidUntil ?? fssai.fssaiValidUntil,
        fssaiVerificationStatus:
          data.fssaiVerificationStatus ?? "PENDING",
        fssaiDocumentUploaded:
          data.fssaiDocumentUploaded ?? (
            fssai.fssaiDocumentUploaded || Boolean(fssaiFile)
          ),
      };

      setFssai(updatedFssai);
      setSavedFssai(updatedFssai);
      setIsEditingFssai(false);
      setFssaiFile(null);
      setFssaiPreviewUrl("");
      setFssaiPreviewType("");

      const fileInput = document.getElementById("fssaiDocument");
      if (fileInput) fileInput.value = "";

      setFssaiMessage(
        "FSSAI details saved successfully. Verification is pending."
      );
    } catch (err) {
      setFssaiError(
        err.message || "Unable to update FSSAI details."
      );
    } finally {
      setSavingFssai(false);
    }
  };

  const inputStyle = {
    borderRadius: "9px",
    padding: "11px 12px",
  };

  const labelStyle = { color: DARK };

  if (loading) {
    return (
      <div
        className="min-vh-100 d-flex flex-column align-items-center justify-content-center"
        style={{ background: "#f8f6fc" }}
      >
        <div
          className="spinner-border mb-3"
          role="status"
          aria-label="Loading"
          style={{ color: PURPLE }}
        />
        <p className="text-secondary mb-0">
          Loading restaurant profile...
        </p>
      </div>
    );
  }

  const status = (
    fssai.fssaiVerificationStatus || "PENDING"
  ).toUpperCase();

  const statusStyle =
    status === "APPROVED"
      ? { background: "#dff7e8", color: "#187442" }
      : status === "REJECTED"
        ? { background: "#fde2e2", color: "#a32222" }
        : { background: "#fff1cf", color: "#805b00" };

  return (
    <div
      className="restaurant-profile-responsive min-vh-100"
      style={{ background: "#f8f6fc" }}
    >
      <style>{`
        .restaurant-profile-responsive {
          width: 100%;
          max-width: 100%;
          overflow-x: hidden;
        }

        .restaurant-profile-responsive nav .container-fluid {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }

        .restaurant-profile-responsive .navbar-brand {
          min-width: 0;
        }

        .restaurant-profile-responsive main {
          width: 100%;
        }

        .restaurant-profile-responsive .card,
        .restaurant-profile-responsive fieldset {
          min-width: 0;
        }

        .restaurant-profile-responsive input,
        .restaurant-profile-responsive select,
        .restaurant-profile-responsive textarea {
          max-width: 100%;
          min-width: 0;
        }

        .restaurant-profile-responsive img {
          max-width: 100%;
        }

        @media (max-width: 767.98px) {
          .restaurant-profile-responsive nav button {
            white-space: normal;
            padding: 8px 12px !important;
            font-size: 0.9rem;
          }

          .restaurant-profile-responsive main.container {
            padding-left: 16px;
            padding-right: 16px;
          }

          .restaurant-profile-responsive .card-header {
            padding-left: 18px !important;
            padding-right: 18px !important;
          }

          .restaurant-profile-responsive .card-body {
            padding: 22px !important;
          }
        }

        @media (max-width: 575.98px) {
          .restaurant-profile-responsive nav .container-fluid {
            align-items: flex-start;
          }

          .restaurant-profile-responsive .navbar-brand span.fw-bold {
            font-size: 16px !important;
          }

          .restaurant-profile-responsive nav button {
            width: 100%;
            font-size: 0.85rem;
          }

          .restaurant-profile-responsive main.container {
            padding: 20px 12px !important;
          }

          .restaurant-profile-responsive h2 {
            font-size: 1.5rem;
          }

          .restaurant-profile-responsive .card-header {
            padding: 14px 16px !important;
          }

          .restaurant-profile-responsive .card-body {
            padding: 16px !important;
          }

          .restaurant-profile-responsive .row.g-4 {
            --bs-gutter-x: 0.85rem;
            --bs-gutter-y: 1rem;
          }

          .restaurant-profile-responsive .d-flex.flex-wrap.gap-2.mt-5.pt-3 {
            flex-direction: column;
            align-items: stretch;
            margin-top: 1.5rem !important;
          }

          .restaurant-profile-responsive .d-flex.flex-wrap.gap-2.mt-5.pt-3 .btn {
            width: 100%;
          }

          .restaurant-profile-responsive .alert {
            overflow-wrap: anywhere;
          }
        }

        @media (max-width: 360px) {
          .restaurant-profile-responsive main.container {
            padding-left: 9px !important;
            padding-right: 9px !important;
          }

          .restaurant-profile-responsive .card-body {
            padding: 12px !important;
          }

          .restaurant-profile-responsive h2 {
            font-size: 1.35rem;
          }
        }
      `}</style>

      {/* FOOD XPRESS HEADER */}

      <nav
        className="navbar navbar-dark shadow-sm"
        style={{
          backgroundColor: DARK,
          borderBottom: `3px solid ${PURPLE}`,
        }}
      >
        <div className="container-fluid px-3 px-lg-5">
          <Link
            to="/restaurant/dashboard"
            className="navbar-brand d-flex align-items-center gap-2"
            style={{ textDecoration: "none" }}
          >
            <span
              className="d-flex align-items-center justify-content-center rounded-3"
              style={{
                width: "42px",
                height: "42px",
                background: PURPLE,
                fontSize: "23px",
              }}
            >
              ♨
            </span>

            <span className="d-flex flex-column">
              <span
                className="fw-bold text-white"
                style={{ fontSize: "20px" }}
              >
                Food Xpress
              </span>

              <small
                className="text-white"
                style={{ fontSize: "11px", opacity: 0.8 }}
              >
                Good Food · Happy Mood
              </small>
            </span>
          </Link>

          <button
            type="button"
            className="btn btn-outline-light px-3 px-md-4"
            onClick={() => navigate("/restaurant/dashboard")}
            style={{
              borderRadius: "9px",
              fontWeight: "600",
              padding: "10px 18px",
            }}
          >
            ← Continue to Dashboard
          </button>
        </div>
      </nav>

      <main className="container py-4 py-lg-5">
        <h2
          className="fw-bold mb-4 text-center"
          style={{ color: DARK }}
        >
          Restaurant Profile
        </h2>

        {/* RESTAURANT PROFILE FORM */}

        <div
          className="card border-0 overflow-hidden mb-4"
          style={{
            borderRadius: "16px",
            boxShadow: "0 8px 28px rgba(53, 16, 120, 0.09)",
          }}
        >
          <div
            className="card-header text-white py-3 px-4"
            style={{
              background: `linear-gradient(110deg, ${DARK}, ${PURPLE})`,
              border: "none",
            }}
          >
            <h5 className="mb-1 fw-bold">
              Restaurant Information
            </h5>
            <small>Update your restaurant details as needed.</small>
          </div>

          <div className="card-body p-3 p-md-4 p-lg-5">
            {error && (
              <div className="alert alert-danger" role="alert">
                {error}
              </div>
            )}

            {message && (
              <div className="alert alert-info" role="status">
                {message}
              </div>
            )}

            <form onSubmit={handleSave}>
              <fieldset
                disabled={!isEditing || saving}
                className="border-0 p-0 m-0"
              >
                <div className="row g-4">
                  <div className="col-12">
                    <h6 className="fw-bold" style={{ color: PURPLE }}>
                      Basic Information
                    </h6>
                    <hr />
                  </div>

                  <div className="col-12 col-md-6">
                    <label htmlFor="restaurantName" className="form-label fw-semibold" style={labelStyle}>
                      Restaurant Name *
                    </label>
                    <input
                      id="restaurantName"
                      name="restaurantName"
                      className="form-control"
                      value={profile.restaurantName}
                      onChange={handleChange}
                      required
                      style={inputStyle}
                    />
                  </div>

                  <div className="col-12 col-md-6">
                    <label htmlFor="email" className="form-label fw-semibold" style={labelStyle}>
                      Email Address
                    </label>
                    <input
                      id="email"
                      type="email"
                      className="form-control"
                      value={profile.email}
                      readOnly
                      disabled
                      style={{ ...inputStyle, backgroundColor: "#f3f0f8" }}
                    />
                    <small className="text-muted">Email cannot be changed.</small>
                  </div>

                  <div className="col-12 col-md-6">
                    <label htmlFor="phone" className="form-label fw-semibold" style={labelStyle}>
                      Phone Number *
                    </label>
                    <input
                      id="phone"
                      name="phone"
                      type="tel"
                      className="form-control"
                      value={profile.phone}
                      onChange={handleChange}
                      required
                      style={inputStyle}
                    />
                  </div>

                  <div className="col-12">
                    <label htmlFor="address" className="form-label fw-semibold" style={labelStyle}>
                      Restaurant Address *
                    </label>
                    <textarea
                      id="address"
                      name="address"
                      className="form-control"
                      rows="2"
                      value={profile.address}
                      onChange={handleChange}
                      required
                      style={inputStyle}
                    />
                  </div>

                  <div className="col-12 col-md-6">
                    <label htmlFor="street" className="form-label fw-semibold" style={labelStyle}>
                      Street / Address Line
                    </label>
                    <input
                      id="street"
                      name="street"
                      className="form-control"
                      value={profile.street}
                      onChange={handleChange}
                      placeholder="Street / area / locality"
                      style={inputStyle}
                    />
                  </div>

                  <div className="col-12 col-md-6">
                    <label htmlFor="city" className="form-label fw-semibold" style={labelStyle}>
                      City
                    </label>
                    <input
                      id="city"
                      name="city"
                      className="form-control"
                      value={profile.city}
                      onChange={handleChange}
                      placeholder="Enter city"
                      style={inputStyle}
                    />
                  </div>

                  <div className="col-12 col-md-6">
                    <label htmlFor="state" className="form-label fw-semibold" style={labelStyle}>
                      State
                    </label>
                    <input
                      id="state"
                      name="state"
                      className="form-control"
                      value={profile.state}
                      onChange={handleChange}
                      placeholder="Enter state"
                      style={inputStyle}
                    />
                  </div>

                  <div className="col-12 col-md-6">
                    <label htmlFor="pincode" className="form-label fw-semibold" style={labelStyle}>
                      PIN Code
                    </label>
                    <input
                      id="pincode"
                      name="pincode"
                      type="text"
                      inputMode="numeric"
                      maxLength="6"
                      className="form-control"
                      value={profile.pincode}
                      onChange={handleChange}
                      placeholder="Enter 6-digit PIN code"
                      style={inputStyle}
                    />
                  </div>

                  {/* RESTAURANT LOCATION */}

                  <div className="col-12">
                    <div
                      className="p-3 p-md-4 rounded-3"
                      style={{
                        background: "#f8f4ff",
                        border: "1px solid #e4d7fa",
                      }}
                    >
                      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
                        <div>
                          <h6 className="fw-bold mb-1" style={{ color: PURPLE }}>
                            📍 Restaurant Location
                          </h6>
                          <small className="text-secondary">
                            Select the exact location of your restaurant so customers can see the real distance from their address.
                          </small>
                        </div>

                        {isEditing && (
                          <button
                            type="button"
                            className="btn text-white"
                            onClick={() => {
                              setShowLocationPicker(true);
                              setMessage("");
                              setError("");
                            }}
                            style={{
                              backgroundColor: PURPLE,
                              borderRadius: "9px",
                              fontWeight: "600",
                            }}
                          >
                            📍 {profile.latitude !== null && profile.longitude !== null
                              ? "Change Location"
                              : "Select Location"}
                          </button>
                        )}
                      </div>

                      {profile.latitude !== null && profile.longitude !== null ? (
                        <div className="mt-3">
                          <div className="alert alert-success mb-0">
                            <div className="fw-semibold">✓ Restaurant location selected</div>
                            <div className="small mt-1">
                              Latitude: {Number(profile.latitude).toFixed(6)}
                            </div>
                            <div className="small">
                              Longitude: {Number(profile.longitude).toFixed(6)}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="alert alert-warning mt-3 mb-0">
                          <div className="fw-semibold">Location not selected yet.</div>
                          <div className="small">
                            Please select your restaurant's exact location before saving.
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {showLocationPicker && isEditing && (
                    <div className="col-12">
                      <div className="card border-0" style={{ borderRadius: "14px" }}>
                        <div
                          className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2 text-white"
                          style={{
                            background: `linear-gradient(110deg, ${DARK}, ${PURPLE})`,
                          }}
                        >
                          <div>
                            <div className="fw-bold">Select Restaurant Location</div>
                            <small>Search, use your current location, or click the map.</small>
                          </div>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-light"
                            onClick={() => setShowLocationPicker(false)}
                          >
                            Close
                          </button>
                        </div>

                        <div className="card-body p-3 p-md-4">
                          <LocationPicker
                            initialLocation={
                              profile.latitude !== null && profile.longitude !== null
                                ? {
                                    lat: Number(profile.latitude),
                                    lng: Number(profile.longitude),
                                  }
                                : null
                            }
                            onLocationConfirmed={handleLocationConfirmed}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="col-12 col-md-6">
                    <label htmlFor="cuisine" className="form-label fw-semibold" style={labelStyle}>
                      Cuisine Type *
                    </label>
                    <select
                      id="cuisine"
                      name="cuisine"
                      className="form-select"
                      value={profile.cuisine}
                      onChange={handleChange}
                      required
                      style={inputStyle}
                    >
                      <option value="">Select cuisine</option>
                      <option value="Indian">Indian</option>
                      <option value="Chinese">Chinese</option>
                      <option value="Italian">Italian</option>
                      <option value="Mexican">Mexican</option>
                      <option value="Fast Food">Fast Food</option>
                      <option value="Multi-Cuisine">Multi-Cuisine</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div className="col-12">
                    <label htmlFor="description" className="form-label fw-semibold" style={labelStyle}>
                      Restaurant Description
                    </label>
                    <textarea
                      id="description"
                      name="description"
                      className="form-control"
                      rows="3"
                      value={profile.description}
                      onChange={handleChange}
                      style={inputStyle}
                    />
                  </div>

                  {/* RESTAURANT PHOTO UPLOAD */}

                  <div className="col-12">
                    <label
                      htmlFor="restaurantImage"
                      className="form-label fw-semibold"
                      style={labelStyle}
                    >
                      Restaurant Photo
                    </label>

                    <div
                      className="p-3 p-md-4 rounded-3"
                      style={{
                        background: "#f8f4ff",
                        border: "1px solid #e4d7fa",
                      }}
                    >
                      {imageError && (
                        <div className="alert alert-danger" role="alert">
                          {imageError}
                        </div>
                      )}

                      {imageMessage && (
                        <div className="alert alert-success" role="status">
                          {imageMessage}
                        </div>
                      )}

                      <p className="text-secondary small mb-3">
                        Upload a clear photo of your restaurant. JPG, JPEG,
                        PNG and WEBP formats are supported. Maximum size: 5 MB.
                      </p>

                      {(restaurantImagePreview || profile.imageUrl) && (
                        <div className="mb-3">
                          <img
                            src={restaurantImagePreview || profile.imageUrl}
                            alt="Restaurant preview"
                            onError={(event) => {
                              event.currentTarget.style.display = "none";
                            }}
                            style={{
                              width: "100%",
                              maxWidth: "350px",
                              height: "200px",
                              objectFit: "cover",
                              borderRadius: "12px",
                              border: "1px solid #ddd",
                            }}
                          />
                        </div>
                      )}

                      <input
                        id="restaurantImage"
                        name="restaurantImage"
                        type="file"
                        className="form-control"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleRestaurantImageChange}
                        disabled={!isEditing || uploadingImage}
                        style={inputStyle}
                      />

                      {restaurantImageFile && (
                        <div className="small text-success mt-2">
                          Selected photo: {restaurantImageFile.name}
                        </div>
                      )}

                      {isEditing && (
                        <button
                          type="button"
                          className="btn text-white mt-3"
                          onClick={handleUploadRestaurantImage}
                          disabled={!restaurantImageFile || uploadingImage}
                          style={{
                            backgroundColor: PURPLE,
                            borderRadius: "9px",
                            padding: "10px 18px",
                            fontWeight: "600",
                          }}
                        >
                          {uploadingImage
                            ? "Uploading Photo..."
                            : "Upload Restaurant Photo"}
                        </button>
                      )}

                      {!isEditing && (
                        <small className="text-muted d-block mt-2">
                          Click Edit Profile to change your restaurant photo.
                        </small>
                      )}
                    </div>
                  </div>

                  {/* OPENING HOURS */}

                  <div className="col-12">
                    <h6 className="fw-bold mt-2" style={{ color: PURPLE }}>
                      Opening & Closing Timings
                    </h6>
                    <hr />
                  </div>

                  <div className="col-12 col-md-6">
                    <label htmlFor="openingTime" className="form-label fw-semibold" style={labelStyle}>
                      Opening Time
                    </label>
                    <input
                      id="openingTime"
                      name="openingTime"
                      type="time"
                      className="form-control"
                      value={profile.openingTime}
                      onChange={handleChange}
                      style={inputStyle}
                    />
                  </div>

                  <div className="col-12 col-md-6">
                    <label htmlFor="closingTime" className="form-label fw-semibold" style={labelStyle}>
                      Closing Time
                    </label>
                    <input
                      id="closingTime"
                      name="closingTime"
                      type="time"
                      className="form-control"
                      value={profile.closingTime}
                      onChange={handleChange}
                      style={inputStyle}
                    />
                  </div>

                  <div className="col-12 col-md-6">
                    <label htmlFor="openingHours" className="form-label fw-semibold" style={labelStyle}>
                      Opening Hours
                    </label>
                    <input
                      id="openingHours"
                      name="openingHours"
                      type="text"
                      className="form-control"
                      value={profile.openingHours}
                      onChange={handleChange}
                      placeholder="Example: Monday - Sunday"
                      style={inputStyle}
                    />
                    <small className="text-muted">
                      Enter the days or schedule when your restaurant operates.
                    </small>
                  </div>

                  <div className="col-12 col-md-6">
                    <div
                      className="form-check form-switch p-3 rounded-3"
                      style={{
                        backgroundColor: "#f8f4ff",
                        border: "1px solid #e4d7fa",
                      }}
                    >
                      <input
                        id="open"
                        type="checkbox"
                        className="form-check-input ms-0 me-2"
                        checked={profile.open}
                        onChange={handleOpenStatusChange}
                        disabled={!isEditing || saving}
                      />
                      <label htmlFor="open" className="form-check-label fw-semibold" style={labelStyle}>
                        Restaurant Currently Open
                      </label>
                      <div className="small text-secondary mt-1">
                        {profile.open
                          ? "Customers can see the restaurant as open."
                          : "Customers can see the restaurant as closed."}
                      </div>
                    </div>
                  </div>

                  {/* DELIVERY INFORMATION */}

                  <div className="col-12">
                    <h6 className="fw-bold mt-2" style={{ color: PURPLE }}>
                      Delivery Information
                    </h6>
                    <hr />
                  </div>

                  <div className="col-12 col-md-6">
                    <label htmlFor="deliveryTimeMinutes" className="form-label fw-semibold" style={labelStyle}>
                      Estimated Delivery Time (minutes) *
                    </label>
                    <input
                      id="deliveryTimeMinutes"
                      name="deliveryTimeMinutes"
                      type="number"
                      min="1"
                      step="1"
                      className="form-control"
                      value={profile.deliveryTimeMinutes}
                      onChange={handleChange}
                      required
                      style={inputStyle}
                    />
                    <small className="text-muted">
                      Adjust the estimate when orders may take longer.
                    </small>
                  </div>

                  <div className="col-12 col-md-6">
                    <label htmlFor="deliveryCharge" className="form-label fw-semibold" style={labelStyle}>
                      Delivery Charge (₹) *
                    </label>
                    <input
                      id="deliveryCharge"
                      name="deliveryCharge"
                      type="number"
                      min="0"
                      step="0.01"
                      className="form-control"
                      value={profile.deliveryCharge}
                      onChange={handleChange}
                      required
                      disabled={!isEditing || saving || profile.freeDelivery}
                      style={inputStyle}
                    />
                    <small className="text-muted">
                      You can adjust this for rainy weather or other conditions.
                    </small>
                  </div>

                  <div className="col-12 col-md-6">
                    <div
                      className="form-check form-switch p-3 rounded-3"
                      style={{
                        backgroundColor: "#f8f4ff",
                        border: "1px solid #e4d7fa",
                      }}
                    >
                      <input
                        id="freeDelivery"
                        type="checkbox"
                        className="form-check-input ms-0 me-2"
                        checked={profile.freeDelivery}
                        onChange={handleFreeDeliveryChange}
                        disabled={!isEditing || saving}
                      />
                      <label htmlFor="freeDelivery" className="form-check-label fw-semibold" style={labelStyle}>
                        Offer Free Delivery
                      </label>
                      <div className="small text-secondary mt-1">
                        {profile.freeDelivery
                          ? "Customers will see free delivery."
                          : "Customers will pay the delivery charge shown above."}
                      </div>
                    </div>
                  </div>

                  <div className="col-12 col-md-6">
                    <label htmlFor="rating" className="form-label fw-semibold" style={labelStyle}>
                      Rating (0–5)
                    </label>
                    <input
                      id="rating"
                      name="rating"
                      type="number"
                      className="form-control"
                      min="0"
                      max="5"
                      step="0.1"
                      value={profile.rating}
                      onChange={handleChange}
                      required
                      style={inputStyle}
                    />
                    <small className="text-muted">
                      Set the displayed rating from 0.0 to 5.0.
                    </small>
                    <div className="mt-2">
                      <span style={{ color: "#e5a100", fontSize: "22px" }}>
                        {"★".repeat(
                          Math.max(
                            0,
                            Math.min(5, Math.round(Number(profile.rating) || 0))
                          )
                        )}
                      </span>
                      <span className="ms-2 fw-bold">
                        {Number(profile.rating).toFixed(1)} / 5.0
                      </span>
                    </div>
                  </div>

                  {/* ACCOUNT STATUS */}

                  <div className="col-12">
                    <h6 className="fw-bold mt-2" style={{ color: PURPLE }}>
                      Account Status
                    </h6>
                    <hr />
                    <span
                      className="badge rounded-pill px-3 py-2"
                      style={{
                        backgroundColor: profile.active ? "#dff7e8" : "#e9ecef",
                        color: profile.active ? "#187442" : "#495057",
                      }}
                    >
                      {profile.active ? "● Active" : "● Inactive"}
                    </span>
                  </div>
                </div>
              </fieldset>

              <div className="d-flex flex-wrap gap-2 mt-5 pt-3 border-top">
                {!isEditing ? (
                  <button
                    type="button"
                    className="btn text-white px-4"
                    onClick={handleEdit}
                    style={{
                      backgroundColor: PURPLE,
                      border: `1px solid ${PURPLE}`,
                      borderRadius: "9px",
                      padding: "10px 18px",
                    }}
                  >
                    ✎ Edit Profile
                  </button>
                ) : (
                  <>
                    <button
                      type="submit"
                      className="btn text-white px-4"
                      disabled={saving}
                      style={{
                        backgroundColor: PURPLE,
                        border: `1px solid ${PURPLE}`,
                        borderRadius: "9px",
                        padding: "10px 18px",
                      }}
                    >
                      {saving ? "Saving..." : "Save Changes"}
                    </button>

                    <button
                      type="button"
                      className="btn px-4"
                      onClick={handleCancel}
                      disabled={saving || uploadingImage}
                      style={{
                        color: DARK,
                        backgroundColor: "#f1e8ff",
                        border: "1px solid #d9c7ff",
                        borderRadius: "9px",
                        padding: "10px 18px",
                      }}
                    >
                      Cancel
                    </button>
                  </>
                )}
              </div>
            </form>
          </div>
        </div>

        {/* FSSAI LICENCE SECTION */}

        <div
          className="card border-0 overflow-hidden mb-4"
          style={{
            borderRadius: "16px",
            boxShadow: "0 8px 28px rgba(53, 16, 120, 0.09)",
          }}
        >
          <div
            className="card-header text-white py-3 px-4"
            style={{
              background: `linear-gradient(110deg, ${DARK}, ${PURPLE})`,
              border: "none",
            }}
          >
            <h5 className="mb-1 fw-bold">
              FSSAI Licence Details
            </h5>
            <small>
              View and manage your restaurant's food licence information.
            </small>
          </div>

          <div className="card-body p-3 p-md-4 p-lg-5">
            {fssaiError && (
              <div className="alert alert-danger" role="alert">
                {fssaiError}
              </div>
            )}

            {fssaiMessage && (
              <div className="alert alert-success" role="status">
                {fssaiMessage}
              </div>
            )}

            <form onSubmit={handleSaveFssai}>
              <div className="row g-4">

                <div className="col-12">
                  <label
                    htmlFor="fssaiLicenseNumber"
                    className="form-label fw-semibold"
                    style={labelStyle}
                  >
                    FSSAI Licence Number *
                  </label>

                  <input
                    id="fssaiLicenseNumber"
                    name="fssaiLicenseNumber"
                    type="text"
                    inputMode="numeric"
                    maxLength={14}
                    pattern="[0-9]{14}"
                    className="form-control"
                    value={fssai.fssaiLicenseNumber}
                    onChange={(event) => {
                      const value = event.target.value
                        .replace(/\D/g, "")
                        .slice(0, 14);

                      setFssai((previous) => ({
                        ...previous,
                        fssaiLicenseNumber: value,
                      }));

                      setFssaiError("");
                      setFssaiMessage("");
                    }}
                    placeholder="Enter 14-digit FSSAI number"
                    required
                    disabled={!isEditingFssai || savingFssai}
                    style={{
                      ...inputStyle,
                      backgroundColor: !isEditingFssai ? "#f3f0f8" : "#fff",
                    }}
                  />

                  <small className="text-muted">
                    Enter exactly 14 digits.
                  </small>
                </div>

                <div className="col-12 col-md-6">
                  <label
                    htmlFor="fssaiValidFrom"
                    className="form-label fw-semibold"
                    style={labelStyle}
                  >
                    Valid From *
                  </label>

                  <input
                    id="fssaiValidFrom"
                    name="fssaiValidFrom"
                    type="date"
                    className="form-control"
                    value={fssai.fssaiValidFrom}
                    onChange={handleFssaiChange}
                    required
                    disabled={!isEditingFssai || savingFssai}
                    style={{
                      ...inputStyle,
                      backgroundColor: !isEditingFssai ? "#f3f0f8" : "#fff",
                    }}
                  />
                </div>

                <div className="col-12 col-md-6">
                  <label
                    htmlFor="fssaiValidUntil"
                    className="form-label fw-semibold"
                    style={labelStyle}
                  >
                    Valid Until *
                  </label>

                  <input
                    id="fssaiValidUntil"
                    name="fssaiValidUntil"
                    type="date"
                    className="form-control"
                    value={fssai.fssaiValidUntil}
                    onChange={handleFssaiChange}
                    min={fssai.fssaiValidFrom || undefined}
                    required
                    disabled={!isEditingFssai || savingFssai}
                    style={{
                      ...inputStyle,
                      backgroundColor: !isEditingFssai ? "#f3f0f8" : "#fff",
                    }}
                  />
                </div>

                {/* VERIFICATION STATUS */}

                <div className="col-12">
                  <div
                    className="p-3 rounded-3"
                    style={{
                      background: "#f8f4ff",
                      border: "1px solid #e4d7fa",
                    }}
                  >
                    <div className="fw-semibold mb-2" style={{ color: DARK }}>
                      Verification Status
                    </div>

                    <span
                      className="badge rounded-pill px-3 py-2"
                      style={statusStyle}
                    >
                      {status}
                    </span>
                  </div>
                </div>

                {/* EXISTING DOCUMENT */}

                <div className="col-12">
                  <div
                    className="p-3 rounded-3"
                    style={{
                      background: "#f8f4ff",
                      border: "1px solid #e4d7fa",
                    }}
                  >
                    <div className="fw-semibold mb-2" style={{ color: DARK }}>
                      FSSAI Certificate
                    </div>

                    {fssai.fssaiDocumentUploaded ? (
                      <>
                        <div className="alert alert-success mb-3">
                          ✓ FSSAI document already uploaded.
                        </div>

                        {!isEditingFssai && (
                          <button
                            type="button"
                            className="btn text-white"
                            onClick={handleViewUploadedFssai}
                            disabled={loadingFssaiDocument}
                            style={{
                              backgroundColor: PURPLE,
                              borderRadius: "9px",
                              fontWeight: "600",
                              padding: "10px 18px",
                            }}
                          >
                            {loadingFssaiDocument
                              ? "Loading Document..."
                              : "View Uploaded Document"}
                          </button>
                        )}
                      </>
                    ) : (
                      <div className="alert alert-warning mb-0">
                        No FSSAI document has been uploaded yet.
                      </div>
                    )}

                    {isEditingFssai && (
                      <div className="mt-3">
                        <label
                          htmlFor="fssaiDocument"
                          className="form-label fw-semibold"
                          style={labelStyle}
                        >
                          {fssai.fssaiDocumentUploaded
                            ? "Replace FSSAI Certificate (Optional)"
                            : "Upload FSSAI Certificate *"}
                        </label>

                        <input
                          id="fssaiDocument"
                          name="fssaiDocument"
                          type="file"
                          className="form-control"
                          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                          onChange={handleFssaiFileChange}
                          disabled={savingFssai}
                          style={inputStyle}
                        />

                        <small className="text-muted d-block mt-2">
                          Allowed formats: PDF, JPG, JPEG and PNG. Maximum size: 10 MB.
                          {fssai.fssaiDocumentUploaded
                            ? " Leave this empty to keep your existing certificate."
                            : " Please select your FSSAI certificate."}
                        </small>

                        {fssaiFile && (
                          <div className="mt-2 small text-success">
                            Selected file: {fssaiFile.name}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* DOCUMENT PREVIEW */}

                {fssaiPreviewUrl && (
                  <div className="col-12">
                    <div
                      className="p-3 rounded-3"
                      style={{
                        background: "#fff",
                        border: "1px solid #d9c7ff",
                      }}
                    >
                      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                        <h6 className="fw-bold mb-0" style={{ color: DARK }}>
                          FSSAI Document Preview
                        </h6>

                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => {
                            setFssaiPreviewUrl("");
                            setFssaiPreviewType("");
                          }}
                        >
                          Close Preview
                        </button>
                      </div>

                      {fssaiPreviewType === "application/pdf" ? (
                        <iframe
                          src={fssaiPreviewUrl}
                          title="FSSAI Certificate PDF Preview"
                          style={{
                            width: "100%",
                            height: "600px",
                            border: "1px solid #ddd",
                            borderRadius: "10px",
                          }}
                        />
                      ) : (
                        <img
                          src={fssaiPreviewUrl}
                          alt="FSSAI Certificate Preview"
                          style={{
                            display: "block",
                            maxWidth: "100%",
                            maxHeight: "600px",
                            objectFit: "contain",
                            margin: "0 auto",
                            borderRadius: "10px",
                          }}
                        />
                      )}
                    </div>
                  </div>
                )}

                {/* INFORMATION */}

                <div className="col-12">
                  <div
                    className="p-3 rounded-3"
                    style={{
                      background: "#f8f4ff",
                      border: "1px solid #e4d7fa",
                    }}
                  >
                    <div className="fw-semibold mb-1" style={{ color: DARK }}>
                      Important
                    </div>

                    <small className="text-secondary">
                      After you save your FSSAI details, the verification
                      status will be set to PENDING. Your administrator can
                      review the submitted licence information.
                    </small>
                  </div>
                </div>

                {/* EDIT / SAVE / CANCEL BUTTONS */}

                <div className="col-12">
                  {!isEditingFssai ? (
                    <button
                      type="button"
                      className="btn text-white px-4"
                      onClick={handleEditFssai}
                      style={{
                        backgroundColor: PURPLE,
                        border: `1px solid ${PURPLE}`,
                        borderRadius: "9px",
                        padding: "11px 20px",
                        fontWeight: "600",
                      }}
                    >
                      ✎ Edit FSSAI Details
                    </button>
                  ) : (
                    <div className="d-flex flex-wrap gap-2">
                      <button
                        type="submit"
                        className="btn text-white px-4"
                        disabled={savingFssai}
                        style={{
                          backgroundColor: PURPLE,
                          border: `1px solid ${PURPLE}`,
                          borderRadius: "9px",
                          padding: "11px 20px",
                          fontWeight: "600",
                        }}
                      >
                        {savingFssai
                          ? "Saving FSSAI Details..."
                          : "Save Changes"}
                      </button>

                      <button
                        type="button"
                        className="btn px-4"
                        onClick={handleCancelFssai}
                        disabled={savingFssai}
                        style={{
                          color: DARK,
                          backgroundColor: "#f1e8ff",
                          border: "1px solid #d9c7ff",
                          borderRadius: "9px",
                          padding: "11px 20px",
                          fontWeight: "600",
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>

        <p className="text-center text-secondary small mt-4 mb-0">
          Food Xpress · Good Food · Happy Mood
        </p>
      </main>
    </div>
  );
}

export default RestaurantProfile;
