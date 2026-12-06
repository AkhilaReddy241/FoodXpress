
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV
    ? "http://localhost:8080"
    : "https://foodxpress-fmpb.onrender.com");

const PURPLE = "#641bc2";
const DARK_PURPLE = "#351078";

const getToken = () =>
  localStorage.getItem("adminToken") ||
  sessionStorage.getItem("adminToken") ||
  localStorage.getItem("token") ||
  sessionStorage.getItem("token");

const getCustomerName = (review) =>
  review?.customerName ||
  review?.customer?.name ||
  review?.customer?.fullName ||
  "Customer";

const getFoodName = (review) =>
  review?.foodItemName ||
  review?.foodName ||
  review?.itemName ||
  review?.foodItem?.name ||
  review?.food?.name ||
  review?.item?.name ||
  "Food item not available";

const getRestaurantName = (review) =>
  review?.restaurantName ||
  review?.restaurant?.restaurantName ||
  review?.restaurant?.name ||
  review?.foodItem?.restaurantName ||
  review?.food?.restaurantName ||
  review?.foodItem?.restaurant?.name ||
  review?.food?.restaurant?.name ||
  "Restaurant";

const getFeedback = (review) =>
  review?.feedback ||
  review?.comment ||
  review?.reviewText ||
  review?.review ||
  review?.description ||
  "";

const getReviewDate = (review) =>
  review?.createdAt || review?.updatedAt || review?.date || null;

const getRating = (review) => {
  const rating = Number(review?.rating);
  return Number.isFinite(rating) ? rating : 0;
};

const getRatingLabel = (rating) => {
  if (rating >= 4) return "Positive";
  if (rating === 3) return "Neutral";
  return "Negative";
};

const formatDate = (dateValue) => {
  if (!dateValue) return "N/A";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) return "N/A";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

function AdminReviewAnalytics() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [ratingFilter, setRatingFilter] = useState("ALL");
  const [selectedReview, setSelectedReview] = useState(null);

  // Fetch food item reviews
  const fetchReviews = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const token = getToken();

      if (!token) {
        throw new Error("Admin token not found. Please log in again.");
      }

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
          "You are not authorized to view review analytics. Please log in again."
        );
      }

      if (!response.ok) {
        const message = await response.text();
        throw new Error(
          message || `Unable to load reviews (${response.status})`
        );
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
      console.error("Review analytics loading error:", err);
      setError(err.message || "Unable to load review analytics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  // Overall review statistics
  const statistics = useMemo(() => {
    const total = reviews.length;

    const average =
      total > 0
        ? reviews.reduce(
            (sum, review) => sum + getRating(review),
            0
          ) / total
        : 0;

    const positive = reviews.filter(
      (review) => getRating(review) >= 4
    ).length;

    const neutral = reviews.filter(
      (review) => getRating(review) === 3
    ).length;

    const negative = reviews.filter(
      (review) => getRating(review) >= 1 && getRating(review) <= 2
    ).length;

    return {
      total,
      average: average.toFixed(1),
      positive,
      neutral,
      negative,
    };
  }, [reviews]);

  // Rating distribution
  const ratingDistribution = useMemo(() => {
    return [5, 4, 3, 2, 1].map((rating) => ({
      rating,
      count: reviews.filter(
        (review) => getRating(review) === rating
      ).length,
    }));
  }, [reviews]);

  // Search by customer, food, restaurant and feedback
  const filteredReviews = useMemo(() => {
    const searchValue = search.trim().toLowerCase();

    return reviews.filter((review) => {
      const customer = getCustomerName(review).toLowerCase();
      const food = getFoodName(review).toLowerCase();
      const restaurant = getRestaurantName(review).toLowerCase();
      const feedback = getFeedback(review).toLowerCase();

      const matchesSearch =
        !searchValue ||
        customer.includes(searchValue) ||
        food.includes(searchValue) ||
        restaurant.includes(searchValue) ||
        feedback.includes(searchValue);

      const matchesRating =
        ratingFilter === "ALL" ||
        getRating(review) === Number(ratingFilter);

      return matchesSearch && matchesRating;
    });
  }, [reviews, search, ratingFilter]);

  // Export food item feedback to CSV
  const exportCSV = () => {
    if (filteredReviews.length === 0) {
      alert("There are no food item feedback records to export.");
      return;
    }

    const headers = [
      "Customer",
      "Food Item",
      "Restaurant",
      "Rating",
      "Feedback",
      "Date",
      "Sentiment",
    ];

    const escapeCSV = (value) =>
      `"${String(value ?? "").replace(/"/g, '""')}"`;

    const rows = filteredReviews.map((review) => [
      getCustomerName(review),
      getFoodName(review),
      getRestaurantName(review),
      getRating(review),
      getFeedback(review),
      formatDate(getReviewDate(review)),
      getRatingLabel(getRating(review)),
    ]);

    const csvContent = [
      headers.map(escapeCSV).join(","),
      ...rows.map((row) => row.map(escapeCSV).join(",")),
    ].join("\n");

    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "food-xpress-food-item-reviews.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  };

  const percentage = (value) =>
    statistics.total > 0
      ? Math.round((value / statistics.total) * 100)
      : 0;

  const getSentimentClass = (rating) => {
    if (Number(rating) >= 4) return "bg-success";
    if (Number(rating) === 3) return "bg-warning text-dark";
    return "bg-danger";
  };

  return (
    <div className="min-vh-100 bg-light">
      {/* Navbar */}
      <nav
        className="navbar navbar-expand-lg navbar-dark shadow"
        style={{ backgroundColor: DARK_PURPLE }}
      >
        <div className="container-fluid px-3 px-lg-5">
          <Link
            to="/admin/dashboard"
            className="navbar-brand fw-bold fs-4 text-white"
          >
            ♨ Food Xpress
          </Link>

          <div className="d-flex gap-2 flex-wrap">
            <Link
              to="/admin/reviews"
              className="btn btn-outline-light btn-sm"
            >
              Ratings &amp; Reviews
            </Link>

            <button
              type="button"
              className="btn btn-light btn-sm fw-semibold"
              onClick={fetchReviews}
              disabled={loading}
            >
              {loading ? "Loading..." : "↻ Refresh"}
            </button>
          </div>
        </div>
      </nav>

      <main className="container-fluid px-3 px-lg-5 py-4">
        {/* Heading */}
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div>
            <div
              className="small fw-bold mb-2"
              style={{ color: PURPLE, letterSpacing: "1.5px" }}
            >
              ADMIN ANALYTICS
            </div>

            <h2 className="fw-bold mb-1" style={{ color: DARK_PURPLE }}>
              Food Review Analytics
            </h2>

            <p className="text-muted mb-0">
              Analyze customer ratings and feedback for individual food items.
            </p>
          </div>

          <button
            type="button"
            className="btn text-white fw-semibold"
            style={{ backgroundColor: PURPLE }}
            onClick={exportCSV}
            disabled={filteredReviews.length === 0}
          >
            ↓ Export Food Reviews CSV
          </button>
        </div>

        {error && (
          <div className="alert alert-danger" role="alert">
            {error}

            <button
              type="button"
              className="btn btn-sm btn-outline-danger ms-3"
              onClick={fetchReviews}
            >
              Try Again
            </button>
          </div>
        )}

        {/* Analytics cards */}
        <div className="row g-3 mb-4">
          {[
            {
              title: "Total Food Reviews",
              value: statistics.total,
              icon: "📝",
            },
            {
              title: "Average Food Rating",
              value: `${statistics.average} / 5`,
              icon: "⭐",
            },
            {
              title: "Positive Reviews",
              value: statistics.positive,
              icon: "😊",
            },
            {
              title: "Negative Reviews",
              value: statistics.negative,
              icon: "☹️",
            },
          ].map((item) => (
            <div className="col-12 col-sm-6 col-xl-3" key={item.title}>
              <div className="card border-0 shadow-sm h-100">
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-center">
                    <div>
                      <p className="text-muted mb-2">{item.title}</p>

                      <h3
                        className="fw-bold mb-0"
                        style={{ color: DARK_PURPLE }}
                      >
                        {item.value}
                      </h3>
                    </div>

                    <span className="fs-1">{item.icon}</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Rating distribution and satisfaction */}
        <div className="row g-3 mb-5">
          <div className="col-12 col-lg-7">
            <div className="card border-0 shadow-sm h-100">
              <div className="card-body p-4">
                <h5 className="fw-bold mb-4" style={{ color: DARK_PURPLE }}>
                  Food Rating Distribution
                </h5>

                {ratingDistribution.map((item) => {
                  const percent = percentage(item.count);

                  return (
                    <div className="mb-3" key={item.rating}>
                      <div className="d-flex justify-content-between mb-1">
                        <span>{item.rating} ⭐</span>

                        <span className="text-muted">
                          {item.count} reviews ({percent}%)
                        </span>
                      </div>

                      <div className="progress" style={{ height: "12px" }}>
                        <div
                          className="progress-bar"
                          role="progressbar"
                          style={{
                            width: `${percent}%`,
                            backgroundColor:
                              item.rating >= 4
                                ? "#198754"
                                : item.rating === 3
                                ? "#ffc107"
                                : "#dc3545",
                          }}
                          aria-valuenow={percent}
                          aria-valuemin="0"
                          aria-valuemax="100"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="col-12 col-lg-5">
            <div className="card border-0 shadow-sm h-100">
              <div className="card-body p-4">
                <h5 className="fw-bold mb-4" style={{ color: DARK_PURPLE }}>
                  Customer Food Satisfaction
                </h5>

                {[
                  {
                    label: "Positive",
                    count: statistics.positive,
                    color: "success",
                  },
                  {
                    label: "Neutral",
                    count: statistics.neutral,
                    color: "warning",
                  },
                  {
                    label: "Negative",
                    count: statistics.negative,
                    color: "danger",
                  },
                ].map((item) => (
                  <div
                    className="d-flex justify-content-between align-items-center border-bottom py-3"
                    key={item.label}
                  >
                    <div>
                      <span
                        className={`badge bg-${item.color} ${
                          item.color === "warning" ? "text-dark" : ""
                        } me-2`}
                      >
                        {item.label}
                      </span>
                    </div>

                    <div className="text-end">
                      <strong>{item.count}</strong>

                      <span className="text-muted ms-2">
                        ({percentage(item.count)}%)
                      </span>
                    </div>
                  </div>
                ))}

                <p className="text-muted small mt-3 mb-0">
                  Ratings of 4–5 stars are positive, 3 stars are neutral,
                  and 1–2 stars are negative.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Food item feedback history */}
        <section className="card border-0 shadow-sm mb-5">
          <div className="card-body p-3 p-lg-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div>
                <h4 className="fw-bold mb-1" style={{ color: DARK_PURPLE }}>
                  Food Item Feedback History
                </h4>

                <p className="text-muted mb-0">
                  View ratings and feedback submitted for individual food items.
                </p>
              </div>

              <span
                className="badge fs-6"
                style={{
                  backgroundColor: "#eee5ff",
                  color: DARK_PURPLE,
                }}
              >
                {filteredReviews.length} Records
              </span>
            </div>

            {/* Search and filter */}
            <div className="row g-2 mb-3">
              <div className="col-12 col-md-8">
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search customer, food item, restaurant or feedback..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label="Search food item reviews"
                />
              </div>

              <div className="col-12 col-md-4">
                <select
                  className="form-select"
                  value={ratingFilter}
                  onChange={(event) => setRatingFilter(event.target.value)}
                  aria-label="Filter by rating"
                >
                  <option value="ALL">All Ratings</option>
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
                />

                <p className="text-muted mt-2">
                  Loading food item feedback...
                </p>
              </div>
            ) : filteredReviews.length === 0 ? (
              <div className="text-center py-5">
                <div className="fs-1 mb-2">📭</div>

                <h5 className="fw-semibold">No food reviews found</h5>

                <p className="text-muted mb-0">
                  {reviews.length === 0
                    ? "No food item reviews have been submitted yet."
                    : "Try changing your search or rating filter."}
                </p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead className="table-light">
                    <tr>
                      <th>Customer</th>
                      <th>Food Item</th>
                      <th>Restaurant</th>
                      <th>Rating</th>
                      <th>Feedback</th>
                      <th>Date</th>
                      <th>Sentiment</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredReviews.map((review, index) => {
                      const rating = getRating(review);
                      const feedback = getFeedback(review);

                      return (
                        <tr key={review.id ?? review.reviewId ?? index}>
                          <td className="fw-semibold">
                            {getCustomerName(review)}
                          </td>

                          <td className="fw-semibold">
                            {getFoodName(review)}
                          </td>

                          <td>{getRestaurantName(review)}</td>

                          <td>
                            <span className="text-warning fw-semibold">
                              {"★".repeat(
                                Math.max(0, Math.min(5, rating))
                              )}
                            </span>

                            <span className="text-muted small">
                              {" "}
                              ({rating}/5)
                            </span>
                          </td>

                          <td style={{ minWidth: "180px", maxWidth: "260px" }}>
                            <span title={feedback}>
                              {feedback
                                ? `${feedback.slice(0, 65)}${
                                    feedback.length > 65 ? "..." : ""
                                  }`
                                : "No written feedback"}
                            </span>
                          </td>

                          <td className="small text-muted">
                            {formatDate(getReviewDate(review))}
                          </td>

                          <td>
                            <span className={`badge ${getSentimentClass(rating)}`}>
                              {getRatingLabel(rating)}
                            </span>
                          </td>

                          <td>
                            <button
                              type="button"
                              className="btn btn-sm text-white"
                              style={{ backgroundColor: PURPLE }}
                              onClick={() => setSelectedReview(review)}
                            >
                              View
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="text-muted small mt-2">
              Showing {filteredReviews.length} of {reviews.length} reviews.
            </div>
          </div>
        </section>
      </main>

      {/* Full food review details modal */}
      {selectedReview && (
        <div
          className="modal d-block"
          tabIndex="-1"
          role="dialog"
          aria-modal="true"
          style={{ backgroundColor: "rgba(0,0,0,0.55)" }}
          onClick={() => setSelectedReview(null)}
        >
          <div
            className="modal-dialog modal-dialog-centered modal-dialog-scrollable"
            role="document"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-content border-0 shadow">
              <div
                className="modal-header text-white"
                style={{ backgroundColor: DARK_PURPLE }}
              >
                <h5 className="modal-title fw-bold">
                  Food Review Details
                </h5>

                <button
                  type="button"
                  className="btn-close btn-close-white"
                  aria-label="Close"
                  onClick={() => setSelectedReview(null)}
                />
              </div>

              <div className="modal-body">
                <p>
                  <strong>Customer:</strong>{" "}
                  {getCustomerName(selectedReview)}
                </p>

                <p>
                  <strong>Food Item:</strong>{" "}
                  {getFoodName(selectedReview)}
                </p>

                <p>
                  <strong>Restaurant:</strong>{" "}
                  {getRestaurantName(selectedReview)}
                </p>

                <p>
                  <strong>Rating:</strong>{" "}
                  <span className="text-warning">
                    {"★".repeat(
                      Math.max(
                        0,
                        Math.min(5, getRating(selectedReview))
                      )
                    )}
                  </span>{" "}
                  ({getRating(selectedReview)}/5)
                </p>

                <p>
                  <strong>Sentiment:</strong>{" "}
                  <span
                    className={`badge ${getSentimentClass(
                      getRating(selectedReview)
                    )}`}
                  >
                    {getRatingLabel(getRating(selectedReview))}
                  </span>
                </p>

                <p>
                  <strong>Date:</strong>{" "}
                  {formatDate(getReviewDate(selectedReview))}
                </p>

                <hr />

                <strong>Full Feedback:</strong>

                <div className="bg-light rounded p-3 mt-2">
                  {getFeedback(selectedReview) || "No written feedback."}
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn text-white"
                  style={{ backgroundColor: PURPLE }}
                  onClick={() => setSelectedReview(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer
        className="text-center text-white py-3 mt-4"
        style={{ backgroundColor: DARK_PURPLE }}
      >
        <p className="mb-0">
          © {new Date().getFullYear()} ♨ Food Xpress. All rights reserved.
        </p>
      </footer>
    </div>
  );
}

export default AdminReviewAnalytics;
