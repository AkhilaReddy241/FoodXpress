
package com.example.FoodXpress_backend.service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;

import org.springframework.core.io.Resource;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.FoodXpress_backend.dto.AdminAuthResponse;
import com.example.FoodXpress_backend.dto.AdminLoginRequest;
import com.example.FoodXpress_backend.dto.AdminRestaurantResponse;
import com.example.FoodXpress_backend.dto.AdminCustomerResponse;
import com.example.FoodXpress_backend.dto.AdminCustomerAddressResponse;
import com.example.FoodXpress_backend.dto.AdminOrderResponse;
import com.example.FoodXpress_backend.dto.AdminOrderItemResponse;

import com.example.FoodXpress_backend.entity.Admin;
import com.example.FoodXpress_backend.entity.Customer;
import com.example.FoodXpress_backend.entity.CustomerAddress;
import com.example.FoodXpress_backend.entity.Restaurant;
import com.example.FoodXpress_backend.entity.RestaurantOwner;
import com.example.FoodXpress_backend.entity.CustomerOrder;
import com.example.FoodXpress_backend.entity.OrderItem;

import com.example.FoodXpress_backend.repository.AdminRepository;
import com.example.FoodXpress_backend.repository.CustomerRepository;
import com.example.FoodXpress_backend.repository.CustomerAddressRepository;
import com.example.FoodXpress_backend.repository.RestaurantRepository;
import com.example.FoodXpress_backend.repository.CustomerOrderRepository;

@Service
public class AdminService {

    private static final BigDecimal NEW_COMMISSION =
            new BigDecimal("12.00");

    private static final BigDecimal STANDARD_COMMISSION =
            new BigDecimal("18.00");

    private static final BigDecimal PREMIUM_COMMISSION =
            new BigDecimal("20.00");

    private static final long STANDARD_DAYS = 90;
    private static final long PREMIUM_ORDERS = 200;

    private final AdminRepository adminRepository;
    private final CustomerRepository customerRepository;
    private final CustomerAddressRepository customerAddressRepository;
    private final RestaurantRepository restaurantRepository;
    private final CustomerOrderRepository customerOrderRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final LocalFileStorageService localFileStorageService;
    private final EmailService emailService;
    private final AdminLoginOtpService adminLoginOtpService;

    public AdminService(
            AdminRepository adminRepository,
            CustomerRepository customerRepository,
            CustomerAddressRepository customerAddressRepository,
            RestaurantRepository restaurantRepository,
            CustomerOrderRepository customerOrderRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            LocalFileStorageService localFileStorageService,
            EmailService emailService,
            AdminLoginOtpService adminLoginOtpService) {

        this.adminRepository = adminRepository;
        this.customerRepository = customerRepository;
        this.customerAddressRepository = customerAddressRepository;
        this.restaurantRepository = restaurantRepository;
        this.customerOrderRepository = customerOrderRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.localFileStorageService = localFileStorageService;
        this.emailService = emailService;
        this.adminLoginOtpService = adminLoginOtpService;
    }

    // =========================
    // ADMIN LOGIN
    // =========================

    @Transactional(readOnly = true)
    public AdminAuthResponse login(AdminLoginRequest request) {

        if (request == null
                || request.getEmail() == null
                || request.getPassword() == null
                || request.getEmail().isBlank()
                || request.getPassword().isBlank()) {

            throw new IllegalArgumentException(
                    "Email and password are required.");
        }

        String email = request.getEmail()
                .trim()
                .toLowerCase(Locale.ROOT);

        Admin admin = adminRepository.findByEmail(email)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Invalid email or password."));

        if (!admin.isActive()) {
            throw new IllegalArgumentException(
                    "This admin account is inactive.");
        }

        if (!passwordEncoder.matches(
                request.getPassword(),
                admin.getPassword())) {

            throw new IllegalArgumentException(
                    "Invalid email or password.");
        }

        adminLoginOtpService.consumeVerifiedOtp(email);

        String token = jwtService.generateAdminToken(
                admin.getId(),
                admin.getEmail());

        return new AdminAuthResponse(
                admin.getId(),
                admin.getName(),
                admin.getEmail(),
                token,
                "Admin login successful.");
    }

    // =========================
    // GET ALL RESTAURANTS
    // =========================

    @Transactional(readOnly = true)
    public List<AdminRestaurantResponse> getAllRestaurants() {

        return restaurantRepository.findAllByOrderByIdDesc()
                .stream()
                .map(this::toRestaurantResponse)
                .toList();
    }

    // =========================
    // GET SINGLE RESTAURANT
    // =========================

    @Transactional(readOnly = true)
    public AdminRestaurantResponse getRestaurantDetails(
            Long restaurantId) {

        Restaurant restaurant = getRestaurant(restaurantId);

        return toRestaurantResponse(restaurant);
    }

    // =========================
    // GET RESTAURANT FSSAI DOCUMENT
    // =========================

    @Transactional(readOnly = true)
    public Resource getFssaiDocument(Long restaurantId) {

        Restaurant restaurant = getRestaurant(restaurantId);

        String filename = restaurant.getFssaiDocumentFilename();

        if (filename == null || filename.isBlank()) {
            throw new IllegalArgumentException(
                    "No FSSAI document has been uploaded for this restaurant.");
        }

        return localFileStorageService.loadFssaiDocument(filename);
    }

    // =========================
    // VERIFY FSSAI DOCUMENT
    // =========================

    @Transactional
    public AdminRestaurantResponse verifyFssai(Long restaurantId) {

        Restaurant restaurant = getRestaurant(restaurantId);

        String filename = restaurant.getFssaiDocumentFilename();

        if (filename == null || filename.isBlank()) {
            throw new IllegalArgumentException(
                    "The restaurant has not uploaded its FSSAI document.");
        }

        if (!"PENDING".equalsIgnoreCase(
                restaurant.getFssaiVerificationStatus())) {

            throw new IllegalArgumentException(
                    "Only pending FSSAI documents can be verified.");
        }

        restaurant.setFssaiVerificationStatus("VERIFIED");
        restaurant.setFssaiVerificationReason(null);

        Restaurant savedRestaurant =
                restaurantRepository.save(restaurant);

        return toRestaurantResponse(savedRestaurant);
    }

    // =========================
    // REJECT FSSAI DOCUMENT
    // =========================

    @Transactional
    public AdminRestaurantResponse rejectFssai(
            Long restaurantId,
            String reason) {

        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException(
                    "An FSSAI rejection reason is required.");
        }

        String rejectionReason = reason.trim();

        if (rejectionReason.length() < 5) {
            throw new IllegalArgumentException(
                    "FSSAI rejection reason must contain at least 5 characters.");
        }

        if (rejectionReason.length() > 1000) {
            throw new IllegalArgumentException(
                    "FSSAI rejection reason cannot exceed 1000 characters.");
        }

        Restaurant restaurant = getRestaurant(restaurantId);

        String filename = restaurant.getFssaiDocumentFilename();

        if (filename == null || filename.isBlank()) {
            throw new IllegalArgumentException(
                    "The restaurant has not uploaded its FSSAI document.");
        }

        if (!"PENDING".equalsIgnoreCase(
                restaurant.getFssaiVerificationStatus())) {

            throw new IllegalArgumentException(
                    "Only pending FSSAI documents can be rejected.");
        }

        restaurant.setFssaiVerificationStatus("REJECTED");
        restaurant.setFssaiVerificationReason(rejectionReason);

        Restaurant savedRestaurant =
                restaurantRepository.save(restaurant);

        return toRestaurantResponse(savedRestaurant);
    }

    // =========================
    // APPROVE RESTAURANT
    // =========================

    @Transactional
    public AdminRestaurantResponse approveRestaurant(Long restaurantId) {

        Restaurant restaurant = getRestaurant(restaurantId);

        if (!"PENDING".equalsIgnoreCase(
                restaurant.getApprovalStatus())) {

            throw new IllegalArgumentException(
                    "Only pending restaurants can be approved.");
        }

        LocalDateTime approvalDate = LocalDateTime.now();

        restaurant.setApprovalStatus("APPROVED");
        restaurant.setActive(true);
        restaurant.setRejectionReason(null);
        restaurant.setApprovedAt(approvalDate);
        restaurant.setRestaurantCategory("NEW");
        restaurant.setCommissionRate(NEW_COMMISSION);
        restaurant.setCategoryUpdatedAt(approvalDate);

        Restaurant savedRestaurant =
                restaurantRepository.save(restaurant);

        RestaurantOwner owner = savedRestaurant.getRestaurantOwner();

        if (owner != null
                && owner.getEmail() != null
                && !owner.getEmail().isBlank()) {

            try {
                emailService.sendRestaurantApprovalEmail(
                        savedRestaurant.getName(),
                        owner.getEmail());

            } catch (Exception exception) {
                System.err.println(
                        "Restaurant approval email could not be sent: "
                        + exception.getMessage());
            }
        }

        return toRestaurantResponse(savedRestaurant);
    }

    // =========================
    // REJECT RESTAURANT
    // =========================

    @Transactional
    public AdminRestaurantResponse rejectRestaurant(
            Long restaurantId,
            String reason) {

        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException(
                    "A rejection reason is required.");
        }

        String rejectionReason = reason.trim();

        if (rejectionReason.length() < 5) {
            throw new IllegalArgumentException(
                    "Rejection reason must contain at least 5 characters.");
        }

        if (rejectionReason.length() > 1000) {
            throw new IllegalArgumentException(
                    "Rejection reason cannot exceed 1000 characters.");
        }

        Restaurant restaurant = getRestaurant(restaurantId);

        if (!"PENDING".equalsIgnoreCase(
                restaurant.getApprovalStatus())) {

            throw new IllegalArgumentException(
                    "Only pending restaurants can be rejected.");
        }

        restaurant.setApprovalStatus("REJECTED");
        restaurant.setActive(false);
        restaurant.setRejectionReason(rejectionReason);

        Restaurant savedRestaurant =
                restaurantRepository.save(restaurant);

        RestaurantOwner owner = savedRestaurant.getRestaurantOwner();

        if (owner != null
                && owner.getEmail() != null
                && !owner.getEmail().isBlank()) {

            try {
                emailService.sendRestaurantRejectionEmail(
                        savedRestaurant.getName(),
                        owner.getEmail(),
                        rejectionReason);

            } catch (Exception exception) {
                System.err.println(
                        "Restaurant rejection email could not be sent: "
                        + exception.getMessage());
            }
        }

        return toRestaurantResponse(savedRestaurant);
    }

    // =========================
    // ACTIVATE RESTAURANT
    // =========================

    @Transactional
    public AdminRestaurantResponse activateRestaurant(Long restaurantId) {

        Restaurant restaurant = getRestaurant(restaurantId);

        if (!"APPROVED".equalsIgnoreCase(
                restaurant.getApprovalStatus())) {

            throw new IllegalArgumentException(
                    "Only approved restaurants can be activated.");
        }

        restaurant.setActive(true);

        return toRestaurantResponse(
                restaurantRepository.save(restaurant));
    }

    // =========================
    // DEACTIVATE RESTAURANT
    // =========================

    @Transactional
    public AdminRestaurantResponse deactivateRestaurant(Long restaurantId) {

        Restaurant restaurant = getRestaurant(restaurantId);

        if (!"APPROVED".equalsIgnoreCase(
                restaurant.getApprovalStatus())) {

            throw new IllegalArgumentException(
                    "Only approved restaurants can be deactivated.");
        }

        restaurant.setActive(false);

        return toRestaurantResponse(
                restaurantRepository.save(restaurant));
    }

    // =========================
    // GET ALL CUSTOMERS
    // =========================

    @Transactional(readOnly = true)
    public List<AdminCustomerResponse> getAllCustomers() {

        return customerRepository.findAllByOrderByIdDesc()
                .stream()
                .filter(customer -> !customer.isDeleted())
                .map(this::toCustomerResponse)
                .toList();
    }

    // =========================
    // SEARCH CUSTOMERS
    // =========================

    @Transactional(readOnly = true)
    public List<AdminCustomerResponse> searchCustomers(String query) {

        if (query == null || query.isBlank()) {
            return getAllCustomers();
        }

        String search = query.trim();

        return customerRepository
                .findByNameContainingIgnoreCaseOrEmailContainingIgnoreCaseOrderByIdDesc(
                        search,
                        search)
                .stream()
                .filter(customer -> !customer.isDeleted())
                .map(this::toCustomerResponse)
                .toList();
    }

    // =========================
    // GET CUSTOMER DETAILS
    // =========================

    @Transactional(readOnly = true)
    public AdminCustomerResponse getCustomerDetails(Long customerId) {

        Customer customer = getCustomer(customerId);

        if (customer.isDeleted()) {
            throw new IllegalArgumentException(
                    "Deleted customer account not found.");
        }

        return toCustomerResponse(customer);
    }

    // =========================
    // BLOCK CUSTOMER
    // =========================

    @Transactional
    public AdminCustomerResponse blockCustomer(Long customerId) {

        Customer customer = getCustomer(customerId);

        if (customer.isDeleted()) {
            throw new IllegalArgumentException(
                    "Deleted customer accounts cannot be blocked.");
        }

        if (!customer.isActive()) {
            throw new IllegalArgumentException(
                    "This customer account is already blocked.");
        }

        customer.setActive(false);

        return toCustomerResponse(
                customerRepository.save(customer));
    }

    // =========================
    // ACTIVATE CUSTOMER
    // =========================

    @Transactional
    public AdminCustomerResponse activateCustomer(Long customerId) {

        Customer customer = getCustomer(customerId);

        if (customer.isDeleted()) {
            throw new IllegalArgumentException(
                    "Deleted customer accounts cannot be activated.");
        }

        if (customer.isActive()) {
            throw new IllegalArgumentException(
                    "This customer account is already active.");
        }

        customer.setActive(true);

        return toCustomerResponse(
                customerRepository.save(customer));
    }

    // =========================
    // ADMIN: GET ALL ORDERS
    // =========================

    @Transactional(readOnly = true)
    public List<AdminOrderResponse> getAllOrders() {

        return customerOrderRepository
                .findAllOrdersWithDetails()
                .stream()
                .map(this::toOrderResponse)
                .toList();
    }

    // =========================
    // ADMIN: GET ORDER DETAILS
    // =========================

    @Transactional(readOnly = true)
    public AdminOrderResponse getOrderDetails(Long orderId) {

        if (orderId == null) {
            throw new IllegalArgumentException(
                    "Order ID is required.");
        }

        CustomerOrder order = customerOrderRepository
                .findOrderWithDetailsById(orderId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Order not found."));

        return toOrderResponse(order);
    }

    // =========================
    // FIND CUSTOMER
    // =========================

    private Customer getCustomer(Long customerId) {

        if (customerId == null) {
            throw new IllegalArgumentException(
                    "Customer ID is required.");
        }

        return customerRepository.findById(customerId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Customer not found."));
    }

    // =========================
    // FIND RESTAURANT
    // =========================

    private Restaurant getRestaurant(Long restaurantId) {

        if (restaurantId == null) {
            throw new IllegalArgumentException(
                    "Restaurant ID is required.");
        }

        return restaurantRepository.findById(restaurantId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Restaurant not found."));
    }

    // =========================
    // CONVERT RESTAURANT RESPONSE
    // =========================

    private AdminRestaurantResponse toRestaurantResponse(
            Restaurant restaurant) {

        RestaurantOwner owner = restaurant.getRestaurantOwner();

        String fssaiDocumentFilename =
                restaurant.getFssaiDocumentFilename();

        boolean fssaiDocumentUploaded =
                fssaiDocumentFilename != null
                && !fssaiDocumentFilename.isBlank();

        String approvalStatus = restaurant.getApprovalStatus();

        boolean approved = approvalStatus != null
                && "APPROVED".equalsIgnoreCase(approvalStatus);

        String category = null;
        BigDecimal commissionRate = null;
        LocalDateTime approvedAt = null;

        long daysSinceApproval = 0;
        long completedOrders = 0;
        long ordersRemainingForPremium = 0;
        double premiumProgressPercent = 0.0;

        if (approved) {

            approvedAt = restaurant.getApprovedAt();

            if (approvedAt == null) {
                approvedAt = restaurant.getRegisteredAt();
            }

            if (approvedAt != null) {
                daysSinceApproval = Math.max(
                        0,
                        ChronoUnit.DAYS.between(
                                approvedAt,
                                LocalDateTime.now()));
            }

            completedOrders =
                    customerOrderRepository
                            .countCompletedOrdersForRestaurant(
                                    restaurant.getId());

            ordersRemainingForPremium = Math.max(
                    0,
                    PREMIUM_ORDERS - completedOrders);

            premiumProgressPercent = Math.min(
                    100.0,
                    (completedOrders * 100.0) / PREMIUM_ORDERS);

            if (completedOrders >= PREMIUM_ORDERS) {

                category = "PREMIUM";
                commissionRate = PREMIUM_COMMISSION;

            } else if (daysSinceApproval >= STANDARD_DAYS) {

                category = "STANDARD";
                commissionRate = STANDARD_COMMISSION;

            } else {

                category = "NEW";
                commissionRate = NEW_COMMISSION;
            }
        }

        return new AdminRestaurantResponse(
                restaurant.getId(),
                restaurant.getName(),
                restaurant.getCuisine(),
                restaurant.getDescription(),
                restaurant.getRating(),
                restaurant.getDeliveryTimeMinutes(),
                restaurant.getImageUrl(),
                restaurant.getDeliveryCharge(),
                restaurant.isFreeDelivery(),
                restaurant.isActive(),
                approvalStatus,

                owner == null ? null : owner.getId(),
                owner == null ? null : owner.getRestaurantName(),
                owner == null ? null : owner.getEmail(),
                owner == null ? null : owner.getPhone(),
                owner == null ? null : owner.getAddress(),

                owner == null ? null : owner.getStreet(),
                owner == null ? null : owner.getCity(),
                owner == null ? null : owner.getState(),
                owner == null ? null : owner.getPincode(),

                owner == null ? null : owner.getOpeningTime(),
                owner == null ? null : owner.getClosingTime(),
                owner == null ? null : owner.getOpeningHours(),
                owner != null && owner.isOpen(),

                // FSSAI DETAILS
                restaurant.getFssaiLicenseNumber(),
                restaurant.getFssaiValidFrom(),
                restaurant.getFssaiValidUntil(),
                restaurant.getFssaiVerificationStatus(),
                fssaiDocumentUploaded,
                fssaiDocumentFilename,
                restaurant.getFssaiVerificationReason(),

                // RESTAURANT APPLICATION REJECTION REASON
                restaurant.getRejectionReason(),

                // COMMISSION DETAILS
                category,
                commissionRate,
                restaurant.getRegisteredAt(),
                approved ? restaurant.getCategoryUpdatedAt() : null,

                // AUTOMATIC COMMISSION TRACKING
                approvedAt,
                daysSinceApproval,
                completedOrders,
                ordersRemainingForPremium,
                premiumProgressPercent
        );
    }

    // =========================
    // CONVERT CUSTOMER ADDRESS
    // =========================

    private AdminCustomerAddressResponse toCustomerAddressResponse(
            CustomerAddress address) {

        return new AdminCustomerAddressResponse(
                address.getId(),
                address.getLabel(),
                address.getRecipientName(),
                address.getPhone(),
                address.getAddressLine(),
                address.getCity(),
                address.getState(),
                address.getPincode(),
                address.isDefaultAddress()
        );
    }

    // =========================
    // CONVERT CUSTOMER RESPONSE
    // =========================

    private AdminCustomerResponse toCustomerResponse(
            Customer customer) {

        List<AdminCustomerAddressResponse> addresses =
                customerAddressRepository
                        .findByCustomer_IdOrderByIdDesc(customer.getId())
                        .stream()
                        .map(this::toCustomerAddressResponse)
                        .toList();

        return new AdminCustomerResponse(
                customer.getId(),
                customer.getName(),
                customer.getEmail(),
                customer.getPhone(),
                customer.isActive(),
                customer.isDeleted(),
                addresses
        );
    }

    // =========================
    // CONVERT ORDER ITEM RESPONSE
    // =========================

    private AdminOrderItemResponse toOrderItemResponse(
            OrderItem item) {

        String restaurantName;

        if (item.getRestaurant() != null
                && item.getRestaurant().getName() != null
                && !item.getRestaurant().getName().isBlank()) {

            restaurantName = item.getRestaurant().getName();

        } else if (item.getRestaurantName() != null
                && !item.getRestaurantName().isBlank()) {

            restaurantName = item.getRestaurantName();

        } else {

            restaurantName = "Unknown Restaurant";
        }

        return new AdminOrderItemResponse(
                item.getId(),
                item.getFoodName(),
                restaurantName,
                item.getRestaurant() == null
                        ? null
                        : item.getRestaurant().getId(),
                item.getUnitPrice(),
                item.getQuantity(),
                item.getSubtotal(),
                item.getImageUrl()
        );
    }

    // =========================
    // CONVERT ORDER RESPONSE
    // =========================

    private AdminOrderResponse toOrderResponse(
            CustomerOrder order) {

        Customer customer = order.getCustomer();

        List<AdminOrderItemResponse> itemResponses =
                order.getItems()
                        .stream()
                        .map(this::toOrderItemResponse)
                        .toList();

        return new AdminOrderResponse(
                order.getId(),
                customer == null ? null : customer.getId(),
                customer == null ? null : customer.getName(),
                customer == null ? null : customer.getEmail(),
                customer == null ? null : customer.getPhone(),
                order.getOrderDate(),
                order.getStatus(),
                order.getSubtotal(),
                order.getCouponCode(),
                order.getDiscountAmount(),
                order.getTotalAmount(),
                order.getPaymentMethod(),
                order.getPaymentStatus(),
                order.getRazorpayOrderId(),
                order.getRazorpayPaymentId(),
                order.getRefundId(),
                order.getRefundStatus(),
                order.getRefundDate(),
                order.getCancellationReason(),
                order.getAddressLabel(),
                order.getRecipientName(),
                order.getDeliveryPhone(),
                order.getAddressLine(),
                order.getCity(),
                order.getState(),
                order.getPincode(),
                itemResponses
        );
    }
}
