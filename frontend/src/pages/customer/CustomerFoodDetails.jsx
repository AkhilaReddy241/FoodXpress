import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

const API_BASE_URL = import.meta.env.DEV
  ? "http://localhost:8080"
  : "https://foodxpress-fmpb.onrender.com";

const PURPLE = "#641bc2";
const DARK = "#351078";
const MAX_QUANTITY = 20;

function getCustomerToken() {
  return (
    sessionStorage.getItem("customerToken") ||
    localStorage.getItem("customerToken")
  );
}

function getImageUrl(url) {
  if (!url || typeof url !== "string") return "";
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  return `${API_BASE_URL}${url.startsWith("/") ? "" : "/"}${url}`;
}

function getCartItems(data) {
  if (Array.isArray(data)) return data;
  return data?.items || data?.cartItems ||
    data?.cart?.items || data?.cart?.cartItems || [];
}

function getCartQuantity(data) {
  if (typeof data?.totalQuantity === "number") return data.totalQuantity;
  if (typeof data?.totalItems === "number") return data.totalItems;

  return getCartItems(data).reduce(
    (total, item) => total + Number(item.quantity ?? item.count ?? 0),
    0
  );
}

function getFoodIdFromCartItem(item) {
  return [
    item?.foodItemId,
    item?.foodId,
    item?.food?.id,
    item?.foodItem?.id,
    item?.menuItem?.id,
    item?.product?.id,
  ].find((id) => id !== undefined && id !== null);
}

function getCartItemId(item) {
  return item?.cartItemId ?? item?.id ?? item?.cartItem?.id ?? null;
}

function CustomerFoodDetails() {
  const { restaurantId, foodItemId } = useParams();
  const navigate = useNavigate();

  const [restaurant, setRestaurant] = useState(null);
  const [food, setFood] = useState(null);

  const [quantity, setQuantity] = useState(0);
  const [cartItemId, setCartItemId] = useState(null);
  const [cartCount, setCartCount] = useState(0);

  const [loading, setLoading] = useState(true);
  const [addingToCart, setAddingToCart] = useState(false);
  const [updatingQuantity, setUpdatingQuantity] = useState(false);
  const [replacingCart, setReplacingCart] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [showReplacePopup, setShowReplacePopup] = useState(false);

  const loginRedirect = () => {
    navigate("/customer/login", {
      state: {
        from: `/customer/food/${restaurantId}/${foodItemId}`,
      },
    });
  };

  useEffect(() => {
    const controller = new AbortController();

    const loadFoodDetails = async () => {
      setLoading(true);
      setError("");

      try {
        const [restaurantsResponse, menuResponse] = await Promise.all([
          fetch(`${API_BASE_URL}/api/restaurants`, {
            signal: controller.signal,
          }),
          fetch(`${API_BASE_URL}/api/restaurants/${restaurantId}/menu`, {
            signal: controller.signal,
          }),
        ]);

        if (!restaurantsResponse.ok || !menuResponse.ok) {
          throw new Error("Unable to load food details.");
        }

        const restaurants = await restaurantsResponse.json();
        const menu = await menuResponse.json();

        const selectedRestaurant = restaurants.find(
          (item) => String(item.id) === String(restaurantId)
        );

        const selectedFood = (Array.isArray(menu) ? menu : []).find(
          (item) =>
            String(item.id ?? item.foodItemId) === String(foodItemId)
        );

        if (!selectedRestaurant) throw new Error("Restaurant not found.");
        if (!selectedFood) throw new Error("Food item not found.");
        if (controller.signal.aborted) return;

        setRestaurant(selectedRestaurant);
        setFood(selectedFood);
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Food details error:", err);
          setError(err.message || "Unable to load food details.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    loadFoodDetails();
    return () => controller.abort();
  }, [restaurantId, foodItemId]);

  const refreshCart = useCallback(async () => {
    const token = getCustomerToken();

    if (!token) {
      setCartCount(0);
      setQuantity(0);
      setCartItemId(null);
      return null;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/cart`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.status === 401) {
        setCartCount(0);
        return null;
      }

      if (!response.ok) throw new Error("Unable to refresh cart.");

      const data = await response.json();
      const items = getCartItems(data);

      setCartCount(getCartQuantity(data));

      const selectedItem = items.find(
        (item) =>
          String(getFoodIdFromCartItem(item)) === String(foodItemId)
      );

      if (selectedItem) {
        setQuantity(Number(selectedItem.quantity ?? 1));
        setCartItemId(getCartItemId(selectedItem));
      } else {
        setQuantity(0);
        setCartItemId(null);
      }

      return data;
    } catch (err) {
      console.error("Cart refresh error:", err);
      return null;
    }
  }, [foodItemId]);

  useEffect(() => {
    refreshCart();

    const handleCartUpdate = () => refreshCart();
    const handleFocus = () => refreshCart();

    window.addEventListener("cartUpdated", handleCartUpdate);
    window.addEventListener("focus", handleFocus);

    return () => {
      window.removeEventListener("cartUpdated", handleCartUpdate);
      window.removeEventListener("focus", handleFocus);
    };
  }, [refreshCart]);

  // Normal add request. A different restaurant returns HTTP 409.
  const addToCart = async () => {
    const token = getCustomerToken();

    if (!token) {
      loginRedirect();
      return;
    }

    if (!food) return;

    const id = food.id ?? food.foodItemId;

    if (!id) {
      setError("Food item ID is missing.");
      return;
    }

    setAddingToCart(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API_BASE_URL}/api/cart/items`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ foodItemId: id, quantity: 1 }),
      });

      if (response.status === 401) {
        loginRedirect();
        return;
      }

      if (response.status === 409) {
        const errorText = await response.text();

        if (errorText.includes("CART_RESTAURANT_MISMATCH")) {
          setShowReplacePopup(true);
          return;
        }

        throw new Error(errorText || "This food item is unavailable.");
      }

      if (!response.ok) {
        throw new Error(await response.text() || "Unable to add food.");
      }

      setMessage(`${food.name} added to your cart!`);
      await refreshCart();
      window.dispatchEvent(new Event("cartUpdated"));
    } catch (err) {
      console.error("Add to cart error:", err);
      setError(err.message || "Unable to add food to cart.");
    } finally {
      setAddingToCart(false);
    }
  };

  // Replace request is one backend transaction.
  const replaceCartAndAdd = async () => {
    const token = getCustomerToken();

    if (!token) {
      setShowReplacePopup(false);
      loginRedirect();
      return;
    }

    const id = food?.id ?? food?.foodItemId;
    if (!id) return;

    setReplacingCart(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API_BASE_URL}/api/cart/replace`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ foodItemId: id, quantity: 1 }),
      });

      if (response.status === 401) {
        setShowReplacePopup(false);
        loginRedirect();
        return;
      }

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "Unable to replace your cart.");
      }

      setShowReplacePopup(false);
      setMessage(`Your cart has been replaced. ${food.name} added!`);

      await refreshCart();
      window.dispatchEvent(new Event("cartUpdated"));
    } catch (err) {
      console.error("Replace cart error:", err);
      setError(err.message || "Unable to replace your cart.");
    } finally {
      setReplacingCart(false);
    }
  };

  const updateCartQuantity = async (newQuantity) => {
    const token = getCustomerToken();

    if (!token) {
      loginRedirect();
      return;
    }

    if (!cartItemId) {
      setError("Could not identify this cart item. Please refresh the page.");
      return;
    }

    setUpdatingQuantity(true);
    setError("");
    setMessage("");

    try {
      const removing = newQuantity <= 0;

      const response = await fetch(
        `${API_BASE_URL}/api/cart/items/${cartItemId}`,
        {
          method: removing ? "DELETE" : "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          ...(removing
            ? {}
            : { body: JSON.stringify({ quantity: newQuantity }) }),
        }
      );

      if (response.status === 401) {
        loginRedirect();
        return;
      }

      if (!response.ok) {
        throw new Error(
          await response.text() || "Unable to update cart quantity."
        );
      }

      setMessage(
        removing
          ? `${food.name} removed from your cart.`
          : "Cart quantity updated."
      );

      await refreshCart();
      window.dispatchEvent(new Event("cartUpdated"));
    } catch (err) {
      console.error("Cart quantity update error:", err);
      setError(err.message || "Unable to update cart quantity.");
    } finally {
      setUpdatingQuantity(false);
    }
  };

  const increaseQuantity = () => {
    if (quantity >= MAX_QUANTITY || updatingQuantity) return;
    updateCartQuantity(quantity + 1);
  };

  const decreaseQuantity = () => {
    if (quantity <= 0 || updatingQuantity) return;
    updateCartQuantity(quantity - 1);
  };

  const totalPrice = Number(food?.price ?? 0) * quantity;

  return (
    <div className="min-vh-100 bg-light">
      <nav
        className="navbar navbar-dark"
        style={{ background: "linear-gradient(100deg, #51208f, #381071)" }}
      >
        <div className="container-fluid px-3 px-lg-5">
          <Link to="/customer/home" className="navbar-brand fw-bold fs-4">
            ♨ Food <span style={{ color: "#d9a2ff" }}>Xpress</span>
          </Link>

          <div className="d-flex gap-2">
            <Link
              to={`/customer/menu/${restaurantId}`}
              className="btn btn-outline-light rounded-pill"
            >
              ← Menu
            </Link>

            <button
              type="button"
              className="btn btn-light rounded-pill"
              style={{ color: PURPLE }}
              onClick={() => navigate("/customer/cart")}
            >
              🛒 Cart
              {cartCount > 0 && (
                <span className="badge rounded-pill bg-danger ms-2">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </nav>

      <main className="container py-4 py-lg-5">
        {loading && (
          <div className="text-center py-5">
            <div
              className="spinner-border"
              style={{ color: PURPLE }}
              role="status"
            />
            <p className="text-secondary mt-3">Loading food details...</p>
          </div>
        )}

        {!loading && error && !food && (
          <div className="alert alert-danger">{error}</div>
        )}

        {!loading && food && (
          <>
            <div className="mb-4">
              <Link
                to={`/customer/menu/${restaurantId}`}
                className="text-decoration-none fw-semibold"
                style={{ color: PURPLE }}
              >
                {restaurant?.name || "Restaurant"}
              </Link>
              <span className="text-secondary mx-2">/</span>
              <span className="text-secondary">{food.name}</span>
            </div>

            <div className="row g-4 g-lg-5 align-items-start">
              <div className="col-12 col-lg-6">
                <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
                  {food.imageUrl ? (
                    <img
                      src={getImageUrl(food.imageUrl)}
                      alt={food.name}
                      className="w-100"
                      style={{
                        height: "clamp(260px, 45vw, 480px)",
                        objectFit: "cover",
                      }}
                    />
                  ) : (
                    <div
                      className="d-flex justify-content-center align-items-center"
                      style={{
                        height: 400,
                        backgroundColor: "#f1e6ff",
                        fontSize: 100,
                      }}
                    >
                      🍽️
                    </div>
                  )}
                </div>
              </div>

              <div className="col-12 col-lg-6">
                <div className="card border-0 shadow-sm rounded-4">
                  <div className="card-body p-4 p-lg-5">
                    {food.category && (
                      <span
                        className="badge rounded-pill px-3 py-2 mb-3"
                        style={{ backgroundColor: "#f0e4ff", color: DARK }}
                      >
                        {food.category}
                      </span>
                    )}

                    <h1 className="fw-bold mb-3" style={{ color: DARK }}>
                      {food.name}
                    </h1>

                    {typeof food.vegetarian === "boolean" && (
                      <span
                        className={`badge rounded-pill mb-3 ${
                          food.vegetarian ? "bg-success" : "bg-danger"
                        }`}
                      >
                        {food.vegetarian
                          ? "🟢 Vegetarian"
                          : "🔴 Non-Vegetarian"}
                      </span>
                    )}

                    <p className="text-secondary lh-lg mb-4">
                      {food.description ||
                        "Freshly prepared and delicious food."}
                    </p>

                    <div
                      className="fs-3 fw-bold mb-4"
                      style={{ color: PURPLE }}
                    >
                      ₹{Number(food.price ?? 0).toFixed(2)}
                    </div>

                    <hr />

                    {quantity === 0 ? (
                      <>
                        <button
                          type="button"
                          className="btn btn-lg w-100 rounded-pill text-white fw-bold"
                          onClick={addToCart}
                          disabled={addingToCart}
                          style={{
                            backgroundColor: PURPLE,
                            border: "none",
                            minHeight: 54,
                          }}
                        >
                          {addingToCart ? "Adding to Cart..." : "🛒 Add to Cart"}
                        </button>

                        <p className="text-secondary small text-center mt-3 mb-0">
                          This food will be added only when you click the
                          button.
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="mb-4">
                          <label className="fw-bold mb-3 d-block">
                            Quantity in Your Cart
                          </label>

                          <div className="d-flex align-items-center gap-3 flex-wrap">
                            <button
                              type="button"
                              className="btn rounded-circle fw-bold"
                              onClick={decreaseQuantity}
                              disabled={updatingQuantity}
                              aria-label="Decrease quantity"
                              style={{
                                width: 46,
                                height: 46,
                                fontSize: 23,
                                lineHeight: 1,
                                color: PURPLE,
                                border: `2px solid ${PURPLE}`,
                                backgroundColor: "#ffffff",
                              }}
                            >
                              −
                            </button>

                            <span
                              className="fw-bold fs-4 text-center"
                              aria-live="polite"
                              style={{ minWidth: 45, color: DARK }}
                            >
                              {quantity}
                            </span>

                            <button
                              type="button"
                              className="btn rounded-circle fw-bold text-white"
                              onClick={increaseQuantity}
                              disabled={
                                quantity >= MAX_QUANTITY || updatingQuantity
                              }
                              aria-label="Increase quantity"
                              style={{
                                width: 46,
                                height: 46,
                                fontSize: 23,
                                lineHeight: 1,
                                backgroundColor: PURPLE,
                                border: `2px solid ${PURPLE}`,
                              }}
                            >
                              +
                            </button>

                            {updatingQuantity && (
                              <span className="text-secondary small">
                                Updating...
                              </span>
                            )}
                          </div>

                          <p className="text-secondary small mt-2 mb-0">
                            Maximum quantity: {MAX_QUANTITY}. Decrease to zero
                            to remove this item.
                          </p>
                        </div>

                        <div
                          className="d-flex justify-content-between align-items-center rounded-3 p-3 mb-4"
                          style={{ backgroundColor: "#f4edff" }}
                        >
                          <span className="fw-semibold" style={{ color: DARK }}>
                            Total Price ({quantity} × ₹
                            {Number(food.price ?? 0).toFixed(2)})
                          </span>

                          <span
                            className="fw-bold fs-4"
                            style={{ color: PURPLE }}
                          >
                            ₹{totalPrice.toFixed(2)}
                          </span>
                        </div>

                        <button
                          type="button"
                          className="btn btn-lg w-100 rounded-pill text-white fw-bold"
                          onClick={() => navigate("/customer/cart")}
                          style={{
                            backgroundColor: PURPLE,
                            border: "none",
                            minHeight: 54,
                          }}
                        >
                          View Cart
                        </button>
                      </>
                    )}

                    {message && (
                      <div className="alert alert-success mt-3 mb-0">
                        {message}
                      </div>
                    )}

                    {error && (
                      <div className="alert alert-danger mt-3 mb-0">
                        {error}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      {/* Different restaurant confirmation popup */}
      {showReplacePopup && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex justify-content-center align-items-center p-3"
          style={{
            backgroundColor: "rgba(0, 0, 0, 0.6)",
            zIndex: 2000,
          }}
        >
          <div
            className="bg-white rounded-4 shadow-lg p-4"
            style={{ width: "100%", maxWidth: 430 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="replace-cart-title"
          >
            <div className="text-center mb-3">
              <div style={{ fontSize: 42 }}>🛒</div>

              <h4
                id="replace-cart-title"
                className="fw-bold mt-2"
                style={{ color: DARK }}
              >
                Replace your cart?
              </h4>
            </div>

            <p className="text-secondary text-center">
              Your cart contains food from another restaurant. To add{" "}
              <strong>{food?.name}</strong> from{" "}
              <strong>{restaurant?.name}</strong>, you need to replace your
              existing cart.
            </p>

            <p className="text-secondary small text-center">
              Your existing restaurant's cart items will be removed.
            </p>

            <button
              type="button"
              className="btn w-100 rounded-pill text-white fw-bold py-2 mb-2"
              style={{ backgroundColor: PURPLE }}
              onClick={replaceCartAndAdd}
              disabled={replacingCart}
            >
              {replacingCart ? "Replacing Cart..." : "Replace Cart"}
            </button>

            <button
              type="button"
              className="btn btn-outline-secondary w-100 rounded-pill fw-semibold py-2"
              onClick={() => setShowReplacePopup(false)}
              disabled={replacingCart}
            >
              Keep Existing
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default CustomerFoodDetails;