
package com.example.FoodXpress_backend.service;

import com.example.FoodXpress_backend.dto.CouponRequest;
import com.example.FoodXpress_backend.dto.CouponResponse;
import com.example.FoodXpress_backend.dto.CustomerOrderResponse;
import com.example.FoodXpress_backend.dto.OrderItemResponse;
import com.example.FoodXpress_backend.dto.PlaceOrderRequest;
import com.example.FoodXpress_backend.dto.RazorpayOrderResponse;
import com.example.FoodXpress_backend.dto.VerifyRazorpayPaymentRequest;

import com.example.FoodXpress_backend.entity.CartItem;
import com.example.FoodXpress_backend.entity.Customer;
import com.example.FoodXpress_backend.entity.CustomerAddress;
import com.example.FoodXpress_backend.entity.CustomerOrder;
import com.example.FoodXpress_backend.entity.OrderItem;
import com.example.FoodXpress_backend.entity.Restaurant;

import com.example.FoodXpress_backend.repository.CartItemRepository;
import com.example.FoodXpress_backend.repository.CustomerAddressRepository;
import com.example.FoodXpress_backend.repository.CustomerOrderRepository;
import com.example.FoodXpress_backend.repository.CustomerRepository;

import com.razorpay.Refund;
import com.razorpay.RazorpayException;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
public class CustomerOrderService {

    private final CustomerOrderRepository orderRepository;
    private final CustomerRepository customerRepository;
    private final CustomerAddressRepository addressRepository;
    private final CartItemRepository cartItemRepository;
    private final CartService cartService;
    private final RazorpayPaymentService razorpayPaymentService;

    public CustomerOrderService(
            CustomerOrderRepository orderRepository,
            CustomerRepository customerRepository,
            CustomerAddressRepository addressRepository,
            CartItemRepository cartItemRepository,
            CartService cartService,
            RazorpayPaymentService razorpayPaymentService) {

        this.orderRepository = orderRepository;
        this.customerRepository = customerRepository;
        this.addressRepository = addressRepository;
        this.cartItemRepository = cartItemRepository;
        this.cartService = cartService;
        this.razorpayPaymentService = razorpayPaymentService;
    }

    // ============================================================
    // GET ALL CUSTOMER ORDERS
    // ============================================================

    @Transactional
    public List<CustomerOrderResponse> getCustomerOrders(Long customerId) {

        return orderRepository
                .findByCustomer_IdOrderByOrderDateDesc(customerId)
                .stream()
                .map(this::synchronizeRefundStatus)
                .map(this::toResponse)
                .toList();
    }

    // ============================================================
    // GET ONE CUSTOMER ORDER
    // ============================================================

    @Transactional
    public CustomerOrderResponse getOrder(
            Long customerId,
            Long orderId) {

        CustomerOrder order =
                findCustomerOrder(customerId, orderId);

        synchronizeRefundStatus(order);

        return toResponse(order);
    }

    // ============================================================
    // GET CUSTOMER LIVE ORDER TRACKING
    // ============================================================

    @Transactional(readOnly = true)
    public Map<String, Object> getTracking(
            Long customerId,
            Long orderId) {

        // Only the customer who owns this order can track it.
        CustomerOrder order =
                findCustomerOrder(customerId, orderId);

        Map<String, Object> response =
                new LinkedHashMap<>();

        response.put("orderId", order.getId());
        response.put("status", order.getStatus());

        // --------------------------------------------------------
        // CUSTOMER DELIVERY DESTINATION
        // Coordinates are saved when the order is placed.
        // --------------------------------------------------------

        Map<String, Object> destination =
                new LinkedHashMap<>();

        destination.put(
                "latitude",
                order.getDeliveryLatitude()
        );

        destination.put(
                "longitude",
                order.getDeliveryLongitude()
        );

        destination.put(
                "formattedAddress",
                order.getDeliveryFormattedAddress()
        );

        destination.put(
                "addressLine",
                order.getAddressLine()
        );

        destination.put(
                "city",
                order.getCity()
        );

        destination.put(
                "state",
                order.getState()
        );

        destination.put(
                "pincode",
                order.getPincode()
        );

        destination.put(
                "recipientName",
                order.getRecipientName()
        );

        response.put("destination", destination);

        // --------------------------------------------------------
        // DELIVERY PARTNER'S ACTUAL GPS LOCATION
        // Only show GPS when the order is ON_THE_WAY.
        // No simulated coordinates are used.
        // --------------------------------------------------------

        Map<String, Object> partnerLocation = null;

        boolean isOnTheWay =
                "ON_THE_WAY".equalsIgnoreCase(
                        order.getStatus()
                );

        if (isOnTheWay
                && order.getLastPartnerLatitude() != null
                && order.getLastPartnerLongitude() != null) {

            partnerLocation =
                    new LinkedHashMap<>();

            partnerLocation.put(
                    "latitude",
                    order.getLastPartnerLatitude()
            );

            partnerLocation.put(
                    "longitude",
                    order.getLastPartnerLongitude()
            );

            partnerLocation.put(
                    "locationUpdatedAt",
                    order.getLocationUpdatedAt()
            );
        }

        response.put(
                "partnerLocation",
                partnerLocation
        );

        // --------------------------------------------------------
        // RESTAURANT PICKUP POINTS
        // Supports orders containing multiple restaurants.
        // Each restaurant is returned only once.
        // --------------------------------------------------------

        Map<Long, Map<String, Object>> uniquePickupPoints =
                new LinkedHashMap<>();

        if (order.getItems() != null) {

            for (OrderItem item : order.getItems()) {

                if (item == null
                        || item.getRestaurant() == null) {

                    continue;
                }

                Restaurant restaurant =
                        item.getRestaurant();

                if (restaurant.getId() == null) {
                    continue;
                }

                if (!uniquePickupPoints.containsKey(
                        restaurant.getId())) {

                    Map<String, Object> pickup =
                            new LinkedHashMap<>();

                    pickup.put(
                            "restaurantId",
                            restaurant.getId()
                    );

                    pickup.put(
                            "name",
                            restaurant.getName()
                    );

                    pickup.put(
                            "latitude",
                            restaurant.getLatitude()
                    );

                    pickup.put(
                            "longitude",
                            restaurant.getLongitude()
                    );

                    uniquePickupPoints.put(
                            restaurant.getId(),
                            pickup
                    );
                }
            }
        }

        response.put(
                "pickupPoints",
                new ArrayList<>(
                        uniquePickupPoints.values()
                )
        );

        return response;
    }

    // ============================================================
    // PLACE ORDER
    // ============================================================

    @Transactional
    public CustomerOrderResponse placeOrder(
            Long customerId,
            PlaceOrderRequest request) {

        if (request == null || request.addressId() == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Please select a delivery address before placing your order."
            );
        }

        Customer customer =
                customerRepository.findById(customerId)
                        .orElseThrow(() ->
                                new ResponseStatusException(
                                        HttpStatus.NOT_FOUND,
                                        "Customer not found."
                                )
                        );

        CustomerAddress address =
                addressRepository
                        .findByIdAndCustomer_Id(
                                request.addressId(),
                                customerId
                        )
                        .orElseThrow(() ->
                                new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "The selected delivery address was not found."
                                )
                        );

        List<CartItem> cartItems =
                cartItemRepository
                        .findByCustomer_IdOrderByIdAsc(customerId);

        if (cartItems.isEmpty()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Your cart is empty."
            );
        }

        String paymentMethod = "RAZORPAY";

        if (request.paymentMethod() != null
                && !request.paymentMethod().isBlank()) {

            paymentMethod =
                    request.paymentMethod()
                            .trim()
                            .toUpperCase(Locale.ROOT);
        }

        if (!"RAZORPAY".equals(paymentMethod)
                && !"COD".equals(paymentMethod)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Choose Razorpay or Cash on Delivery."
            );
        }

        double subtotal =
                roundMoney(
                        cartItems.stream()
                                .mapToDouble(item ->
                                        item.getFoodItem().getPrice()
                                                * item.getQuantity())
                                .sum()
                );

        String couponCode = null;
        double discount = 0.0;
        double total = subtotal;

        if (request.couponCode() != null
                && !request.couponCode().isBlank()) {

            couponCode =
                    request.couponCode()
                            .trim()
                            .toUpperCase(Locale.ROOT);

            CouponResponse coupon =
                    cartService.applyCoupon(
                            customerId,
                            new CouponRequest(couponCode)
                    );

            discount =
                    roundMoney(coupon.discountAmount());

            total =
                    roundMoney(coupon.totalAmount());

            if (discount < 0
                    || total < 0
                    || total > subtotal) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Invalid coupon calculation."
                );
            }
        }

        CustomerOrder order =
                new CustomerOrder(
                        customer,
                        couponCode,
                        subtotal,
                        discount,
                        total,
                        paymentMethod
                );

        // --------------------------------------------------------
        // SAVE DELIVERY ADDRESS SNAPSHOT
        // --------------------------------------------------------

        order.setAddressLabel(address.getLabel());
        order.setRecipientName(address.getRecipientName());
        order.setDeliveryPhone(address.getPhone());
        order.setAddressLine(address.getAddressLine());
        order.setCity(address.getCity());
        order.setState(address.getState());
        order.setPincode(address.getPincode());

        // Save the customer's original GPS destination.
        // Later address edits will not change this order.

        order.setDeliveryLatitude(address.getLatitude());
        order.setDeliveryLongitude(address.getLongitude());

        order.setDeliveryFormattedAddress(
                address.getFormattedAddress()
        );

        // --------------------------------------------------------
        // ADD ORDER ITEMS
        // --------------------------------------------------------

        for (CartItem cartItem : cartItems) {

            OrderItem orderItem =
                    new OrderItem(
                            cartItem.getFoodItem(),
                            cartItem.getFoodItem().getPrice(),
                            cartItem.getQuantity()
                    );

            order.addItem(orderItem);
        }

        CustomerOrder savedOrder =
                orderRepository.save(order);

        // COD coupon usage is recorded after successful placement.
        // Razorpay coupon usage is recorded after payment verification.

        if ("COD".equals(paymentMethod)
                && couponCode != null) {

            cartService.recordCouponUsage(couponCode);
        }

        // Remove ordered items from cart.
        cartItemRepository.deleteByCustomer_Id(customerId);

        return toResponse(savedOrder);
    }

    // ============================================================
    // CREATE RAZORPAY CHECKOUT ORDER
    // ============================================================

    @Transactional
    public RazorpayOrderResponse createRazorpayOrder(
            Long customerId,
            Long orderId) {

        CustomerOrder order =
                findCustomerOrder(customerId, orderId);

        if (!"RAZORPAY".equalsIgnoreCase(
                order.getPaymentMethod())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This order uses Cash on Delivery, not Razorpay."
            );
        }

        if ("CANCELLED".equalsIgnoreCase(
                order.getStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A cancelled order cannot be paid."
            );
        }

        if ("PAID".equalsIgnoreCase(order.getStatus())
                || "PAID".equalsIgnoreCase(
                        order.getPaymentStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This order has already been paid."
            );
        }

        if (!isPendingPayment(order)) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This order is not awaiting online payment."
            );
        }

        RazorpayOrderResponse response =
                razorpayPaymentService
                        .createCheckoutOrder(order);

        orderRepository.save(order);

        return response;
    }

    // ============================================================
    // VERIFY RAZORPAY PAYMENT
    // ============================================================

    @Transactional
    public CustomerOrderResponse verifyRazorpayPayment(
            Long customerId,
            Long orderId,
            VerifyRazorpayPaymentRequest request) {

        CustomerOrder order =
                findCustomerOrder(customerId, orderId);

        if (!"RAZORPAY".equalsIgnoreCase(
                order.getPaymentMethod())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This order is not an online Razorpay order."
            );
        }

        if (request == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Payment verification details are required."
            );
        }

        if ("PAID".equalsIgnoreCase(order.getStatus())
                || "PAID".equalsIgnoreCase(
                        order.getPaymentStatus())) {

            if (request.razorpayPaymentId() != null
                    && request.razorpayPaymentId().equals(
                            order.getRazorpayPaymentId())) {

                return toResponse(order);
            }

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This order has already been paid."
            );
        }

        if ("CANCELLED".equalsIgnoreCase(
                order.getStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A cancelled order cannot be paid."
            );
        }

        if (!isPendingPayment(order)) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This order is not awaiting payment."
            );
        }

        razorpayPaymentService.verifyPayment(
                order,
                request
        );

        order.setRazorpayPaymentId(
                request.razorpayPaymentId()
        );

        order.setRazorpayPaymentSignature(
                request.razorpaySignature()
        );

        order.setPaymentStatus("PAID");
        order.setStatus("PAID");

        CustomerOrder savedOrder =
                orderRepository.save(order);

        if (savedOrder.getCouponCode() != null
                && !savedOrder.getCouponCode().isBlank()) {

            cartService.recordCouponUsage(
                    savedOrder.getCouponCode()
            );
        }

        return toResponse(savedOrder);
    }

    // ============================================================
    // CANCEL ORDER
    // ============================================================

    @Transactional
    public CustomerOrderResponse cancelOrder(
            Long customerId,
            Long orderId,
            String reason) {

        CustomerOrder order =
                findCustomerOrder(customerId, orderId);

        if ("CANCELLED".equalsIgnoreCase(
                order.getStatus())
                && order.getRefundId() != null
                && !order.getRefundId().isBlank()) {

            synchronizeRefundStatus(order);

            return toResponse(order);
        }

        if ("PREPARING".equalsIgnoreCase(
                order.getStatus())
                || "OUT_FOR_DELIVERY".equalsIgnoreCase(
                        order.getStatus())
                || "ON_THE_WAY".equalsIgnoreCase(
                        order.getStatus())
                || "DELIVERED".equalsIgnoreCase(
                        order.getStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This order can no longer be cancelled."
            );
        }

        // COD CANCELLATION

        if ("COD".equalsIgnoreCase(
                order.getPaymentMethod())) {

            order.setStatus("CANCELLED");

            order.setPaymentStatus(
                    "NOT_APPLICABLE"
            );

            order.setCancellationReason(
                    normalizeReason(reason)
            );

            return toResponse(
                    orderRepository.save(order)
            );
        }

        // PAYMENT METHOD CHECK

        if (!"RAZORPAY".equalsIgnoreCase(
                order.getPaymentMethod())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Unsupported payment method."
            );
        }

        boolean paid =
                "PAID".equalsIgnoreCase(
                        order.getPaymentStatus())
                        || order.getRazorpayPaymentId() != null;

        // UNPAID RAZORPAY ORDER

        if (!paid) {

            order.setStatus("CANCELLED");

            order.setPaymentStatus(
                    "CANCELLED"
            );

            order.setCancellationReason(
                    normalizeReason(reason)
            );

            return toResponse(
                    orderRepository.save(order)
            );
        }

        // PAYMENT ID REQUIRED

        if (order.getRazorpayPaymentId() == null
                || order.getRazorpayPaymentId().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "The Razorpay payment ID is missing. Refund cannot be verified."
            );
        }

        // REFUND PROCESS

        try {

            List<Refund> existingRefunds =
                    razorpayPaymentService
                            .fetchExistingRefunds(order);

            if (existingRefunds != null
                    && !existingRefunds.isEmpty()) {

                Refund existingRefund =
                        razorpayPaymentService
                                .fetchLatestRefund(order);

                if (existingRefund == null) {

                    throw new ResponseStatusException(
                            HttpStatus.BAD_GATEWAY,
                            "Razorpay returned refund details that could not be read."
                    );
                }

                String refundId =
                        getRefundValue(
                                existingRefund,
                                "id"
                        );

                String refundStatus =
                        getRefundValue(
                                existingRefund,
                                "status"
                        );

                if (refundId == null
                        || refundId.isBlank()
                        || refundStatus == null
                        || refundStatus.isBlank()) {

                    throw new ResponseStatusException(
                            HttpStatus.BAD_GATEWAY,
                            "Razorpay returned incomplete refund details."
                    );
                }

                saveRefundDetails(
                        order,
                        refundId,
                        refundStatus,
                        reason
                );

                return toResponse(
                        orderRepository.save(order)
                );
            }

            Refund refund =
                    razorpayPaymentService
                            .refundPayment(order);

            String refundId =
                    getRefundValue(
                            refund,
                            "id"
                    );

            String refundStatus =
                    getRefundValue(
                            refund,
                            "status"
                    );

            if (refundId == null
                    || refundId.isBlank()
                    || refundStatus == null
                    || refundStatus.isBlank()) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "Razorpay returned incomplete refund details."
                );
            }

            saveRefundDetails(
                    order,
                    refundId,
                    refundStatus,
                    reason
            );

            return toResponse(
                    orderRepository.save(order)
            );

        } catch (RazorpayException exception) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Unable to confirm the refund with Razorpay. "
                            + "Please check the Razorpay dashboard before retrying."
            );
        }
    }

    // ============================================================
    // SYNCHRONIZE REFUND STATUS WITH RAZORPAY
    // ============================================================

    private CustomerOrder synchronizeRefundStatus(
            CustomerOrder order) {

        if (order == null) {
            return null;
        }

        if (!"RAZORPAY".equalsIgnoreCase(
                order.getPaymentMethod())) {

            return order;
        }

        if (!"CANCELLED".equalsIgnoreCase(
                order.getStatus())) {

            return order;
        }

        if (order.getRazorpayPaymentId() == null
                || order.getRazorpayPaymentId().isBlank()) {

            return order;
        }

        if (order.getRefundId() == null
                || order.getRefundId().isBlank()) {

            return order;
        }

        try {

            Refund latestRefund =
                    razorpayPaymentService
                            .fetchLatestRefund(order);

            if (latestRefund == null) {
                return order;
            }

            String refundId =
                    getRefundValue(
                            latestRefund,
                            "id"
                    );

            String refundStatus =
                    getRefundValue(
                            latestRefund,
                            "status"
                    );

            if (refundId == null
                    || refundId.isBlank()
                    || refundStatus == null
                    || refundStatus.isBlank()) {

                return order;
            }

            saveRefundDetails(
                    order,
                    refundId,
                    refundStatus,
                    order.getCancellationReason()
            );

            orderRepository.save(order);

            return order;

        } catch (RazorpayException exception) {

            return order;
        }
    }

    // ============================================================
    // GET REFUND VALUE
    // ============================================================

    private String getRefundValue(
            Refund refund,
            String key) {

        if (refund == null) {
            return null;
        }

        Object value =
                refund.get(key);

        if (value == null) {
            return null;
        }

        String result =
                value.toString().trim();

        return result.isBlank()
                ? null
                : result;
    }

    // ============================================================
    // SAVE REFUND DETAILS
    // ============================================================

    private void saveRefundDetails(
            CustomerOrder order,
            String refundId,
            String refundStatus,
            String reason) {

        String normalizedStatus =
                refundStatus.toUpperCase(Locale.ROOT);

        order.setRefundId(refundId);

        order.setRefundStatus(
                normalizedStatus
        );

        order.setRefundDate(
                LocalDateTime.now()
        );

        order.setCancellationReason(
                normalizeReason(reason)
        );

        order.setStatus("CANCELLED");

        if ("PROCESSED".equals(normalizedStatus)) {

            order.setPaymentStatus(
                    "REFUNDED"
            );

        } else if ("FAILED".equals(normalizedStatus)) {

            order.setPaymentStatus(
                    "REFUND_FAILED"
            );

        } else {

            order.setPaymentStatus(
                    "REFUND_PENDING"
            );
        }
    }

    // ============================================================
    // CONVERT ORDER ENTITY TO RESPONSE DTO
    // ============================================================

    private CustomerOrderResponse toResponse(
            CustomerOrder order) {

        List<OrderItemResponse> items =
                order.getItems()
                        .stream()
                        .map(item ->
                                new OrderItemResponse(
                                        item.getId(),
                                        item.getFoodName(),
                                        item.getRestaurantName(),
                                        item.getUnitPrice(),
                                        item.getQuantity(),
                                        item.getSubtotal(),
                                        item.getImageUrl(),
                                        item.getRestaurant() != null
                                                ? item.getRestaurant().getId()
                                                : null
                                )
                        )
                        .toList();

        return new CustomerOrderResponse(
                order.getId(),
                order.getOrderDate(),
                order.getStatus(),
                order.getCouponCode(),
                order.getSubtotal(),
                order.getDiscountAmount(),
                order.getTotalAmount(),
                items,
                "Order details retrieved successfully.",
                order.getPaymentMethod(),
                order.getPaymentStatus(),
                order.getRefundId(),
                order.getRefundStatus(),
                order.getRefundDate(),
                order.getCancellationReason(),
                order.getDeliveryLatitude(),
                order.getDeliveryLongitude(),
                order.getDeliveryFormattedAddress()
        );
    }

    // ============================================================
    // FIND CUSTOMER ORDER
    // ============================================================

    private CustomerOrder findCustomerOrder(
            Long customerId,
            Long orderId) {

        CustomerOrder order =
                orderRepository.findById(orderId)
                        .orElseThrow(() ->
                                new ResponseStatusException(
                                        HttpStatus.NOT_FOUND,
                                        "Order not found."
                                )
                        );

        if (order.getCustomer() == null
                || !customerId.equals(
                        order.getCustomer().getId())) {

            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Order not found."
            );
        }

        return order;
    }

    // ============================================================
    // CHECK PENDING PAYMENT
    // ============================================================

    private boolean isPendingPayment(
            CustomerOrder order) {

        return "PENDING_PAYMENT".equalsIgnoreCase(
                order.getStatus())

                || "PENDING".equalsIgnoreCase(
                        order.getStatus())

                || "PENDING".equalsIgnoreCase(
                        order.getPaymentStatus())

                || "CREATED".equalsIgnoreCase(
                        order.getPaymentStatus());
    }

    // ============================================================
    // NORMALIZE CANCELLATION REASON
    // ============================================================

    private String normalizeReason(
            String reason) {

        if (reason == null
                || reason.isBlank()) {

            return "Cancelled by customer.";
        }

        String normalized =
                reason.trim();

        if (normalized.length() > 500) {

            normalized =
                    normalized.substring(0, 500);
        }

        return normalized;
    }

    // ============================================================
    // ROUND MONEY
    // ============================================================

    private double roundMoney(
            double amount) {

        return Math.round(
                amount * 100.0
        ) / 100.0;
    }
}
