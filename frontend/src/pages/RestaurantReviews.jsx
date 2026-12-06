
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const PURPLE = "#641bc2";
const DARK = "#351078";

const API_URL = import.meta.env.DEV
  ? "http://localhost:8080"
  : "https://foodxpress-fmpb.onrender.com";

function RestaurantReviews() {
  const navigate = useNavigate();

  const [reviews, setReviews] = useState([]);
  const [averageRating, setAverageRating] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  const restaurantName =
    localStorage.getItem("restaurantOwnerName") ||
    localStorage.getItem("restaurantName") ||
    "Restaurant";

  // LOGOUT
  const logout = useCallback(() => {
    localStorage.removeItem("restaurantOwnerToken");
    localStorage.removeItem("restaurantOwnerId");
    localStorage.removeItem("restaurantId");
    localStorage.removeItem("restaurantOwnerName");
    localStorage.removeItem("restaurantOwnerEmail");

    navigate("/restaurant/login", { replace: true });
  }, [navigate]);

  // HELPERS
  const getReviewRating = (review) =>
    Number(review?.rating ?? review?.stars ?? review?.reviewRating ?? 0);

  const getReviewFeedback = (review) =>
    review?.feedback ||
    review?.comment ||
    review?.reviewText ||
    "No feedback provided.";

  const getCustomerName = (review) =>
    review?.customerName ||
    review?.customer?.name ||
    review?.customer?.fullName ||
    review?.customer?.customerName ||
    "Customer";

  const getOrderId = (review) =>
    review?.orderId ?? review?.order?.id ?? "—";

  const getReviewDate = (review) =>
    review?.createdAt ||
    review?.reviewDate ||
    review?.createdDate ||
    review?.updatedAt ||
    null;

  const getFoodName = (review) =>
    review?.foodName ||
    review?.foodItem?.name ||
    review?.orderItem?.foodName ||
    "Food item";

  const formatDate = (value) => {
    if (!value) return "Date unavailable";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Date unavailable";
    }

    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const renderStars = (rating) => {
    const value = Math.max(0, Math.min(5, Math.round(Number(rating || 0))));

    return (
      <span
        style={{ color: "#ffb400", letterSpacing: 2, fontSize: 18 }}
        aria-label={`${value} out of 5 stars`}
      >
        {"★".repeat(value)}
        <span style={{ color: "#d9d9d9" }}>
          {"★".repeat(5 - value)}
        </span>
      </span>
    );
  };

  // LOAD REVIEWS
  const loadReviews = useCallback(async () => {
    const restaurantToken =
      localStorage.getItem("restaurantOwnerToken");

    if (!restaurantToken) {
      navigate("/restaurant/login", { replace: true });
      return;
    }

    setLoading(true);
    setError("");

    try {
      const restaurantId = localStorage.getItem("restaurantId");

      if (!restaurantId) {
        throw new Error(
          "Restaurant ID is missing. Please log out and log in again."
        );
      }

      const headers = {
        Authorization: `Bearer ${restaurantToken}`,
        Accept: "application/json",
      };

      const [
        reviewsResponse,
        averageResponse,
        countResponse,
      ] = await Promise.all([
        fetch(`${API_URL}/api/reviews/restaurant/${restaurantId}`, {
          method: "GET",
          headers,
        }),
        fetch(`${API_URL}/api/reviews/restaurant/${restaurantId}/average`, {
          method: "GET",
          headers,
        }),
        fetch(`${API_URL}/api/reviews/restaurant/${restaurantId}/count`, {
          method: "GET",
          headers,
        }),
      ]);

      if (
        [401, 403].includes(reviewsResponse.status) ||
        [401, 403].includes(averageResponse.status) ||
        [401, 403].includes(countResponse.status)
      ) {
        logout();
        return;
      }

      if (!reviewsResponse.ok) {
        throw new Error(
          `Unable to load reviews (${reviewsResponse.status}).`
        );
      }

      if (!averageResponse.ok) {
        throw new Error(
          `Unable to load average rating (${averageResponse.status}).`
        );
      }

      if (!countResponse.ok) {
        throw new Error(
          `Unable to load review count (${countResponse.status}).`
        );
      }

      const reviewsData = await reviewsResponse.json();
      const averageData = await averageResponse.json();
      const countData = await countResponse.json();

      setReviews(Array.isArray(reviewsData) ? reviewsData : []);
      setAverageRating(Number(averageData || 0));
      setReviewCount(Number(countData || 0));
    } catch (err) {
      console.error("Restaurant reviews error:", err);
      setError(err.message || "Unable to load customer reviews.");
    } finally {
      setLoading(false);
    }
  }, [navigate, logout]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  // OVERALL RATING DISTRIBUTION
  const ratingDistribution = useMemo(() => {
    const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

    reviews.forEach((review) => {
      const rating = Math.round(getReviewRating(review));

      if (rating >= 1 && rating <= 5) {
        distribution[rating] += 1;
      }
    });

    return distribution;
  }, [reviews]);

  const highestRatingCount = Math.max(
    ...Object.values(ratingDistribution),
    1
  );

  // GROUP REVIEWS BY FOOD ITEM
  const foodGroups = useMemo(() => {
    const groups = new Map();

    reviews.forEach((review, index) => {
      const foodItemId =
        review?.foodItemId ??
        review?.foodItem?.id ??
        review?.orderItem?.foodItemId ??
        null;

      const foodName = getFoodName(review).trim();

      // Use the actual menu item ID wherever available.
      // Old orders without food_item_id use food name as fallback.
      const key =
        foodItemId !== null
          ? `food-${foodItemId}`
          : `name-${foodName.toLowerCase()}`;

      if (!groups.has(key)) {
        groups.set(key, {
          key,
          foodItemId,
          foodName,
          reviews: [],
        });
      }

      groups.get(key).reviews.push({
        ...review,
        _fallbackKey: index,
      });
    });

    return Array.from(groups.values())
      .map((group) => {
        const total = group.reviews.reduce(
          (sum, review) => sum + getReviewRating(review),
          0
        );

        return {
          ...group,
          count: group.reviews.length,
          average:
            group.reviews.length > 0
              ? total / group.reviews.length
              : 0,
        };
      })
      .sort((a, b) => a.foodName.localeCompare(b.foodName));
  }, [reviews]);

  if (loading) {
    return (
      <div
        className="restaurant-reviews-page min-vh-100 d-flex flex-column align-items-center justify-content-center"
        style={{ background: "#fbfaff" }}
      >
        <div
          className="spinner-border mb-3"
          style={{ color: PURPLE }}
          role="status"
        />
        <p className="text-secondary mb-0">
          Loading customer reviews...
        </p>
      </div>
    );
  }

  return (
    <div
      className="restaurant-reviews-page min-vh-100"
      style={{
        background: "#fbfaff",
        color: "#211747",
        fontFamily: "Arial, Helvetica, sans-serif",
      }}
    >
      <style>{`
        .restaurant-reviews-page {
          width: 100%;
          min-width: 0;
          overflow-x: hidden;
        }

        .review-summary-card,
        .food-review-card,
        .review-item {
          transition: transform .2s ease, box-shadow .2s ease;
        }

        .review-summary-card:hover,
        .food-review-card:hover,
        .review-item:hover {
          box-shadow: 0 8px 24px rgba(53,16,120,.08) !important;
        }

        .food-review-card {
          border-left: 5px solid ${PURPLE} !important;
        }

        @media(max-width:767.98px) {
          .restaurant-reviews-page main {
            padding-left: 14px !important;
            padding-right: 14px !important;
          }

          .rating-summary-layout {
            grid-template-columns: 1fr !important;
          }
        }

        @media(max-width:575.98px) {
          .restaurant-reviews-page main {
            padding-left: 10px !important;
            padding-right: 10px !important;
          }

          .restaurant-reviews-page nav {
            padding-left: 12px !important;
            padding-right: 12px !important;
          }

          .restaurant-reviews-page .page-title {
            font-size: 23px !important;
          }

          .restaurant-reviews-page .rating-number {
            font-size: 42px !important;
          }

          .review-item {
            padding: 15px !important;
          }
        }
      `}</style>

      {/* NAVBAR */}
      <nav
        className="navbar navbar-expand-xl navbar-dark shadow-sm"
        style={{
          background: DARK,
          borderBottom: `3px solid ${PURPLE}`,
        }}
      >
        <div className="container-fluid px-3 px-xl-5">
          <Link
            to="/restaurant/dashboard"
            className="navbar-brand d-flex align-items-center gap-2"
            style={{ textDecoration: "none" }}
          >
            <span className="fw-bold">
              ♨️Food{" "}
              <span style={{ color: "#d9a2ff" }}>Xpress</span>
            </span>
          </Link>

          <button
            className="navbar-toggler"
            type="button"
            aria-label="Toggle navigation"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((value) => !value)}
          >
            <span className="navbar-toggler-icon" />
          </button>

          <div className={`collapse navbar-collapse ${menuOpen ? "show" : ""}`}>
            <div className="d-flex align-items-center ms-auto py-2 py-xl-0">
              <button
                type="button"
                className="btn btn-outline-light px-3 px-md-4"
                onClick={() => navigate("/restaurant/dashboard")}
                style={{
                  borderRadius: 9,
                  fontWeight: 600,
                  padding: "10px 18px",
                  whiteSpace: "nowrap",
                }}
              >
                ← Continue to Dashboard
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="container-fluid px-3 px-xl-5 py-4 py-md-5">
        {/* HEADER */}
        <section
          className="mb-4"
          style={{ maxWidth: 1200, margin: "0 auto" }}
        >
          <div className="d-flex justify-content-between align-items-start gap-3 flex-wrap">
            <div>
              <h1
                className="page-title fw-bold mb-2"
                style={{ color: DARK }}
              >
                Ratings & Reviews
              </h1>

              <p className="text-secondary mb-0">
                See what customers are saying about {restaurantName}.
              </p>
            </div>

            <button
              type="button"
              className="btn btn-sm text-white"
              style={{ background: PURPLE }}
              onClick={loadReviews}
            >
              ↻ Refresh Reviews
            </button>
          </div>
        </section>

        {error && (
          <div
            className="alert alert-danger"
            style={{ maxWidth: 1200, margin: "0 auto 20px" }}
          >
            {error}
          </div>
        )}

        {/* OVERALL SUMMARY */}
        <section
          className="mb-4"
          style={{ maxWidth: 1200, margin: "0 auto" }}
        >
          <div
            className="rating-summary-layout"
            style={{
              display: "grid",
              gridTemplateColumns:
                "minmax(260px,.8fr) minmax(360px,1.2fr)",
              gap: 18,
            }}
          >
            <div
              className="card border-0 review-summary-card"
              style={{
                background: "#fff",
                borderRadius: 16,
                border: "1px solid #ece6f7",
                boxShadow: "0 3px 12px rgba(53,16,120,.045)",
              }}
            >
              <div className="card-body p-4 text-center">
                <div className="small text-secondary mb-2">
                  Overall Restaurant Rating
                </div>

                <div
                  className="rating-number fw-bold"
                  style={{ color: DARK, fontSize: 50, lineHeight: 1 }}
                >
                  {averageRating.toFixed(1)}
                </div>

                <div className="my-2">
                  {renderStars(averageRating)}
                </div>

                <div className="text-secondary">
                  Based on{" "}
                  <strong style={{ color: DARK }}>{reviewCount}</strong>{" "}
                  customer {reviewCount === 1 ? "review" : "reviews"}
                </div>
              </div>
            </div>

            <div
              className="card border-0 review-summary-card"
              style={{
                background: "#fff",
                borderRadius: 16,
                border: "1px solid #ece6f7",
                boxShadow: "0 3px 12px rgba(53,16,120,.045)",
              }}
            >
              <div className="card-body p-4">
                <h5 className="fw-bold mb-4" style={{ color: DARK }}>
                  Overall Rating Distribution
                </h5>

                {[5, 4, 3, 2, 1].map((rating) => {
                  const count = ratingDistribution[rating];

                  const percentage =
                    reviewCount > 0
                      ? Math.round((count / reviewCount) * 100)
                      : 0;

                  const width =
                    count > 0
                      ? Math.max(
                          8,
                          (count / highestRatingCount) * 100
                        )
                      : 0;

                  return (
                    <div
                      key={rating}
                      className="d-flex align-items-center gap-2 mb-2"
                    >
                      <div
                        style={{
                          width: 48,
                          flexShrink: 0,
                          fontSize: 13,
                          fontWeight: 600,
                        }}
                      >
                        {rating} ★
                      </div>

                      <div
                        style={{
                          flex: 1,
                          height: 9,
                          background: "#eeeaf5",
                          borderRadius: 20,
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${width}%`,
                            height: "100%",
                            background: PURPLE,
                            borderRadius: 20,
                          }}
                        />
                      </div>

                      <div
                        className="text-secondary text-end"
                        style={{ width: 76, fontSize: 12 }}
                      >
                        {count} ({percentage}%)
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* FOOD ITEM REVIEWS */}
        <section
          style={{ maxWidth: 1200, margin: "0 auto" }}
        >
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <div>
              <h4 className="fw-bold mb-1" style={{ color: DARK }}>
                Food Item Ratings & Reviews
              </h4>

              <p className="text-secondary small mb-0">
                Reviews are grouped by individual menu items.
              </p>
            </div>

            <span
              className="badge rounded-pill"
              style={{
                background: "#f1eaff",
                color: PURPLE,
                padding: "8px 12px",
              }}
            >
              {foodGroups.length} Food Items
            </span>
          </div>

          {reviews.length === 0 ? (
            <div
              className="card border-0"
              style={{
                background: "#fff",
                borderRadius: 16,
                border: "1px solid #ece6f7",
              }}
            >
              <div className="card-body text-center py-5">
                <div style={{ fontSize: 48, marginBottom: 12 }}>
                  ⭐
                </div>

                <h5 className="fw-bold" style={{ color: DARK }}>
                  No reviews yet
                </h5>

                <p className="text-secondary mb-0">
                  Customer food reviews will appear here after customers
                  review their delivered orders.
                </p>
              </div>
            </div>
          ) : (
            <div className="d-flex flex-column gap-4">
              {foodGroups.map((group) => (
                <div
                  key={group.key}
                  className="card border-0 food-review-card"
                  style={{
                    background: "#fff",
                    borderRadius: 16,
                    border: "1px solid #ece6f7",
                    boxShadow: "0 3px 12px rgba(53,16,120,.045)",
                  }}
                >
                  <div className="card-body p-3 p-md-4">
                    {/* FOOD ITEM SUMMARY */}
                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-3">
                      <div>
                        <h5
                          className="fw-bold mb-1"
                          style={{ color: DARK }}
                        >
                          🍽️ {group.foodName}
                        </h5>

                        <span className="small text-secondary">
                          {group.count}{" "}
                          {group.count === 1 ? "customer review" : "customer reviews"}
                        </span>
                      </div>

                      <div className="text-md-end">
                        <div className="d-flex align-items-center gap-2">
                          <strong
                            style={{
                              fontSize: 28,
                              color: DARK,
                            }}
                          >
                            {group.average.toFixed(1)}
                          </strong>

                          {renderStars(group.average)}
                        </div>
                      </div>
                    </div>

                    <hr style={{ borderColor: "#eee8f7" }} />

                    {/* INDIVIDUAL CUSTOMER REVIEWS */}
                    <h6
                      className="fw-bold mb-3"
                      style={{ color: DARK }}
                    >
                      Customer Feedback
                    </h6>

                    <div className="d-flex flex-column gap-3">
                      {group.reviews
                        .slice()
                        .sort((a, b) => {
                          const dateA = new Date(getReviewDate(a) || 0).getTime();
                          const dateB = new Date(getReviewDate(b) || 0).getTime();
                          return dateB - dateA;
                        })
                        .map((review, index) => {
                          const customerName = getCustomerName(review);
                          const rating = getReviewRating(review);

                          return (
                            <div
                              key={
                                review?.id ??
                                `review-${review._fallbackKey}-${index}`
                              }
                              className="review-item p-3 rounded-3"
                              style={{
                                background: "#faf8ff",
                                border: "1px solid #f0ebf8",
                              }}
                            >
                              <div className="d-flex justify-content-between align-items-start gap-3 flex-wrap">
                                <div className="d-flex align-items-center gap-3">
                                  <div
                                    className="rounded-circle d-flex align-items-center justify-content-center fw-bold"
                                    style={{
                                      width: 42,
                                      height: 42,
                                      background: "#f1eaff",
                                      color: PURPLE,
                                      flexShrink: 0,
                                    }}
                                  >
                                    {customerName.charAt(0).toUpperCase()}
                                  </div>

                                  <div>
                                    <div
                                      className="fw-bold"
                                      style={{ color: DARK }}
                                    >
                                      {customerName}
                                    </div>

                                    <div className="small text-secondary">
                                      Order #{getOrderId(review)}
                                    </div>
                                  </div>
                                </div>

                                <div className="text-md-end">
                                  {renderStars(rating)}

                                  <div className="small text-secondary mt-1">
                                    {formatDate(getReviewDate(review))}
                                  </div>
                                </div>
                              </div>

                              <p
                                className="mb-0 mt-3"
                                style={{
                                  color: "#40375a",
                                  lineHeight: 1.7,
                                  overflowWrap: "anywhere",
                                }}
                              >
                                “{getReviewFeedback(review)}”
                              </p>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* FOOTER */}
      <footer
        className="mt-5 py-3 text-center text-white"
        style={{ background: DARK }}
      >
        <small>
          © {new Date().getFullYear()} Food Xpress. Restaurant Ratings & Reviews
        </small>
      </footer>
    </div>
  );
}

export default RestaurantReviews;
