
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

const API_BASE_URL =
  import.meta.env.DEV
    ? "http://localhost:8080"
    : "https://foodxpress-fmpb.onrender.com";

const PURPLE = "#641bc2";
const DARK_PURPLE = "#351078";

const CHART_COLORS = [
  "#641bc2",
  "#8b5cf6",
  "#a78bfa",
  "#c084fc",
  "#7c3aed",
  "#9333ea",
  "#6d28d9",
  "#4c1d95",
];

function getAdminToken() {
  return (
    localStorage.getItem("adminToken") ||
    sessionStorage.getItem("adminToken")
  );
}

function toNumber(value) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return 0;
  }

  const number = Number(
    String(value).replace(/[₹,%\s]/g, "")
  );

  return Number.isFinite(number) ? number : 0;
}

function firstValue(object, keys, fallback = null) {
  if (!object || typeof object !== "object") {
    return fallback;
  }

  for (const key of keys) {
    if (
      object[key] !== undefined &&
      object[key] !== null &&
      object[key] !== ""
    ) {
      return object[key];
    }
  }

  return fallback;
}

/* =========================
   RESTAURANT HELPERS
========================= */

function getRestaurantId(restaurant) {
  return firstValue(
    restaurant,
    ["id", "restaurantId", "ownerId"],
    null
  );
}

function getRestaurantName(restaurant) {
  return (
    firstValue(
      restaurant,
      [
        "name",
        "restaurantName",
        "restaurant_name",
        "businessName",
        "hotelName",
      ],
      "Unknown Restaurant"
    ) || "Unknown Restaurant"
  );
}

function getRestaurantStatus(restaurant) {
  const raw = firstValue(
    restaurant,
    [
      "status",
      "restaurantStatus",
      "approvalStatus",
      "accountStatus",
      "approval",
    ],
    null
  );

  if (raw !== null) {
    return String(raw).toUpperCase();
  }

  if (restaurant?.approved === true) {
    return "APPROVED";
  }

  if (restaurant?.approved === false) {
    return "PENDING";
  }

  return "UNKNOWN";
}

function getRestaurantRating(restaurant) {
  return firstValue(
    restaurant,
    [
      "rating",
      "averageRating",
      "avgRating",
      "feedbackScore",
      "reviewScore",
    ],
    null
  );
}

/* =========================
   ORDER HELPERS
========================= */

function getOrderStatus(order) {
  return String(
    firstValue(
      order,
      ["status", "orderStatus"],
      "UNKNOWN"
    )
  ).toUpperCase();
}

function getOrderDate(order) {
  return firstValue(
    order,
    [
      "createdAt",
      "orderDate",
      "orderedAt",
      "createdDate",
      "date",
    ],
    null
  );
}

function getOrderTotal(order) {
  return toNumber(
    firstValue(
      order,
      [
        "totalAmount",
        "grandTotal",
        "orderTotal",
        "total",
        "amount",
        "finalAmount",
      ],
      0
    )
  );
}

function getOrderItems(order) {
  const items = firstValue(
    order,
    [
      "items",
      "orderItems",
      "foodItems",
      "orderDetails",
    ],
    []
  );

  return Array.isArray(items) ? items : [];
}

/* =========================
   ITEM HELPERS
========================= */

function getItemName(item) {
  if (item?.foodItem?.name) {
    return item.foodItem.name;
  }

  if (item?.foodItem?.foodName) {
    return item.foodItem.foodName;
  }

  return firstValue(
    item,
    [
      "foodName",
      "itemName",
      "name",
      "productName",
      "foodItemName",
    ],
    "Unknown Item"
  );
}

function getItemQuantity(item) {
  return toNumber(
    firstValue(
      item,
      ["quantity", "qty", "count"],
      1
    )
  );
}

function getItemPrice(item) {
  return toNumber(
    firstValue(
      item,
      [
        "price",
        "unitPrice",
        "itemPrice",
        "foodPrice",
        "sellingPrice",
      ],
      0
    )
  );
}

function getItemRevenue(item) {
  const directRevenue = firstValue(
    item,
    [
      "totalPrice",
      "subtotal",
      "subTotal",
      "lineTotal",
      "total",
    ],
    null
  );

  if (directRevenue !== null) {
    return toNumber(directRevenue);
  }

  return (
    getItemQuantity(item) *
    getItemPrice(item)
  );
}

/*
 * IMPORTANT:
 * Restaurant ID is taken from the ITEM first.
 *
 * This is the key fix.
 */
function getItemRestaurantId(item, order) {
  if (
    item?.restaurantId !== undefined &&
    item?.restaurantId !== null
  ) {
    return item.restaurantId;
  }

  if (
    item?.restaurant?.id !== undefined &&
    item?.restaurant?.id !== null
  ) {
    return item.restaurant.id;
  }

  if (
    item?.restaurant?.restaurantId !==
      undefined &&
    item?.restaurant?.restaurantId !== null
  ) {
    return item.restaurant.restaurantId;
  }

  if (
    item?.foodItem?.restaurantId !==
      undefined &&
    item?.foodItem?.restaurantId !== null
  ) {
    return item.foodItem.restaurantId;
  }

  if (
    item?.foodItem?.restaurant?.id !==
      undefined &&
    item?.foodItem?.restaurant?.id !== null
  ) {
    return item.foodItem.restaurant.id;
  }

  /*
   * Fallback only if item does not have
   * restaurant information.
   */
  if (
    order?.restaurantId !== undefined &&
    order?.restaurantId !== null
  ) {
    return order.restaurantId;
  }

  return null;
}

/*
 * Get restaurant name directly from the item.
 */
function getItemRestaurantName(item) {
  const name = firstValue(
    item,
    [
      "restaurantName",
      "restaurant_name",
      "restaurant?.name",
    ],
    null
  );

  if (
    typeof name === "string" &&
    name.trim() !== ""
  ) {
    return name.trim();
  }

  if (
    item?.restaurant?.name &&
    String(item.restaurant.name).trim() !== ""
  ) {
    return String(
      item.restaurant.name
    ).trim();
  }

  if (
    item?.restaurant?.restaurantName &&
    String(
      item.restaurant.restaurantName
    ).trim() !== ""
  ) {
    return String(
      item.restaurant.restaurantName
    ).trim();
  }

  if (
    item?.foodItem?.restaurant?.name &&
    String(
      item.foodItem.restaurant.name
    ).trim() !== ""
  ) {
    return String(
      item.foodItem.restaurant.name
    ).trim();
  }

  return null;
}

/*
 * This function resolves the actual restaurant name.
 *
 * Priority:
 *
 * 1. restaurantId -> restaurant API
 * 2. item's restaurantName
 * 3. nested restaurant name
 * 4. Unknown Restaurant
 */
function resolveRestaurantName(
  item,
  order,
  restaurantMap
) {
  const restaurantId =
    getItemRestaurantId(
      item,
      order
    );

  if (
    restaurantId !== null &&
    restaurantId !== undefined
  ) {
    const restaurant =
      restaurantMap.get(
        String(restaurantId)
      );

    if (restaurant) {
      return getRestaurantName(
        restaurant
      );
    }
  }

  const itemName =
    getItemRestaurantName(item);

  if (
    itemName &&
    itemName.toLowerCase() !==
      "unknown restaurant"
  ) {
    return itemName;
  }

  return "Unknown Restaurant";
}

/* =========================
   FORMAT HELPERS
========================= */

function formatCurrency(value) {
  return `₹${toNumber(value).toLocaleString(
    "en-IN",
    {
      maximumFractionDigits: 2,
    }
  )}`;
}

function formatNumber(value) {
  return toNumber(value).toLocaleString(
    "en-IN"
  );
}

function formatDate(dateValue) {
  if (!dateValue) {
    return null;
  }

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date;
}

function getMonthYearLabel(date) {
  return date.toLocaleString(
    "en-IN",
    {
      month: "short",
      year: "numeric",
    }
  );
}

function isCompletedOrder(order) {
  const status =
    getOrderStatus(order);

  return [
    "DELIVERED",
    "COMPLETED",
    "PAID",
  ].includes(status);
}

function getProfit(order) {
  const value = firstValue(
    order,
    [
      "profit",
      "netProfit",
      "restaurantProfit",
      "restaurantEarnings",
      "restaurantAmount",
    ],
    null
  );

  return value === null
    ? null
    : toNumber(value);
}

/* =========================
   UI COMPONENTS
========================= */

function StatCard({
  title,
  value,
  subtitle,
  icon,
}) {
  return (
    <div className="col-12 col-sm-6 col-xl-3">
      <div
        className="card border-0 shadow-sm h-100"
        style={{
          borderRadius: "18px",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "5px",
            background: PURPLE,
          }}
        />

        <div className="card-body p-4">
          <div className="d-flex justify-content-between align-items-start">
            <div>
              <p
                className="text-muted mb-2"
                style={{
                  fontSize: "0.9rem",
                }}
              >
                {title}
              </p>

              <h3
                className="fw-bold mb-1"
                style={{
                  color: DARK_PURPLE,
                }}
              >
                {value}
              </h3>

              <small className="text-muted">
                {subtitle}
              </small>
            </div>

            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "12px",
                background: "#f0e9ff",
                color: PURPLE,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "1.3rem",
              }}
            >
              {icon}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SectionCard({
  title,
  subtitle,
  children,
}) {
  return (
    <div
      className="card border-0 shadow-sm mb-4"
      style={{
        borderRadius: "18px",
        overflow: "hidden",
      }}
    >
      <div className="card-body p-4">
        <div className="mb-3">
          <h5
            className="fw-bold mb-1"
            style={{
              color: DARK_PURPLE,
            }}
          >
            {title}
          </h5>

          {subtitle && (
            <p className="text-muted mb-0 small">
              {subtitle}
            </p>
          )}
        </div>

        {children}
      </div>
    </div>
  );
}

/* =========================
   MAIN PAGE
========================= */

function RestaurantAnalytics() {
  const navigate = useNavigate();

  const [restaurants, setRestaurants] =
    useState([]);

  const [orders, setOrders] =
    useState([]);

  const [
    selectedRestaurantId,
    setSelectedRestaurantId,
  ] = useState("ALL");

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [lastUpdated, setLastUpdated] =
    useState(null);

  /* =========================
     LOAD DATA
  ========================= */

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      setError("");

      const token =
        getAdminToken();

      if (!token) {
        navigate("/admin/login");
        return;
      }

      const headers = {
        Authorization: `Bearer ${token}`,
        "Content-Type":
          "application/json",
      };

      const [
        restaurantsResponse,
        ordersResponse,
      ] = await Promise.all([
        fetch(
          `${API_BASE_URL}/api/admin/restaurants`,
          {
            method: "GET",
            headers,
          }
        ),

        fetch(
          `${API_BASE_URL}/api/admin/orders`,
          {
            method: "GET",
            headers,
          }
        ),
      ]);

      if (
        restaurantsResponse.status ===
          401 ||
        restaurantsResponse.status ===
          403 ||
        ordersResponse.status ===
          401 ||
        ordersResponse.status ===
          403
      ) {
        localStorage.removeItem(
          "adminToken"
        );

        sessionStorage.removeItem(
          "adminToken"
        );

        navigate("/admin/login");
        return;
      }

      if (
        !restaurantsResponse.ok
      ) {
        throw new Error(
          `Unable to load restaurants (${restaurantsResponse.status})`
        );
      }

      if (!ordersResponse.ok) {
        throw new Error(
          `Unable to load orders (${ordersResponse.status})`
        );
      }

      const restaurantsData =
        await restaurantsResponse.json();

      const ordersData =
        await ordersResponse.json();

      const restaurantArray =
        Array.isArray(
          restaurantsData
        )
          ? restaurantsData
          : restaurantsData?.restaurants ||
            restaurantsData?.data ||
            [];

      const orderArray =
        Array.isArray(
          ordersData
        )
          ? ordersData
          : ordersData?.orders ||
            ordersData?.data ||
            [];

      setRestaurants(
        Array.isArray(
          restaurantArray
        )
          ? restaurantArray
          : []
      );

      setOrders(
        Array.isArray(
          orderArray
        )
          ? orderArray
          : []
      );

      setLastUpdated(
        new Date()
      );
    } catch (err) {
      console.error(
        "Restaurant analytics error:",
        err
      );

      setError(
        err.message ||
          "Unable to load restaurant analytics."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  /* =========================
     RESTAURANT MAP
  ========================= */

  const restaurantMap =
    useMemo(() => {
      const map = new Map();

      restaurants.forEach(
        (restaurant) => {
          const id =
            getRestaurantId(
              restaurant
            );

          if (
            id !== null &&
            id !== undefined
          ) {
            map.set(
              String(id),
              restaurant
            );
          }
        }
      );

      return map;
    }, [restaurants]);

  /* =========================
     SELECTED RESTAURANT
  ========================= */

  const selectedRestaurant =
    useMemo(() => {
      if (
        selectedRestaurantId ===
        "ALL"
      ) {
        return null;
      }

      return restaurants.find(
        (restaurant) =>
          String(
            getRestaurantId(
              restaurant
            )
          ) ===
          String(
            selectedRestaurantId
          )
      );
    }, [
      restaurants,
      selectedRestaurantId,
    ]);

  /* =========================
     FILTER ORDERS
  ========================= */

  const filteredOrders =
    useMemo(() => {
      if (
        selectedRestaurantId ===
        "ALL"
      ) {
        return orders;
      }

      /*
       * IMPORTANT:
       * An order can contain food from
       * different restaurants.
       *
       * Therefore we check ITEM restaurantId,
       * not only order.restaurantId.
       */
      return orders.filter(
        (order) => {
          const items =
            getOrderItems(
              order
            );

          return items.some(
            (item) => {
              const itemRestaurantId =
                getItemRestaurantId(
                  item,
                  order
                );

              return (
                String(
                  itemRestaurantId
                ) ===
                String(
                  selectedRestaurantId
                )
              );
            }
          );
        }
      );
    }, [
      orders,
      selectedRestaurantId,
    ]);

  /* =========================
     FILTER RESTAURANTS
  ========================= */

  const filteredRestaurants =
    useMemo(() => {
      if (
        selectedRestaurantId ===
        "ALL"
      ) {
        return restaurants;
      }

      return restaurants.filter(
        (restaurant) =>
          String(
            getRestaurantId(
              restaurant
            )
          ) ===
          String(
            selectedRestaurantId
          )
      );
    }, [
      restaurants,
      selectedRestaurantId,
    ]);

  /* =========================
     BASIC STATS
  ========================= */

  const totalRestaurants =
    filteredRestaurants.length;

  const totalOrders =
    filteredOrders.length;

  const completedOrders =
    filteredOrders.filter(
      isCompletedOrder
    );

  /*
   * Total sales remains order-level
   * for the overall page.
   */
  const totalSales =
    filteredOrders.reduce(
      (sum, order) =>
        sum +
        getOrderTotal(order),
      0
    );

  const totalItemsSold =
    filteredOrders.reduce(
      (sum, order) => {
        const items =
          getOrderItems(
            order
          );

        return (
          sum +
          items.reduce(
            (
              itemSum,
              item
            ) =>
              itemSum +
              getItemQuantity(
                item
              ),
            0
          )
        );
      },
      0
    );

  const profitValues =
    filteredOrders
      .map(getProfit)
      .filter(
        (value) =>
          value !== null
      );

  const totalProfit =
    profitValues.length >
    0
      ? profitValues.reduce(
          (
            sum,
            value
          ) =>
            sum + value,
          0
        )
      : null;

  /* =========================
     RESTAURANT-WISE SALES
  ========================= */

  const restaurantSalesData =
    useMemo(() => {
      const map = {};

      filteredOrders.forEach(
        (order) => {
          const items =
            getOrderItems(
              order
            );

          items.forEach(
            (item) => {
              const restaurantId =
                getItemRestaurantId(
                  item,
                  order
                );

              const restaurantName =
                resolveRestaurantName(
                  item,
                  order,
                  restaurantMap
                );

              const key =
                restaurantId !==
                  null &&
                restaurantId !==
                  undefined
                  ? `id-${restaurantId}`
                  : `name-${restaurantName}`;

              if (!map[key]) {
                map[key] = {
                  id: restaurantId,
                  restaurant:
                    restaurantName,
                  orders: new Set(),
                  sales: 0,
                  items: 0,
                };
              }

              /*
               * Count an order only once
               * for that restaurant.
               */
              if (
                order?.id !==
                undefined
              ) {
                map[
                  key
                ].orders.add(
                  order.id
                );
              }

              /*
               * IMPORTANT:
               * Restaurant sales come from
               * the restaurant's items,
               * not the whole order total.
               */
              map[
                key
              ].sales +=
                getItemRevenue(
                  item
                );

              map[
                key
              ].items +=
                getItemQuantity(
                  item
                );
            }
          );
        }
      );

      return Object.values(
        map
      )
        .map(
          (item) => ({
            ...item,
            orders:
              item.orders
                .size,
          })
        )
        .sort(
          (a, b) =>
            b.sales -
            a.sales
        )
        .slice(0, 15);
    }, [
      filteredOrders,
      restaurantMap,
    ]);

  /* =========================
     ITEM SALES DATA
  ========================= */

  const itemSalesData =
    useMemo(() => {
      const map = {};

      filteredOrders.forEach(
        (order) => {
          const items =
            getOrderItems(
              order
            );

          items.forEach(
            (item) => {
              const itemName =
                getItemName(
                  item
                );

              const restaurantId =
                getItemRestaurantId(
                  item,
                  order
                );

              const restaurantName =
                resolveRestaurantName(
                  item,
                  order,
                  restaurantMap
                );

              /*
               * Restaurant is part of
               * the grouping key.
               *
               * So:
               *
               * Chicken Biryani
               * Sweet Moments
               *
               * and
               *
               * Chicken Biryani
               * Mithai Raja
               *
               * remain separate.
               */
              const restaurantKey =
                restaurantId !==
                  null &&
                restaurantId !==
                  undefined
                  ? String(
                      restaurantId
                    )
                  : restaurantName;

              const key = `${restaurantKey}-${itemName}`;

              if (!map[key]) {
                map[key] = {
                  item:
                    itemName,
                  restaurant:
                    restaurantName,
                  restaurantId:
                    restaurantId,
                  quantity: 0,
                  revenue: 0,
                  prices: [],
                };
              }

              const quantity =
                getItemQuantity(
                  item
                );

              const price =
                getItemPrice(
                  item
                );

              map[
                key
              ].quantity +=
                quantity;

              map[
                key
              ].revenue +=
                getItemRevenue(
                  item
                );

              if (
                price > 0
              ) {
                map[
                  key
                ].prices.push(
                  price
                );
              }
            }
          );
        }
      );

      return Object.values(
        map
      )
        .map(
          (item) => ({
            ...item,
            averagePrice:
              item.prices
                .length >
              0
                ? item.prices.reduce(
                    (
                      sum,
                      value
                    ) =>
                      sum +
                      value,
                    0
                  ) /
                  item
                    .prices
                    .length
                : 0,
          })
        )
        .sort(
          (a, b) =>
            b.quantity -
            a.quantity
        );
    }, [
      filteredOrders,
      restaurantMap,
    ]);

  /* =========================
     TOP PRODUCTS
  ========================= */

  const topProducts =
    useMemo(() => {
      const map = {};

      itemSalesData.forEach(
        (item) => {
          const key =
            item.item;

          if (!map[key]) {
            map[key] = {
              item: key,
              quantity: 0,
              revenue: 0,
            };
          }

          map[key].quantity +=
            item.quantity;

          map[key].revenue +=
            item.revenue;
        }
      );

      return Object.values(
        map
      )
        .sort(
          (a, b) =>
            b.quantity -
            a.quantity
        )
        .slice(0, 10);
    }, [
      itemSalesData,
    ]);

  /* =========================
     MONTHLY SALES
  ========================= */

  const monthlySalesData =
    useMemo(() => {
      const map = {};

      filteredOrders.forEach(
        (order) => {
          const date =
            formatDate(
              getOrderDate(
                order
              )
            );

          if (!date) {
            return;
          }

          const key = `${date.getFullYear()}-${String(
            date.getMonth() +
              1
          ).padStart(
            2,
            "0"
          )}`;

          if (!map[key]) {
            map[key] = {
              key,
              month:
                getMonthYearLabel(
                  date
                ),
              sales: 0,
              orders: 0,
            };
          }

          map[key].sales +=
            getOrderTotal(
              order
            );

          map[key].orders +=
            1;
        }
      );

      return Object.values(
        map
      )
        .sort(
          (a, b) =>
            a.key.localeCompare(
              b.key
            )
        )
        .slice(-12);
    }, [
      filteredOrders,
    ]);

  const monthlyOrderData =
    useMemo(() => {
      return monthlySalesData.map(
        (item) => ({
          month:
            item.month,
          orders:
            item.orders,
        })
      );
    }, [
      monthlySalesData,
    ]);

  /* =========================
     ORDER STATUS
  ========================= */

  const statusData =
    useMemo(() => {
      const map = {};

      filteredOrders.forEach(
        (order) => {
          const status =
            getOrderStatus(
              order
            );

          map[status] =
            (map[status] ||
              0) + 1;
        }
      );

      return Object.entries(
        map
      )
        .map(
          ([
            name,
            value,
          ]) => ({
            name,
            value,
          })
        )
        .sort(
          (a, b) =>
            b.value -
            a.value
        );
    }, [
      filteredOrders,
    ]);

  /* =========================
     RATINGS
  ========================= */

  const restaurantRatingData =
    useMemo(() => {
      return filteredRestaurants
        .map(
          (restaurant) => {
            const rating =
              getRestaurantRating(
                restaurant
              );

            if (
              rating ===
                null ||
              rating ===
                undefined ||
              rating ===
                ""
            ) {
              return null;
            }

            return {
              restaurant:
                getRestaurantName(
                  restaurant
                ),
              rating:
                toNumber(
                  rating
                ),
            };
          }
        )
        .filter(Boolean)
        .sort(
          (a, b) =>
            b.rating -
            a.rating
        );
    }, [
      filteredRestaurants,
    ]);

  /* =========================
     RESTAURANT PERFORMANCE
  ========================= */

  const restaurantPerformanceData =
    useMemo(() => {
      const map = {};

      filteredOrders.forEach(
        (order) => {
          const items =
            getOrderItems(
              order
            );

          items.forEach(
            (item) => {
              const restaurantId =
                getItemRestaurantId(
                  item,
                  order
                );

              const restaurantName =
                resolveRestaurantName(
                  item,
                  order,
                  restaurantMap
                );

              const key =
                restaurantId !==
                  null &&
                restaurantId !==
                  undefined
                  ? `id-${restaurantId}`
                  : `name-${restaurantName}`;

              if (!map[key]) {
                map[key] = {
                  id: restaurantId,
                  restaurant:
                    restaurantName,
                  orders:
                    new Set(),
                  sales: 0,
                  items: 0,
                };
              }

              if (
                order?.id !==
                undefined
              ) {
                map[
                  key
                ].orders.add(
                  order.id
                );
              }

              /*
               * Again, only this restaurant's
               * items are counted.
               */
              map[
                key
              ].sales +=
                getItemRevenue(
                  item
                );

              map[
                key
              ].items +=
                getItemQuantity(
                  item
                );
            }
          );
        }
      );

      return Object.values(
        map
      )
        .map(
          (restaurant) => ({
            ...restaurant,
            orders:
              restaurant
                .orders
                .size,
          })
        )
        .sort(
          (a, b) =>
            b.sales -
            a.sales
        );
    }, [
      filteredOrders,
      restaurantMap,
    ]);

  /* =========================
     AVERAGE ORDER VALUE
  ========================= */

  const averageOrderValue =
    totalOrders > 0
      ? totalSales /
        totalOrders
      : 0;

  const hasOrderDates =
    monthlySalesData.length >
    0;

  const hasItemData =
    itemSalesData.length >
    0;

  const hasRatings =
    restaurantRatingData.length >
    0;

  const hasProfit =
    totalProfit !== null;

  /* =========================
     RESTAURANT STATUS
  ========================= */

  const restaurantStatusData =
    useMemo(() => {
      const map = {};

      filteredRestaurants.forEach(
        (restaurant) => {
          const status =
            getRestaurantStatus(
              restaurant
            );

          map[status] =
            (map[status] ||
              0) + 1;
        }
      );

      return Object.entries(
        map
      )
        .map(
          ([
            name,
            value,
          ]) => ({
            name,
            value,
          })
        )
        .sort(
          (a, b) =>
            b.value -
            a.value
        );
    }, [
      filteredRestaurants,
    ]);

  /* =========================
     RENDER
  ========================= */

  return (
    <div
      className="min-vh-100"
      style={{
        background:
          "#f7f5fb",
      }}
    >
      {/* NAVBAR */}
      <nav
        className="navbar navbar-dark px-3 px-md-4"
        style={{
          background:
            "linear-gradient(135deg, #351078, #641bc2)",
        }}
      >
        <div className="container-fluid">
          <div
            className="d-flex align-items-center"
            style={{
              minWidth: 0,
            }}
          >
            <button
              type="button"
              className="btn btn-light btn-sm me-3"
              onClick={() =>
                navigate(
                  "/admin/restaurants"
                )
              }
            >
              ← Back
            </button>

            <span
              className="navbar-brand fw-bold mb-0"
              style={{
                whiteSpace:
                  "nowrap",
                overflow:
                  "hidden",
                textOverflow:
                  "ellipsis",
              }}
            >
              ♨ Food Xpress Admin
            </span>
          </div>

          <button
            type="button"
            className="btn btn-outline-light btn-sm"
            onClick={() =>
              navigate(
                "/admin/dashboard"
              )
            }
          >
            Dashboard
          </button>
        </div>
      </nav>

      <main className="container-fluid px-3 px-md-4 py-4">
        {/* HEADER */}
        <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3 mb-4">
          <div>
            <h2
              className="fw-bold mb-1"
              style={{
                color:
                  DARK_PURPLE,
              }}
            >
              📊 Restaurant Analytics
            </h2>

            <p className="text-muted mb-0">
              Analyse restaurant sales,
              products, orders, pricing,
              performance and feedback.
            </p>

            {lastUpdated && (
              <small className="text-muted">
                Last updated:{" "}
                {lastUpdated.toLocaleString(
                  "en-IN"
                )}
              </small>
            )}
          </div>

          <div className="d-flex flex-wrap gap-2">
            <select
              className="form-select"
              value={
                selectedRestaurantId
              }
              onChange={(event) =>
                setSelectedRestaurantId(
                  event.target.value
                )
              }
              style={{
                minWidth:
                  "220px",
                borderColor:
                  "#d8cced",
              }}
            >
              <option value="ALL">
                All Restaurants
              </option>

              {restaurants.map(
                (
                  restaurant
                ) => {
                  const id =
                    getRestaurantId(
                      restaurant
                    );

                  return (
                    <option
                      key={
                        id ??
                        getRestaurantName(
                          restaurant
                        )
                      }
                      value={id}
                    >
                      {getRestaurantName(
                        restaurant
                      )}
                    </option>
                  );
                }
              )}
            </select>

            <button
              type="button"
              className="btn text-white"
              style={{
                background:
                  PURPLE,
              }}
              onClick={
                loadAnalytics
              }
              disabled={loading}
            >
              {loading
                ? "Refreshing..."
                : "↻ Refresh"}
            </button>
          </div>
        </div>

        {/* ERROR */}
        {error && (
          <div
            className="alert alert-danger"
            role="alert"
          >
            <strong>
              Analytics Error:
            </strong>{" "}
            {error}
          </div>
        )}

        {/* LOADING */}
        {loading ? (
          <div
            className="card border-0 shadow-sm"
            style={{
              borderRadius:
                "18px",
            }}
          >
            <div className="card-body text-center py-5">
              <div
                className="spinner-border"
                style={{
                  color:
                    PURPLE,
                }}
              />

              <p className="mt-3 mb-0 text-muted">
                Loading restaurant
                analytics...
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* STATS */}
            <div className="row g-3 mb-4">
              <StatCard
                title="Restaurants"
                value={formatNumber(
                  totalRestaurants
                )}
                subtitle={
                  selectedRestaurant
                    ? "Selected restaurant"
                    : "All restaurants"
                }
                icon="🏪"
              />

              <StatCard
                title="Total Orders"
                value={formatNumber(
                  totalOrders
                )}
                subtitle="Orders in selected scope"
                icon="🛒"
              />

              <StatCard
                title="Total Sales"
                value={formatCurrency(
                  totalSales
                )}
                subtitle="Order value"
                icon="💰"
              />

              <StatCard
                title="Items Sold"
                value={formatNumber(
                  totalItemsSold
                )}
                subtitle="Food quantities sold"
                icon="🍽️"
              />
            </div>

            {/* SECONDARY STATS */}
            <div className="row g-3 mb-4">
              <div className="col-12 col-md-4">
                <div
                  className="card border-0 shadow-sm h-100"
                  style={{
                    borderRadius:
                      "18px",
                  }}
                >
                  <div className="card-body p-4">
                    <p className="text-muted mb-2">
                      Average Order Value
                    </p>

                    <h4
                      className="fw-bold"
                      style={{
                        color:
                          DARK_PURPLE,
                      }}
                    >
                      {formatCurrency(
                        averageOrderValue
                      )}
                    </h4>

                    <small className="text-muted">
                      Total sales ÷ total orders
                    </small>
                  </div>
                </div>
              </div>

              <div className="col-12 col-md-4">
                <div
                  className="card border-0 shadow-sm h-100"
                  style={{
                    borderRadius:
                      "18px",
                  }}
                >
                  <div className="card-body p-4">
                    <p className="text-muted mb-2">
                      Completed Orders
                    </p>

                    <h4
                      className="fw-bold"
                      style={{
                        color:
                          DARK_PURPLE,
                      }}
                    >
                      {formatNumber(
                        completedOrders.length
                      )}
                    </h4>

                    <small className="text-muted">
                      Delivered/completed orders
                    </small>
                  </div>
                </div>
              </div>

              <div className="col-12 col-md-4">
                <div
                  className="card border-0 shadow-sm h-100"
                  style={{
                    borderRadius:
                      "18px",
                  }}
                >
                  <div className="card-body p-4">
                    <p className="text-muted mb-2">
                      Restaurant Profit
                    </p>

                    <h4
                      className="fw-bold"
                      style={{
                        color:
                          DARK_PURPLE,
                      }}
                    >
                      {hasProfit
                        ? formatCurrency(
                            totalProfit
                          )
                        : "Not available"}
                    </h4>

                    <small className="text-muted">
                      {hasProfit
                        ? "Based on backend profit data"
                        : "Backend does not currently provide profit data"}
                    </small>
                  </div>
                </div>
              </div>
            </div>

            {/* RESTAURANT-WISE SALES */}
            <SectionCard
              title="📈 Restaurant-wise Sales"
              subtitle="Compare order count, sales and items sold for each restaurant."
            >
              {restaurantSalesData.length ===
              0 ? (
                <div className="text-center text-muted py-5">
                  No order sales data is
                  available.
                </div>
              ) : (
                <div
                  style={{
                    width:
                      "100%",
                    height:
                      "380px",
                  }}
                >
                  <ResponsiveContainer>
                    <BarChart
                      data={
                        restaurantSalesData
                      }
                      margin={{
                        top: 10,
                        right: 20,
                        left: 10,
                        bottom: 60,
                      }}
                    >
                      <CartesianGrid strokeDasharray="3 3" />

                      <XAxis
                        dataKey="restaurant"
                        angle={-25}
                        textAnchor="end"
                        interval={0}
                        height={80}
                      />

                      <YAxis />

                      <Tooltip
                        formatter={(
                          value,
                          name
                        ) => {
                          if (
                            name ===
                            "Sales"
                          ) {
                            return [
                              formatCurrency(
                                value
                              ),
                              "Sales",
                            ];
                          }

                          return [
                            formatNumber(
                              value
                            ),
                            name,
                          ];
                        }}
                      />

                      <Legend />

                      <Bar
                        dataKey="sales"
                        name="Sales"
                        fill={
                          PURPLE
                        }
                        radius={[
                          6,
                          6,
                          0,
                          0,
                        ]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SectionCard>

            {/* MONTHLY SALES */}
            <div className="row g-4">
              <div className="col-12 col-xl-8">
                <SectionCard
                  title="📅 Monthly / Annual Sales Report"
                  subtitle="Revenue trend based on order dates returned by the backend."
                >
                  {!hasOrderDates ? (
                    <div className="text-center text-muted py-5">
                      Order date information is
                      not available, so the
                      monthly sales chart cannot
                      be calculated.
                    </div>
                  ) : (
                    <div
                      style={{
                        width:
                          "100%",
                        height:
                          "350px",
                      }}
                    >
                      <ResponsiveContainer>
                        <LineChart
                          data={
                            monthlySalesData
                          }
                        >
                          <CartesianGrid strokeDasharray="3 3" />

                          <XAxis
                            dataKey="month"
                          />

                          <YAxis />

                          <Tooltip
                            formatter={(
                              value
                            ) =>
                              formatCurrency(
                                value
                              )
                            }
                          />

                          <Legend />

                          <Line
                            type="monotone"
                            dataKey="sales"
                            name="Sales"
                            stroke={
                              PURPLE
                            }
                            strokeWidth={
                              3
                            }
                            dot={{
                              r: 4,
                            }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </SectionCard>
              </div>

              {/* ORDER STATUS */}
              <div className="col-12 col-xl-4">
                <SectionCard
                  title="📦 Order Status"
                  subtitle="Current order status distribution."
                >
                  {statusData.length ===
                  0 ? (
                    <div className="text-center text-muted py-5">
                      No order status data
                      available.
                    </div>
                  ) : (
                    <div
                      style={{
                        width:
                          "100%",
                        height:
                          "350px",
                      }}
                    >
                      <ResponsiveContainer>
                        <PieChart>
                          <Pie
                            data={
                              statusData
                            }
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="45%"
                            outerRadius={
                              100
                            }
                            label
                          >
                            {statusData.map(
                              (
                                entry,
                                index
                              ) => {
                                const ORDER_STATUS_COLORS = {
                                  DELIVERED: "#22c55e",
                                  CANCELLED: "#ef4444",
                                  OUT_FOR_DELIVERY: "#3b82f6",
                                  ON_THE_WAY: "#f97316",
                                  PICKED_UP: "#8b5cf6",
                                  ACCEPTED: "#06b6d4",
                                  CONFIRMED: "#14b8a6",
                                  PREPARING: "#eab308",
                                  PENDING: "#f59e0b",
                                  PAID: "#ec4899",
                                  PAYMENT_PENDING: "#a855f7",
                                  COMPLETED: "#10b981",
                                  REJECTED: "#dc2626",
                                  REFUNDED: "#64748b",
                                  UNKNOWN: "#94a3b8",
                                };

                                return (
                                  <Cell
                                    key={`status-${index}`}
                                    fill={
                                      ORDER_STATUS_COLORS[
                                        entry.name
                                      ] ||
                                      "#94a3b8"
                                    }
                                  />
                                );
                              }
                            )}
                          </Pie>

                          <Tooltip />

                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </SectionCard>
              </div>
            </div>

            {/* TOP PRODUCTS */}
            <SectionCard
              title="🏆 Best-Selling Products"
              subtitle="Products ranked by quantity sold."
            >
              {!hasItemData ? (
                <div className="text-center text-muted py-5">
                  Food item sales data is not
                  available in the order response.
                </div>
              ) : (
                <>
                  <div
                    style={{
                      width:
                        "100%",
                      height:
                        "380px",
                    }}
                  >
                    <ResponsiveContainer>
                      <BarChart
                        data={
                          topProducts
                        }
                      >
                        <CartesianGrid strokeDasharray="3 3" />

                        <XAxis
                          dataKey="item"
                          angle={-30}
                          textAnchor="end"
                          interval={0}
                          height={100}
                        />

                        <YAxis />

                        <Tooltip
                          formatter={(
                            value,
                            name
                          ) => [
                            name ===
                            "quantity"
                              ? formatNumber(
                                  value
                                )
                              : formatCurrency(
                                  value
                                ),
                            name ===
                            "quantity"
                              ? "Units Sold"
                              : "Revenue",
                          ]}
                        />

                        <Legend />

                        <Bar
                          dataKey="quantity"
                          name="Units Sold"
                          fill={
                            PURPLE
                          }
                          radius={[
                            6,
                            6,
                            0,
                            0,
                          ]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="table-responsive mt-4">
                    <table className="table table-hover align-middle">
                      <thead>
                        <tr>
                          <th>
                            Rank
                          </th>

                          <th>
                            Food Item
                          </th>

                          <th>
                            Units Sold
                          </th>

                          <th>
                            Revenue
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {topProducts.map(
                          (
                            product,
                            index
                          ) => (
                            <tr
                              key={
                                product.item
                              }
                            >
                              <td>
                                <strong>
                                  #
                                  {index +
                                    1}
                                </strong>
                              </td>

                              <td>
                                {
                                  product.item
                                }
                              </td>

                              <td>
                                {formatNumber(
                                  product.quantity
                                )}
                              </td>

                              <td>
                                {formatCurrency(
                                  product.revenue
                                )}
                              </td>
                            </tr>
                          )
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </SectionCard>

            {/* ITEM PRICE COMPARISON */}
            <SectionCard
              title="💰 Item Price Comparison Between Restaurants"
              subtitle="Compare the same food item across different restaurants."
            >
              {!hasItemData ? (
                <div className="text-center text-muted py-5">
                  Food item pricing data is not
                  available.
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover align-middle">
                    <thead>
                      <tr>
                        <th>
                          Food Item
                        </th>

                        <th>
                          Restaurant
                        </th>

                        <th>
                          Average Price
                        </th>

                        <th>
                          Units Sold
                        </th>

                        <th>
                          Revenue
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {itemSalesData
                        .slice(0, 50)
                        .map(
                          (
                            item,
                            index
                          ) => (
                            <tr
                              key={`${item.restaurantId || item.restaurant}-${item.item}-${index}`}
                            >
                              <td>
                                <strong>
                                  {
                                    item.item
                                  }
                                </strong>
                              </td>

                              <td>
                                <span
                                  className="badge rounded-pill"
                                  style={{
                                    background:
                                      "#eee5ff",
                                    color:
                                      DARK_PURPLE,
                                  }}
                                >
                                  {
                                    item.restaurant
                                  }
                                </span>
                              </td>

                              <td>
                                {item.averagePrice >
                                0
                                  ? formatCurrency(
                                      item.averagePrice
                                    )
                                  : "N/A"}
                              </td>

                              <td>
                                {formatNumber(
                                  item.quantity
                                )}
                              </td>

                              <td>
                                {formatCurrency(
                                  item.revenue
                                )}
                              </td>
                            </tr>
                          )
                        )}
                    </tbody>
                  </table>
                </div>
              )}
            </SectionCard>

            {/* RESTAURANT PERFORMANCE */}
            <SectionCard
              title="🏅 Restaurant Performance Comparison"
              subtitle="Restaurants ranked by sales performance."
            >
              {restaurantPerformanceData.length ===
              0 ? (
                <div className="text-center text-muted py-5">
                  No restaurant performance
                  data available.
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover align-middle">
                    <thead>
                      <tr>
                        <th>
                          Rank
                        </th>

                        <th>
                          Restaurant
                        </th>

                        <th>
                          Orders
                        </th>

                        <th>
                          Items Sold
                        </th>

                        <th>
                          Sales
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {restaurantPerformanceData.map(
                        (
                          restaurant,
                          index
                        ) => (
                          <tr
                            key={`${restaurant.id || restaurant.restaurant}-${index}`}
                          >
                            <td>
                              <span
                                className="fw-bold"
                                style={{
                                  color:
                                    DARK_PURPLE,
                                }}
                              >
                                #
                                {index +
                                  1}
                              </span>
                            </td>

                            <td>
                              <strong>
                                {
                                  restaurant.restaurant
                                }
                              </strong>
                            </td>

                            <td>
                              {formatNumber(
                                restaurant.orders
                              )}
                            </td>

                            <td>
                              {formatNumber(
                                restaurant.items
                              )}
                            </td>

                            <td>
                              <strong>
                                {formatCurrency(
                                  restaurant.sales
                                )}
                              </strong>
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </SectionCard>

            {/* FEEDBACK */}
            <SectionCard
              title="⭐ Restaurant Feedback / Ratings"
              subtitle="Restaurant ratings returned by the restaurant API."
            >
              {!hasRatings ? (
                <div className="alert alert-light border mb-0">
                  <strong>
                    Rating data is not
                    available.
                  </strong>

                  <div className="small text-muted mt-1">
                    The current restaurant API
                    response does not contain a
                    recognized rating/feedback
                    field, so no rating values are
                    being invented.
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    width:
                      "100%",
                    height:
                      "350px",
                  }}
                >
                  <ResponsiveContainer>
                    <BarChart
                      data={
                        restaurantRatingData
                      }
                    >
                      <CartesianGrid strokeDasharray="3 3" />

                      <XAxis
                        dataKey="restaurant"
                        angle={-25}
                        textAnchor="end"
                        interval={0}
                        height={90}
                      />

                      <YAxis
                        domain={[
                          0,
                          5,
                        ]}
                      />

                      <Tooltip />

                      <Bar
                        dataKey="rating"
                        name="Rating"
                        fill={
                          PURPLE
                        }
                        radius={[
                          6,
                          6,
                          0,
                          0,
                        ]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SectionCard>

            {/* RESTAURANT STATUS */}
            <SectionCard
              title="🏪 Restaurant Status"
              subtitle="Current restaurant approval/account status."
            >
              {restaurantStatusData.length ===
              0 ? (
                <div className="text-center text-muted py-5">
                  Restaurant status data is not
                  available.
                </div>
              ) : (
                <div className="row align-items-center">
                  <div className="col-12 col-lg-6">
                    <div
                      style={{
                        width:
                          "100%",
                        height:
                          "330px",
                      }}
                    >
                      <ResponsiveContainer>
                        <PieChart>
                          <Pie
                            data={
                              restaurantStatusData
                            }
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            outerRadius={
                              105
                            }
                            label
                          >
                            {restaurantStatusData.map(
                              (
                                entry,
                                index
                              ) => {
                                const RESTAURANT_STATUS_COLORS = {
                                  APPROVED: "#22c55e",
                                  PENDING: "#f59e0b",
                                  REJECTED: "#ef4444",
                                  BLOCKED: "#7f1d1d",
                                  SUSPENDED: "#f97316",
                                  UNKNOWN: "#94a3b8",
                                };

                                return (
                                  <Cell
                                    key={`restaurant-status-${index}`}
                                    fill={
                                      RESTAURANT_STATUS_COLORS[
                                        entry.name
                                      ] ||
                                      "#94a3b8"
                                    }
                                  />
                                );
                              }
                            )}
                          </Pie>

                          <Tooltip />

                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="col-12 col-lg-6">
                    <div className="table-responsive">
                      <table className="table align-middle">
                        <thead>
                          <tr>
                            <th>
                              Status
                            </th>

                            <th>
                              Restaurants
                            </th>
                          </tr>
                        </thead>

                        <tbody>
                          {restaurantStatusData.map(
                            (
                              item
                            ) => (
                              <tr
                                key={
                                  item.name
                                }
                              >
                                <td>
                                  {
                                    item.name
                                  }
                                </td>

                                <td>
                                  <strong>
                                    {formatNumber(
                                      item.value
                                    )}
                                  </strong>
                                </td>
                              </tr>
                            )
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </SectionCard>

            {/* MONTHLY ORDERS */}
            <SectionCard
              title="🛒 Monthly Order Report"
              subtitle="Number of orders per month."
            >
              {!hasOrderDates ? (
                <div className="text-center text-muted py-5">
                  Order date information is not
                  available.
                </div>
              ) : (
                <div
                  style={{
                    width:
                      "100%",
                    height:
                      "350px",
                  }}
                >
                  <ResponsiveContainer>
                    <BarChart
                      data={
                        monthlyOrderData
                      }
                    >
                      <CartesianGrid strokeDasharray="3 3" />

                      <XAxis
                        dataKey="month"
                      />

                      <YAxis />

                      <Tooltip />

                      <Legend />

                      <Bar
                        dataKey="orders"
                        name="Orders"
                        fill={
                          PURPLE
                        }
                        radius={[
                          6,
                          6,
                          0,
                          0,
                        ]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SectionCard>

            {/* FOOTER */}
            <div className="text-center text-muted py-3">
              <small>
                ♨ Food Xpress Admin —
                Restaurant Analytics
              </small>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

export default RestaurantAnalytics;
