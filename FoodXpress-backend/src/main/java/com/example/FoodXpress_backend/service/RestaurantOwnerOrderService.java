
package com.example.FoodXpress_backend.service;

import com.example.FoodXpress_backend.dto.CustomerOrderResponse;
import com.example.FoodXpress_backend.dto.OrderItemResponse;
import com.example.FoodXpress_backend.dto.RestaurantOwnerOrderDetailsResponse;
import com.example.FoodXpress_backend.entity.CustomerOrder;
import com.example.FoodXpress_backend.entity.DeliveryPartner;
import com.example.FoodXpress_backend.entity.OrderItem;
import com.example.FoodXpress_backend.repository.CustomerOrderRepository;
import com.example.FoodXpress_backend.repository.DeliveryPartnerRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class RestaurantOwnerOrderService {

    private final CustomerOrderRepository orderRepository;
    private final DeliveryPartnerRepository deliveryPartnerRepository;
    private final DeliveryPartnerNotificationService notificationService;

    private static final Set<String> ALLOWED_STATUSES = Set.of(
            "PREPARING",
            "OUT_FOR_DELIVERY",
            "CANCELLED"
    );

    public RestaurantOwnerOrderService(
            CustomerOrderRepository orderRepository,
            DeliveryPartnerRepository deliveryPartnerRepository,
            DeliveryPartnerNotificationService notificationService) {

        this.orderRepository = orderRepository;
        this.deliveryPartnerRepository = deliveryPartnerRepository;
        this.notificationService = notificationService;
    }

    // ============================================================
    // GET RESTAURANT ORDERS
    // ============================================================

    @Transactional(readOnly = true)
    public List<CustomerOrderResponse> getRestaurantOrders(Long ownerId) {

        validateOwner(ownerId);

        return orderRepository
                .findOrdersForRestaurantOwner(ownerId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // ============================================================
    // GET COMPLETE ORDER DETAILS
    // ============================================================

    @Transactional(readOnly = true)
    public RestaurantOwnerOrderDetailsResponse getRestaurantOrderDetails(
            Long ownerId,
            Long orderId) {

        validateOwner(ownerId);

        if (orderId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Order ID is required."
            );
        }

        CustomerOrder order = orderRepository
                .findOrderForRestaurantOwner(orderId, ownerId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Order not found for your restaurant."
                ));

        Long customerId = null;
        String customerName = null;
        String customerEmail = null;
        String customerPhone = null;

        if (order.getCustomer() != null) {
            customerId = order.getCustomer().getId();
            customerName = order.getCustomer().getName();
            customerEmail = order.getCustomer().getEmail();
            customerPhone = order.getCustomer().getPhone();
        }

        List<OrderItemResponse> items = order.getItems()
                .stream()
                .filter(item ->
                        item.getRestaurant() != null
                                && item.getRestaurant().getRestaurantOwner() != null
                                && ownerId.equals(
                                        item.getRestaurant()
                                                .getRestaurantOwner()
                                                .getId()
                                )
                )
                .map(this::toItemResponse)
                .toList();

        Long deliveryPartnerId = null;
        String deliveryPartnerName = null;
        String deliveryPartnerEmail = null;
        String deliveryPartnerPhone = null;
        String deliveryPartnerVehicleType = null;
        String deliveryPartnerVehicleNumber = null;

        if (order.getDeliveryPartner() != null) {

            deliveryPartnerId = order.getDeliveryPartner().getId();
            deliveryPartnerName = order.getDeliveryPartner().getFullName();
            deliveryPartnerEmail = order.getDeliveryPartner().getEmail();
            deliveryPartnerPhone = order.getDeliveryPartner().getPhone();

            deliveryPartnerVehicleType =
                    order.getDeliveryPartner().getVehicleType();

            deliveryPartnerVehicleNumber =
                    order.getDeliveryPartner().getVehicleNumber();
        }

        return new RestaurantOwnerOrderDetailsResponse(
                order.getId(),
                order.getOrderDate(),
                order.getStatus(),

                customerId,
                customerName,
                customerEmail,
                customerPhone,

                order.getAddressLabel(),
                order.getRecipientName(),
                order.getDeliveryPhone(),
                order.getAddressLine(),
                order.getCity(),
                order.getState(),
                order.getPincode(),

                order.getCouponCode(),
                order.getSubtotal(),
                order.getDiscountAmount(),
                order.getTotalAmount(),
                order.getPaymentMethod(),
                order.getPaymentStatus(),

                deliveryPartnerId,
                deliveryPartnerName,
                deliveryPartnerEmail,
                deliveryPartnerPhone,
                deliveryPartnerVehicleType,
                deliveryPartnerVehicleNumber,

                items
        );
    }

    // ============================================================
    // UPDATE ORDER STATUS
    // ============================================================

    @Transactional
    public CustomerOrderResponse updateOrderStatus(
            Long ownerId,
            Long orderId,
            String requestedStatus) {

        validateOwner(ownerId);

        if (orderId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Order ID is required."
            );
        }

        if (requestedStatus == null || requestedStatus.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Order status is required."
            );
        }

        String newStatus = requestedStatus
                .trim()
                .toUpperCase(Locale.ROOT);

        if (!ALLOWED_STATUSES.contains(newStatus)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid restaurant order status. Choose "
                            + "PREPARING, OUT_FOR_DELIVERY or CANCELLED."
            );
        }

        CustomerOrder order = orderRepository
                .findOrderForRestaurantOwner(orderId, ownerId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Order not found for your restaurant."
                ));

        String currentStatus = order.getStatus();
        String paymentMethod = order.getPaymentMethod();

        boolean isCod =
                "COD".equalsIgnoreCase(paymentMethod)
                        || "CASH_ON_DELIVERY".equalsIgnoreCase(paymentMethod);

        if (!isCod
                && ("PENDING_PAYMENT".equalsIgnoreCase(currentStatus)
                || "PENDING".equalsIgnoreCase(currentStatus))) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "The customer must complete online payment "
                            + "before the restaurant processes this order."
            );
        }

        if ("DELIVERED".equalsIgnoreCase(currentStatus)
                || "CANCELLED".equalsIgnoreCase(currentStatus)) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This order is already in a final status."
            );
        }

        if ("OUT_FOR_DELIVERY".equalsIgnoreCase(currentStatus)) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This order has already been sent to delivery. "
                            + "The delivery partner controls its remaining status."
            );
        }

        if ("OUT_FOR_DELIVERY".equals(newStatus)
                && !"PREPARING".equalsIgnoreCase(currentStatus)) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "The restaurant must start preparing the order "
                            + "before sending it out for delivery."
            );
        }

        order.setStatus(newStatus);

        CustomerOrder savedOrder = orderRepository.save(order);

        // Notify available delivery partners.
        if ("OUT_FOR_DELIVERY".equals(newStatus)
                && !"OUT_FOR_DELIVERY".equalsIgnoreCase(currentStatus)) {

            List<DeliveryPartner> availablePartners =
                    deliveryPartnerRepository
                            .findByApprovalStatusIgnoreCaseAndActiveTrueAndAvailableTrue(
                                    "APPROVED"
                            );

            String message =
                    "A restaurant has prepared a new order. "
                            + "Open Available Orders to accept this delivery. "
                            + "Order ID: " + savedOrder.getId();

            for (DeliveryPartner partner : availablePartners) {

                notificationService.createNotification(
                        partner.getId(),
                        "New Delivery Available!",
                        message,
                        "ORDER",
                        savedOrder.getId()
                );
            }
        }

        return toResponse(savedOrder);
    }

    // ============================================================
    // MAP ORDER ITEM
    // ============================================================

    private OrderItemResponse toItemResponse(OrderItem item) {

        return new OrderItemResponse(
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
        );
    }

    // ============================================================
    // MAP ORDER RESPONSE
    // ============================================================

    private CustomerOrderResponse toResponse(CustomerOrder order) {

        List<OrderItemResponse> items = order.getItems()
                .stream()
                .map(this::toItemResponse)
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
    // VALIDATE OWNER
    // ============================================================

    private void validateOwner(Long ownerId) {

        if (ownerId == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Please log in again."
            );
        }
    }
}
