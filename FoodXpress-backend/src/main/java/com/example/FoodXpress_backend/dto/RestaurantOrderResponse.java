
package com.example.FoodXpress_backend.dto;

import com.example.FoodXpress_backend.entity.CustomerOrder;
import com.example.FoodXpress_backend.entity.OrderItem;
import com.example.FoodXpress_backend.entity.Customer;
import com.example.FoodXpress_backend.entity.DeliveryPartner;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

public class RestaurantOrderResponse {

    private Long orderId;
    private String status;
    private LocalDateTime orderDate;

    private CustomerDetails customer;
    private DeliveryAddress deliveryAddress;
    private PaymentDetails payment;

    private List<OrderItemDetails> items;

    private double subtotal;
    private double discountAmount;
    private double totalAmount;
    private String couponCode;

    private DeliveryPartnerDetails deliveryPartner;

    public RestaurantOrderResponse() {
    }

    public static RestaurantOrderResponse fromEntity(
            CustomerOrder order,
            List<OrderItem> restaurantItems) {

        RestaurantOrderResponse response =
                new RestaurantOrderResponse();

        response.orderId = order.getId();
        response.status = order.getStatus() != null
                ? order.getStatus().toString()
                : null;

        response.orderDate = order.getOrderDate();

        response.subtotal = order.getSubtotal();
        response.discountAmount = order.getDiscountAmount();
        response.totalAmount = order.getTotalAmount();
        response.couponCode = order.getCouponCode();

        Customer customerEntity = order.getCustomer();

        if (customerEntity != null) {
            response.customer = new CustomerDetails(
                    customerEntity.getId(),
                    customerEntity.getName(),
                    customerEntity.getEmail(),
                    customerEntity.getPhone()
            );
        }

        response.deliveryAddress = new DeliveryAddress(
                order.getAddressLabel(),
                order.getRecipientName(),
                order.getDeliveryPhone(),
                order.getAddressLine(),
                order.getCity(),
                order.getState(),
                order.getPincode()
        );

        response.payment = new PaymentDetails(
                order.getPaymentMethod(),
                order.getPaymentStatus(),
                order.getRazorpayOrderId(),
                order.getRazorpayPaymentId()
        );

        response.items = restaurantItems.stream()
                .map(OrderItemDetails::fromEntity)
                .collect(Collectors.toList());

        DeliveryPartner partner = order.getDeliveryPartner();

        if (partner != null) {
            response.deliveryPartner =
                    new DeliveryPartnerDetails(
                            partner.getId(),
                            partner.getFullName(),
                            partner.getEmail(),
                            partner.getPhone(),
                            partner.getVehicleType(),
                            partner.getVehicleNumber()
                    );
        }

        return response;
    }

    public Long getOrderId() {
        return orderId;
    }

    public String getStatus() {
        return status;
    }

    public LocalDateTime getOrderDate() {
        return orderDate;
    }

    public CustomerDetails getCustomer() {
        return customer;
    }

    public DeliveryAddress getDeliveryAddress() {
        return deliveryAddress;
    }

    public PaymentDetails getPayment() {
        return payment;
    }

    public List<OrderItemDetails> getItems() {
        return items;
    }

    public double getSubtotal() {
        return subtotal;
    }

    public double getDiscountAmount() {
        return discountAmount;
    }

    public double getTotalAmount() {
        return totalAmount;
    }

    public String getCouponCode() {
        return couponCode;
    }

    public DeliveryPartnerDetails getDeliveryPartner() {
        return deliveryPartner;
    }

    public static class CustomerDetails {
        private Long id;
        private String name;
        private String email;
        private String phone;

        public CustomerDetails(
                Long id,
                String name,
                String email,
                String phone) {
            this.id = id;
            this.name = name;
            this.email = email;
            this.phone = phone;
        }

        public Long getId() { return id; }
        public String getName() { return name; }
        public String getEmail() { return email; }
        public String getPhone() { return phone; }
    }

    public static class DeliveryAddress {
        private String label;
        private String recipientName;
        private String phone;
        private String addressLine;
        private String city;
        private String state;
        private String pincode;

        public DeliveryAddress(
                String label,
                String recipientName,
                String phone,
                String addressLine,
                String city,
                String state,
                String pincode) {
            this.label = label;
            this.recipientName = recipientName;
            this.phone = phone;
            this.addressLine = addressLine;
            this.city = city;
            this.state = state;
            this.pincode = pincode;
        }

        public String getLabel() { return label; }
        public String getRecipientName() { return recipientName; }
        public String getPhone() { return phone; }
        public String getAddressLine() { return addressLine; }
        public String getCity() { return city; }
        public String getState() { return state; }
        public String getPincode() { return pincode; }
    }

    public static class PaymentDetails {
        private Object method;
        private Object status;
        private String razorpayOrderId;
        private String razorpayPaymentId;

        public PaymentDetails(
                Object method,
                Object status,
                String razorpayOrderId,
                String razorpayPaymentId) {
            this.method = method;
            this.status = status;
            this.razorpayOrderId = razorpayOrderId;
            this.razorpayPaymentId = razorpayPaymentId;
        }

        public Object getMethod() { return method; }
        public Object getStatus() { return status; }
        public String getRazorpayOrderId() { return razorpayOrderId; }
        public String getRazorpayPaymentId() { return razorpayPaymentId; }
    }

    public static class OrderItemDetails {
        private Long id;
        private String foodName;
        private String restaurantName;
        private double unitPrice;
        private int quantity;
        private double subtotal;
        private String imageUrl;

        public static OrderItemDetails fromEntity(OrderItem item) {
            OrderItemDetails details = new OrderItemDetails();

            details.id = item.getId();
            details.foodName = item.getFoodName();
            details.restaurantName = item.getRestaurantName();
            details.unitPrice = item.getUnitPrice();
            details.quantity = item.getQuantity();
            details.subtotal = item.getSubtotal();
            details.imageUrl = item.getImageUrl();

            return details;
        }

        public Long getId() { return id; }
        public String getFoodName() { return foodName; }
        public String getRestaurantName() { return restaurantName; }
        public double getUnitPrice() { return unitPrice; }
        public int getQuantity() { return quantity; }
        public double getSubtotal() { return subtotal; }
        public String getImageUrl() { return imageUrl; }
    }

    public static class DeliveryPartnerDetails {
        private Long id;
        private String name;
        private String email;
        private String phone;
        private Object vehicleType;
        private String vehicleNumber;

        public DeliveryPartnerDetails(
                Long id,
                String name,
                String email,
                String phone,
                Object vehicleType,
                String vehicleNumber) {
            this.id = id;
            this.name = name;
            this.email = email;
            this.phone = phone;
            this.vehicleType = vehicleType;
            this.vehicleNumber = vehicleNumber;
        }

        public Long getId() { return id; }
        public String getName() { return name; }
        public String getEmail() { return email; }
        public String getPhone() { return phone; }
        public Object getVehicleType() { return vehicleType; }
        public String getVehicleNumber() { return vehicleNumber; }
    }
}
