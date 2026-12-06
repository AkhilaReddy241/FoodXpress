
package com.example.FoodXpress_backend.service;

import com.example.FoodXpress_backend.dto.RestaurantPayoutPaymentRequest;
import com.example.FoodXpress_backend.dto.RestaurantPayoutResponse;
import com.example.FoodXpress_backend.dto.RestaurantPayoutReviewRequest;

import com.example.FoodXpress_backend.entity.CustomerOrder;
import com.example.FoodXpress_backend.entity.DeliveryPartnerEarning;
import com.example.FoodXpress_backend.entity.OrderItem;
import com.example.FoodXpress_backend.entity.Restaurant;
import com.example.FoodXpress_backend.entity.RestaurantPayout;

import com.example.FoodXpress_backend.repository.CodDepositRepository;
import com.example.FoodXpress_backend.repository.CustomerOrderRepository;
import com.example.FoodXpress_backend.repository.DeliveryPartnerEarningRepository;
import com.example.FoodXpress_backend.repository.RestaurantPayoutRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
public class RestaurantPayoutService {

    private static final BigDecimal NEW_COMMISSION =
            new BigDecimal("12.00");

    private static final BigDecimal STANDARD_COMMISSION =
            new BigDecimal("18.00");

    private static final BigDecimal PREMIUM_COMMISSION =
            new BigDecimal("20.00");

    private static final BigDecimal ZERO =
            new BigDecimal("0.00");

    private static final BigDecimal HUNDRED =
            new BigDecimal("100.00");

    private static final long STANDARD_DAYS = 90;
    private static final long PREMIUM_ORDERS = 200;

    private final RestaurantPayoutRepository payoutRepository;
    private final CustomerOrderRepository orderRepository;
    private final DeliveryPartnerEarningRepository earningRepository;
    private final CodDepositRepository codDepositRepository;

    public RestaurantPayoutService(
            RestaurantPayoutRepository payoutRepository,
            CustomerOrderRepository orderRepository,
            DeliveryPartnerEarningRepository earningRepository,
            CodDepositRepository codDepositRepository) {

        this.payoutRepository = payoutRepository;
        this.orderRepository = orderRepository;
        this.earningRepository = earningRepository;
        this.codDepositRepository = codDepositRepository;
    }

    // =========================================================
    // GENERATE ELIGIBLE RESTAURANT PAYOUTS
    // =========================================================

    @Transactional
    public List<RestaurantPayoutResponse> generateEligiblePayouts() {

        List<CustomerOrder> orders =
                orderRepository.findAllOrdersWithDetails();

        List<RestaurantPayoutResponse> generated =
                new ArrayList<>();

        for (CustomerOrder order : orders) {

            if (!isEligibleOrder(order)) {
                continue;
            }

            if (!isPaymentSettled(order)) {
                continue;
            }

            Map<Long, RestaurantBucket> restaurantItems =
                    groupItemsByRestaurant(order);

            if (restaurantItems.isEmpty()) {
                continue;
            }

            BigDecimal orderSubtotal = money(order.getSubtotal());
            BigDecimal orderDiscount = money(order.getDiscountAmount());

            if (orderSubtotal.compareTo(ZERO) <= 0
                    || orderDiscount.compareTo(ZERO) < 0
                    || orderDiscount.compareTo(orderSubtotal) > 0) {
                continue;
            }

            BigDecimal allocatedDiscount = ZERO;

            int bucketIndex = 0;
            int bucketCount = restaurantItems.size();

            for (RestaurantBucket bucket : restaurantItems.values()) {

                bucketIndex++;

                Restaurant restaurant = bucket.restaurant;

                if (restaurant == null || restaurant.getId() == null) {
                    continue;
                }

                // Never create a second payout for the same
                // restaurant and customer order.
                if (payoutRepository
                        .existsByRestaurant_IdAndCustomerOrder_Id(
                                restaurant.getId(),
                                order.getId())) {
                    continue;
                }

                BigDecimal grossAmount =
                        money(bucket.grossAmount);

                if (grossAmount.compareTo(ZERO) <= 0) {
                    continue;
                }

                // Allocate the remaining discount to the last
                // restaurant to avoid rounding differences.
                BigDecimal discountAmount;

                if (bucketIndex == bucketCount) {
                    discountAmount =
                            orderDiscount.subtract(allocatedDiscount);
                } else {
                    discountAmount = orderDiscount
                            .multiply(grossAmount)
                            .divide(
                                    orderSubtotal,
                                    2,
                                    RoundingMode.HALF_UP
                            );

                    allocatedDiscount =
                            allocatedDiscount.add(discountAmount);
                }

                if (discountAmount.compareTo(ZERO) < 0) {
                    discountAmount = ZERO;
                }

                if (discountAmount.compareTo(grossAmount) > 0) {
                    discountAmount = grossAmount;
                }

                BigDecimal eligibleAmount =
                        grossAmount.subtract(discountAmount)
                                .setScale(2, RoundingMode.HALF_UP);

                if (eligibleAmount.compareTo(ZERO) <= 0) {
                    continue;
                }

                CommissionDetails commission =
                        calculateCommission(restaurant);

                BigDecimal commissionAmount =
                        eligibleAmount
                                .multiply(commission.rate)
                                .divide(
                                        HUNDRED,
                                        2,
                                        RoundingMode.HALF_UP
                                );

                BigDecimal payoutAmount =
                        eligibleAmount.subtract(commissionAmount)
                                .setScale(2, RoundingMode.HALF_UP);

                if (payoutAmount.compareTo(ZERO) < 0) {
                    continue;
                }

                RestaurantPayout payout = new RestaurantPayout();

                payout.setRestaurant(restaurant);
                payout.setCustomerOrder(order);

                payout.setGrossAmount(grossAmount);
                payout.setDiscountAmount(discountAmount);
                payout.setEligibleAmount(eligibleAmount);

                payout.setCommissionTier(commission.tier);
                payout.setCommissionRate(commission.rate);
                payout.setCommissionAmount(commissionAmount);

                payout.setPayoutAmount(payoutAmount);
                payout.setStatus("PENDING");

                RestaurantPayout saved =
                        payoutRepository.save(payout);

                generated.add(toResponse(saved));
            }
        }

        return generated;
    }

    // =========================================================
    // NORMALIZE PAYMENT METHOD
    // =========================================================

    private String normalizePaymentMethod(String paymentMethod) {

        if (paymentMethod == null || paymentMethod.isBlank()) {
            return "UNKNOWN";
        }

        String method = paymentMethod.trim()
                .toUpperCase(Locale.ROOT)
                .replace('-', '_')
                .replace(' ', '_');

        return switch (method) {
            case "ONLINE", "RAZORPAY" -> "ONLINE";
            case "COD", "CASH", "CASH_ON_DELIVERY" -> "COD";
            default -> "UNKNOWN";
        };
    }

    // =========================================================
    // CHECK ORDER ELIGIBILITY
    // =========================================================

    private boolean isEligibleOrder(CustomerOrder order) {

        if (order == null || order.getId() == null) {
            return false;
        }

        if (!"DELIVERED".equalsIgnoreCase(
                safeString(order.getStatus()))) {
            return false;
        }

        return "PAID".equalsIgnoreCase(
                safeString(order.getPaymentStatus()));
    }

    // =========================================================
    // CHECK PAYMENT SETTLEMENT
    // =========================================================

    private boolean isPaymentSettled(CustomerOrder order) {

        String method =
                normalizePaymentMethod(order.getPaymentMethod());

        // Online orders are eligible after successful payment
        // and delivery, checked by isEligibleOrder().
        if ("ONLINE".equals(method)) {
            return true;
        }

        // COD orders require verified cash deposits.
        if (!"COD".equals(method)) {
            return false;
        }

        DeliveryPartnerEarning earning =
                earningRepository
                        .findByCustomerOrder_Id(order.getId())
                        .orElse(null);

        if (earning == null || earning.getId() == null) {
            return false;
        }

        if (!"SETTLED".equalsIgnoreCase(
                safeString(earning.getCodSettlementStatus()))) {
            return false;
        }

        BigDecimal collectedAmount =
                money(earning.getCodCollectedAmount());

        if (collectedAmount.compareTo(ZERO) <= 0) {
            return false;
        }

        BigDecimal verifiedAmount =
                money(
                        codDepositRepository.getVerifiedAmountForEarning(
                                earning.getId()
                        )
                );

        // Partial or unverified COD deposits are not eligible.
        return verifiedAmount.compareTo(collectedAmount) >= 0;
    }

    // =========================================================
    // DISPLAY PAYMENT METHOD
    // =========================================================

    private String getDisplayPaymentMethod(CustomerOrder order) {

        if (order == null) {
            return "UNKNOWN";
        }

        return normalizePaymentMethod(order.getPaymentMethod());
    }

    // =========================================================
    // GROUP ORDER ITEMS BY RESTAURANT
    // =========================================================

    private Map<Long, RestaurantBucket> groupItemsByRestaurant(
            CustomerOrder order) {

        Map<Long, RestaurantBucket> grouped =
                new LinkedHashMap<>();

        if (order.getItems() == null) {
            return grouped;
        }

        for (OrderItem item : order.getItems()) {

            if (item == null
                    || item.getRestaurant() == null
                    || item.getRestaurant().getId() == null) {
                continue;
            }

            Restaurant restaurant = item.getRestaurant();

            BigDecimal itemSubtotal =
                    money(item.getSubtotal());

            if (itemSubtotal.compareTo(ZERO) <= 0) {
                continue;
            }

            RestaurantBucket bucket =
                    grouped.computeIfAbsent(
                            restaurant.getId(),
                            id -> new RestaurantBucket(restaurant)
                    );

            bucket.grossAmount =
                    bucket.grossAmount.add(itemSubtotal);
        }

        return grouped;
    }

    // =========================================================
    // COMMISSION CALCULATION
    // =========================================================

    private CommissionDetails calculateCommission(
            Restaurant restaurant) {

        LocalDateTime approvedAt = restaurant.getApprovedAt();

        if (approvedAt == null) {
            approvedAt = restaurant.getRegisteredAt();
        }

        long daysSinceApproval = 0;

        if (approvedAt != null) {
            daysSinceApproval = Math.max(
                    0,
                    ChronoUnit.DAYS.between(
                            approvedAt,
                            LocalDateTime.now()
                    )
            );
        }

        long completedOrders =
                orderRepository.countCompletedOrdersForRestaurant(
                        restaurant.getId()
                );

        if (completedOrders >= PREMIUM_ORDERS) {
            return new CommissionDetails(
                    "PREMIUM",
                    PREMIUM_COMMISSION
            );
        }

        if (daysSinceApproval >= STANDARD_DAYS) {
            return new CommissionDetails(
                    "STANDARD",
                    STANDARD_COMMISSION
            );
        }

        return new CommissionDetails(
                "NEW",
                NEW_COMMISSION
        );
    }

    // =========================================================
    // GET ALL PAYOUTS
    // =========================================================

    @Transactional(readOnly = true)
    public List<RestaurantPayoutResponse> getAllPayouts() {

        return payoutRepository
                .findAllByOrderByCreatedAtDesc()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // =========================================================
    // GET PAYOUTS BY STATUS
    // =========================================================

    @Transactional(readOnly = true)
    public List<RestaurantPayoutResponse> getPayoutsByStatus(
            String status) {

        if (status == null || status.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Payout status is required."
            );
        }

        String normalizedStatus =
                status.trim().toUpperCase(Locale.ROOT);

        List<String> allowedStatuses =
                List.of("PENDING", "APPROVED", "PAID", "REJECTED");

        if (!allowedStatuses.contains(normalizedStatus)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid payout status."
            );
        }

        return payoutRepository
                .findByStatusOrderByCreatedAtDesc(normalizedStatus)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // =========================================================
    // APPROVE PAYOUT
    // =========================================================

    @Transactional
    public RestaurantPayoutResponse approvePayout(
            Long payoutId,
            Long adminId,
            RestaurantPayoutReviewRequest request) {

        RestaurantPayout payout = findPayoutForUpdate(payoutId);

        if (!"PENDING".equalsIgnoreCase(payout.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Only pending payouts can be approved."
            );
        }

        payout.setStatus("APPROVED");
        payout.setApprovedByAdminId(adminId);
        payout.setApprovedAt(LocalDateTime.now());

        if (request != null) {
            payout.setAdminNote(cleanNote(request.adminNote()));
        }

        return toResponse(payoutRepository.saveAndFlush(payout));
    }

    // =========================================================
    // REJECT PAYOUT
    // =========================================================

    @Transactional
    public RestaurantPayoutResponse rejectPayout(
            Long payoutId,
            Long adminId,
            RestaurantPayoutReviewRequest request) {

        RestaurantPayout payout = findPayoutForUpdate(payoutId);

        if (!"PENDING".equalsIgnoreCase(payout.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Only pending payouts can be rejected."
            );
        }

        if (request == null
                || request.adminNote() == null
                || request.adminNote().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Please provide a reason for rejecting this payout."
            );
        }

        payout.setStatus("REJECTED");
        payout.setApprovedByAdminId(adminId);
        payout.setApprovedAt(LocalDateTime.now());
        payout.setAdminNote(cleanNote(request.adminNote()));

        return toResponse(payoutRepository.saveAndFlush(payout));
    }

    // =========================================================
    // MARK PAYOUT AS PAID
    // =========================================================

    @Transactional
    public RestaurantPayoutResponse markPayoutAsPaid(
            Long payoutId,
            Long adminId,
            RestaurantPayoutPaymentRequest request) {

        RestaurantPayout payout = findPayoutForUpdate(payoutId);

        if (!"APPROVED".equalsIgnoreCase(payout.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Only approved payouts can be marked as paid."
            );
        }

        if (request == null
                || request.transactionReference() == null
                || request.transactionReference().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Bank transaction reference is required."
            );
        }

        String reference = request.transactionReference().trim();

        if (reference.length() > 150) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Transaction reference cannot exceed 150 characters."
            );
        }

        payout.setTransactionReference(reference);
        payout.setPaymentNote(cleanNote(request.paymentNote()));
        payout.setPaidByAdminId(adminId);
        payout.setPaidAt(LocalDateTime.now());
        payout.setStatus("PAID");

        return toResponse(payoutRepository.saveAndFlush(payout));
    }

    // =========================================================
    // FIND PAYOUT WITH DATABASE LOCK
    // =========================================================

    private RestaurantPayout findPayoutForUpdate(Long payoutId) {

        if (payoutId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Payout ID is required."
            );
        }

        return payoutRepository
                .findByIdForUpdate(payoutId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Restaurant payout not found."
                        )
                );
    }

    // =========================================================
    // CONVERT ENTITY TO RESPONSE
    // =========================================================

    private RestaurantPayoutResponse toResponse(
            RestaurantPayout payout) {

        Restaurant restaurant = payout.getRestaurant();
        CustomerOrder order = payout.getCustomerOrder();

        return new RestaurantPayoutResponse(
                payout.getId(),
                restaurant != null ? restaurant.getId() : null,
                restaurant != null ? restaurant.getName() : null,
                order != null ? order.getId() : null,
                getDisplayPaymentMethod(order),
                payout.getGrossAmount(),
                payout.getDiscountAmount(),
                payout.getEligibleAmount(),
                payout.getCommissionTier(),
                payout.getCommissionRate(),
                payout.getCommissionAmount(),
                payout.getPayoutAmount(),
                payout.getStatus(),
                payout.getTransactionReference(),
                payout.getPaymentNote(),
                payout.getAdminNote(),
                payout.getApprovedByAdminId(),
                payout.getPaidByAdminId(),
                payout.getApprovedAt(),
                payout.getPaidAt(),
                payout.getCreatedAt()
        );
    }

    // =========================================================
    // SAFE MONEY CONVERSION
    // =========================================================

    private BigDecimal money(Object value) {

        if (value == null) {
            return ZERO;
        }

        try {
            return new BigDecimal(value.toString())
                    .setScale(2, RoundingMode.HALF_UP);
        } catch (NumberFormatException exception) {
            return ZERO;
        }
    }

    // =========================================================
    // SAFE STRING
    // =========================================================

    private String safeString(String value) {
        return value == null ? "" : value.trim();
    }

    // =========================================================
    // CLEAN ADMIN NOTE
    // =========================================================

    private String cleanNote(String note) {

        if (note == null || note.isBlank()) {
            return null;
        }

        String cleaned = note.trim();

        return cleaned.length() > 500
                ? cleaned.substring(0, 500)
                : cleaned;
    }

    // =========================================================
    // HELPER CLASSES
    // =========================================================

    private static class RestaurantBucket {

        private final Restaurant restaurant;
        private BigDecimal grossAmount = BigDecimal.ZERO;

        private RestaurantBucket(Restaurant restaurant) {
            this.restaurant = restaurant;
        }
    }

    private static class CommissionDetails {

        private final String tier;
        private final BigDecimal rate;

        private CommissionDetails(String tier, BigDecimal rate) {
            this.tier = tier;
            this.rate = rate;
        }
    }
}
