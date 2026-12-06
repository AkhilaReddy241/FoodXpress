
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV
    ? "http://localhost:8080"
    : "https://foodxpress-fmpb.onrender.com");

const PURPLE = "#641bc2";
const DARK_PURPLE = "#351078";

function getToken() {
  return (
    localStorage.getItem("adminToken") ||
    sessionStorage.getItem("adminToken") ||
    localStorage.getItem("token") ||
    sessionStorage.getItem("token")
  );
}

function getReviewId(review) {
  return review?.id ?? review?.reviewId;
}

function getRating(review) {
  const rating = Number(review?.rating);
  return Number.isFinite(rating) ? rating : 0;
}

function getCustomerName(review) {
  return (
    review?.customerName ||
    review?.customer?.name ||
    review?.customer?.fullName ||
    "Customer"
  );
}

function getRestaurantName(review) {
  return (
    review?.restaurantName ||
    review?.restaurant?.name ||
    review?.foodItem?.restaurantName ||
    review?.food?.restaurantName ||
    "Restaurant"
  );
}

function getFoodName(review) {
  return (
    review?.foodItemName ||
    review?.foodName ||
    review?.itemName ||
    review?.foodItem?.name ||
    review?.food?.name ||
    review?.item?.name ||
    "Food item not available"
  );
}

function getComment(review) {
  return (
    review?.feedback ||
    review?.review ||
    review?.comment ||
    review?.message ||
    review?.description ||
    "No review comment"
  );
}

function getReviewDate(review) {
  const value = review?.createdAt || review?.updatedAt;

  if (!value) return "Date not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date not available";
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Stars({ rating }) {
  return (
    <span className="text-nowrap" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <span
          key={star}
          className="fs-5"
          style={{
            color: star <= rating ? "#f4ad25" : "#d9d3e1",
          }}
        >
          ★
        </span>
      ))}
    </span>
  );
}

export default function AdminRatingReviews() {
  const navigate = useNavigate();

  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [ratingFilter, setRatingFilter] = useState("all");
  const [selectedReview, setSelectedReview] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  // Load all food item reviews
  const fetchReviews = useCallback(async () => {
    setLoading(true);
    setError("");
    setNotice("");

    const token = getToken();

    if (!token) {
      setError("Admin token not found. Please log in again.");
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/reviews/admin/all`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        }
      );

      if (response.status === 401 || response.status === 403) {
        throw new Error(
          "You are not authorized to view reviews. Please log in again with your Admin account."
        );
      }

      if (!response.ok) {
        throw new Error(`Unable to load reviews (${response.status}).`);
      }

      const data = await response.json();

      const reviewList = Array.isArray(data)
        ? data
        : data?.reviews || data?.content || data?.data || [];

      if (!Array.isArray(reviewList)) {
        throw new Error("The server returned an invalid reviews response.");
      }

      setReviews(reviewList);
    } catch (err) {
      console.error("Admin food reviews loading error:", err);
      setError(err.message || "Unable to load food reviews.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  // Review statistics
  const stats = useMemo(() => {
    const total = reviews.length;

    const average =
      total > 0
        ? reviews.reduce((sum, review) => sum + getRating(review), 0) /
          total
        : 0;

    const fiveStar = reviews.filter(
      (review) => getRating(review) === 5
    ).length;

    const lowStar = reviews.filter(
      (review) => getRating(review) <= 2
    ).length;

    return {
      total,
      average: average.toFixed(1),
      fiveStar,
      lowStar,
    };
  }, [reviews]);

  // Search and rating filter
  const filteredReviews = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return reviews.filter((review) => {
      const matchesRating =
        ratingFilter === "all" ||
        getRating(review) === Number(ratingFilter);

      const searchableText = [
        getCustomerName(review),
        getRestaurantName(review),
        getFoodName(review),
        getComment(review),
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        !searchText || searchableText.includes(searchText);

      return matchesRating && matchesSearch;
    });
  }, [reviews, search, ratingFilter]);

  // Delete a review
  const handleDelete = async (review) => {
    const reviewId = getReviewId(review);

    if (reviewId == null) {
      setError("Review ID is missing. This review cannot be deleted.");
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to delete this food item review? This action cannot be undone."
    );

    if (!confirmed) return;

    const token = getToken();

    if (!token) {
      setError("Admin token not found. Please log in again.");
      return;
    }

    setDeletingId(reviewId);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/reviews/admin/${reviewId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        }
      );

      if (response.status === 401 || response.status === 403) {
        throw new Error(
          "You are not authorized to delete this review."
        );
      }

      if (!response.ok) {
        throw new Error(`Unable to delete review (${response.status}).`);
      }

      setReviews((previous) =>
        previous.filter(
          (item) => String(getReviewId(item)) !== String(reviewId)
        )
      );

      setSelectedReview((previous) =>
        previous && String(getReviewId(previous)) === String(reviewId)
          ? null
          : previous
      );

      setNotice("Food item review deleted successfully.");
    } catch (err) {
      console.error("Delete food review error:", err);
      setError(err.message || "Unable to delete review.");
    } finally {
      setDeletingId(null);
    }
  };

  const closeModal = () => setSelectedReview(null);

  return (
    <div
      className="min-vh-100"
      style={{ backgroundColor: "#f6f3fb" }}
    >
      {/* Navbar */}
      <nav
        className="navbar navbar-expand-lg navbar-dark shadow-sm"
        style={{ backgroundColor: DARK_PURPLE }}
      >
        <div className="container-fluid px-3 px-lg-5">
          <Link
            to="/admin/dashboard"
            className="navbar-brand fw-bold d-flex align-items-center gap-2"
          >
            <span style={{ fontSize: "27px" }}>♨</span>
            <span>Food Xpress</span>
            <span className="badge bg-light text-dark">ADMIN</span>
          </Link>

          <button
            type="button"
            className="btn btn-light"
            onClick={() => navigate("/admin/dashboard")}
          >
            Back to Dashboard
          </button>
        </div>
      </nav>

      <main className="container-fluid px-3 px-lg-5 py-4">
        {/* Heading */}
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
          <div>
            <div
              className="small fw-bold mb-2"
              style={{ color: PURPLE, letterSpacing: "1.5px" }}
            >
              ADMIN MANAGEMENT
            </div>

            <h2 className="fw-bold mb-2" style={{ color: DARK_PURPLE }}>
              Food Ratings &amp; Reviews
            </h2>

            <p className="text-secondary mb-0">
              View and manage customer ratings and reviews for individual food items.
            </p>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <Link
              to="/admin/reviews/analytics"
              className="btn text-white px-4"
              style={{ backgroundColor: DARK_PURPLE }}
            >
              📊 View Analytics
            </Link>

            <button
              type="button"
              className="btn text-white px-4"
              style={{ backgroundColor: PURPLE }}
              onClick={fetchReviews}
              disabled={loading}
            >
              {loading ? "Loading..." : "↻ Refresh"}
            </button>
          </div>
        </div>

        {/* Alerts */}
        {error && (
          <div
            className="alert alert-danger alert-dismissible fade show"
            role="alert"
          >
            {error}
            <button
              type="button"
              className="btn-close"
              onClick={() => setError("")}
              aria-label="Close"
            />
          </div>
        )}

        {notice && (
          <div
            className="alert alert-success alert-dismissible fade show"
            role="status"
          >
            {notice}
            <button
              type="button"
              className="btn-close"
              onClick={() => setNotice("")}
              aria-label="Close"
            />
          </div>
        )}

        {/* Statistics */}
        <div className="row g-3 mb-4">
          {[
            {
              label: "Total Food Reviews",
              value: stats.total,
              icon: "📝",
            },
            {
              label: "Average Food Rating",
              value: `${stats.average} / 5`,
              icon: "⭐",
            },
            {
              label: "5-Star Reviews",
              value: stats.fiveStar,
              icon: "🌟",
            },
            {
              label: "Low Ratings (1–2)",
              value: stats.lowStar,
              icon: "⚠️",
            },
          ].map((item) => (
            <div className="col-12 col-sm-6 col-xl-3" key={item.label}>
              <div className="card border-0 shadow-sm h-100 rounded-3">
                <div className="card-body d-flex align-items-center gap-3 p-4">
                  <div
                    className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0"
                    style={{
                      width: "52px",
                      height: "52px",
                      backgroundColor: "#f1e9ff",
                      fontSize: "24px",
                    }}
                  >
                    {item.icon}
                  </div>

                  <div>
                    <p className="text-secondary small mb-1">
                      {item.label}
                    </p>
                    <h3
                      className="fw-bold mb-0"
                      style={{ color: DARK_PURPLE }}
                    >
                      {item.value}
                    </h3>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Food Item Reviews Table */}
        <div className="card border-0 shadow-sm rounded-3">
          <div className="card-body p-3 p-md-4">
            <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3 mb-4">
              <div>
                <h5 className="fw-bold mb-1" style={{ color: DARK_PURPLE }}>
                  Customer Food Reviews
                </h5>

                <p className="text-secondary small mb-0">
                  Showing {filteredReviews.length} of {reviews.length} reviews
                </p>
              </div>

              <div className="d-flex flex-column flex-sm-row gap-2">
                <input
                  type="search"
                  className="form-control"
                  style={{ minWidth: "230px" }}
                  placeholder="Search food, customer, restaurant..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label="Search food reviews"
                />

                <select
                  className="form-select"
                  style={{ minWidth: "145px" }}
                  value={ratingFilter}
                  onChange={(event) => setRatingFilter(event.target.value)}
                  aria-label="Filter by rating"
                >
                  <option value="all">All Ratings</option>
                  <option value="5">5 Stars</option>
                  <option value="4">4 Stars</option>
                  <option value="3">3 Stars</option>
                  <option value="2">2 Stars</option>
                  <option value="1">1 Star</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="text-center py-5">
                <div
                  className="spinner-border"
                  style={{ color: PURPLE }}
                  role="status"
                >
                  <span className="visually-hidden">Loading...</span>
                </div>

                <p className="text-secondary mt-3 mb-0">
                  Loading food item reviews...
                </p>
              </div>
            ) : filteredReviews.length === 0 ? (
              <div className="text-center py-5">
                <div className="display-4 mb-3">⭐</div>

                <h5 className="fw-bold" style={{ color: DARK_PURPLE }}>
                  No food reviews found
                </h5>

                <p className="text-secondary mb-0">
                  {reviews.length === 0
                    ? "There are no food item reviews yet."
                    : "Try changing your search or rating filter."}
                </p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead>
                    <tr className="table-light">
                      <th className="text-nowrap">Customer</th>
                      <th className="text-nowrap">Food Item</th>
                      <th className="text-nowrap">Restaurant</th>
                      <th className="text-nowrap">Rating</th>
                      <th>Review</th>
                      <th className="text-nowrap">Date</th>
                      <th className="text-nowrap">Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredReviews.map((review, index) => {
                      const reviewId = getReviewId(review);
                      const rating = getRating(review);

                      return (
                        <tr key={reviewId ?? index}>
                          <td>
                            <div className="fw-semibold text-dark">
                              {getCustomerName(review)}
                            </div>
                          </td>

                          <td>
                            <span className="fw-semibold">
                              {getFoodName(review)}
                            </span>
                          </td>

                          <td>{getRestaurantName(review)}</td>

                          <td>
                            <Stars rating={rating} />
                            <div className="small text-secondary">
                              {rating}/5
                            </div>
                          </td>

                          <td style={{ minWidth: "180px", maxWidth: "260px" }}>
                            <span
                              className="d-inline-block text-truncate"
                              style={{ maxWidth: "240px" }}
                              title={getComment(review)}
                            >
                              {getComment(review)}
                            </span>
                          </td>

                          <td className="small text-secondary">
                            {getReviewDate(review)}
                          </td>

                          <td>
                            <div className="d-flex gap-2">
                              <button
                                type="button"
                                className="btn btn-sm"
                                style={{
                                  color: PURPLE,
                                  backgroundColor: "#eee5ff",
                                }}
                                onClick={() => setSelectedReview(review)}
                              >
                                View
                              </button>

                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger"
                                onClick={() => handleDelete(review)}
                                disabled={
                                  deletingId != null &&
                                  String(deletingId) === String(reviewId)
                                }
                              >
                                {String(deletingId) === String(reviewId)
                                  ? "Deleting..."
                                  : "Delete"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Review Details Modal */}
      {selectedReview && (
        <div
          className="modal show d-block"
          tabIndex="-1"
          role="dialog"
          aria-modal="true"
          onClick={closeModal}
          style={{ backgroundColor: "rgba(20, 10, 35, 0.6)" }}
        >
          <div
            className="modal-dialog modal-dialog-centered modal-dialog-scrollable"
            role="document"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-content border-0 shadow rounded-4">
              <div
                className="modal-header text-white"
                style={{ backgroundColor: DARK_PURPLE }}
              >
                <div>
                  <div className="small text-white-50">
                    FOOD ITEM FEEDBACK
                  </div>

                  <h5 className="modal-title fw-bold">
                    Review Details
                  </h5>
                </div>

                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={closeModal}
                  aria-label="Close"
                />
              </div>

              <div className="modal-body p-4">
                <div className="row g-3">
                  <div className="col-5 text-secondary">Customer</div>
                  <div className="col-7 fw-semibold text-end">
                    {getCustomerName(selectedReview)}
                  </div>

                  <div className="col-5 text-secondary">Food Item</div>
                  <div className="col-7 fw-semibold text-end">
                    {getFoodName(selectedReview)}
                  </div>

                  <div className="col-5 text-secondary">Restaurant</div>
                  <div className="col-7 fw-semibold text-end">
                    {getRestaurantName(selectedReview)}
                  </div>

                  <div className="col-5 text-secondary">Rating</div>
                  <div className="col-7 text-end">
                    <Stars rating={getRating(selectedReview)} />
                    <span className="ms-2 fw-semibold">
                      {getRating(selectedReview)}/5
                    </span>
                  </div>

                  <div className="col-5 text-secondary">Date</div>
                  <div className="col-7 fw-semibold text-end">
                    {getReviewDate(selectedReview)}
                  </div>

                  <div className="col-12 mt-4">
                    <div
                      className="rounded-3 p-3"
                      style={{ backgroundColor: "#f6f3fb" }}
                    >
                      <div
                        className="fw-bold mb-2"
                        style={{ color: DARK_PURPLE }}
                      >
                        Review Comment
                      </div>

                      <p className="mb-0 text-secondary">
                        {getComment(selectedReview)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closeModal}
                >
                  Close
                </button>

                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => handleDelete(selectedReview)}
                  disabled={deletingId != null}
                >
                  Delete Review
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer
        className="text-center text-white py-4 mt-5"
        style={{ backgroundColor: DARK_PURPLE }}
      >
        <h6 className="fw-bold mb-1">♨ Food Xpress</h6>

        <small className="text-white-50">
          Admin Panel — Manage food item ratings and customer feedback.
        </small>
      </footer>
    </div>
  );
}
