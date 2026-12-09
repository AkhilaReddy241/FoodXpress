
package com.example.FoodXpress_backend.entity;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "restaurants")
public class Restaurant {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "restaurant_owner_id")
    private RestaurantOwner restaurantOwner;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(nullable = false, length = 80)
    private String cuisine;

    @Column(length = 500)
    private String description;

    @Column(nullable = false)
    private double rating = 0.0;

    @Column(name = "delivery_time_minutes")
    private int deliveryTimeMinutes = 30;

    @Column(name = "image_url", length = 1000)
    private String imageUrl;

    @Column(name = "delivery_charge", nullable = false)
    private double deliveryCharge = 40.0;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;

    @Column(name = "free_delivery", nullable = false)
    private boolean freeDelivery = false;

    @Column(
        name = "approval_status",
        nullable = false,
        length = 20,
        columnDefinition = "varchar(20) default 'APPROVED'"
    )
    private String approvalStatus = "APPROVED";

    @Column(name = "rejection_reason", length = 1000)
    private String rejectionReason;

    // ==========================================
    // FSSAI DETAILS
    // ==========================================

    @Column(name = "fssai_license_number", length = 14)
    private String fssaiLicenseNumber;

    @Column(name = "fssai_valid_from")
    private String fssaiValidFrom;

    @Column(name = "fssai_valid_until")
    private String fssaiValidUntil;

    @Column(name = "fssai_document_filename", length = 255)
    private String fssaiDocumentFilename;

    @Column(
        name = "fssai_verification_status",
        length = 20,
        nullable = false
    )
    private String fssaiVerificationStatus = "PENDING";

    // Separate reason for FSSAI rejection.
    // This is different from restaurant application rejectionReason.

    @Column(name = "fssai_verification_reason", length = 1000)
    private String fssaiVerificationReason;

    // ==========================================
    // LOCATION
    // ==========================================

    @Column(name = "latitude")
    private Double latitude;

    @Column(name = "longitude")
    private Double longitude;

    // ==========================================
    // FOOD XPRESS RESTAURANT CATEGORY
    // ==========================================

    @Column(
        name = "restaurant_category",
        nullable = false,
        length = 20
    )
    private String restaurantCategory = "NEW";

    @Column(
        name = "commission_rate",
        nullable = false,
        precision = 5,
        scale = 2
    )
    private BigDecimal commissionRate = new BigDecimal("12.00");

    @Column(name = "registered_at", nullable = false)
    private LocalDateTime registeredAt;

    @Column(name = "approved_at")
    private LocalDateTime approvedAt;

    @Column(name = "category_updated_at")
    private LocalDateTime categoryUpdatedAt;

    public Restaurant() {
    }

    public Restaurant(
            String name,
            String cuisine,
            String description,
            double rating,
            int deliveryTimeMinutes,
            String imageUrl,
            boolean active,
            boolean freeDelivery) {

        this.name = name;
        this.cuisine = cuisine;
        this.description = description;
        this.rating = rating;
        this.deliveryTimeMinutes = deliveryTimeMinutes;
        this.imageUrl = imageUrl;
        this.active = active;
        this.freeDelivery = freeDelivery;
    }

    // ==========================================
    // PRE-PERSIST
    // ==========================================

    @PrePersist
    public void onCreate() {

        if (registeredAt == null) {
            registeredAt = LocalDateTime.now();
        }

        if (restaurantCategory == null || restaurantCategory.isBlank()) {
            restaurantCategory = "NEW";
        }

        if (commissionRate == null) {
            commissionRate = new BigDecimal("12.00");
        }

        if (categoryUpdatedAt == null) {
            categoryUpdatedAt = registeredAt;
        }

        if (fssaiVerificationStatus == null
                || fssaiVerificationStatus.isBlank()) {
            fssaiVerificationStatus = "PENDING";
        }
    }

    // ==========================================
    // BASIC GETTERS AND SETTERS
    // ==========================================

    public Long getId() {
        return id;
    }

    public RestaurantOwner getRestaurantOwner() {
        return restaurantOwner;
    }

    public void setRestaurantOwner(RestaurantOwner restaurantOwner) {
        this.restaurantOwner = restaurantOwner;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getCuisine() {
        return cuisine;
    }

    public void setCuisine(String cuisine) {
        this.cuisine = cuisine;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public double getRating() {
        return rating;
    }

    public void setRating(double rating) {
        this.rating = rating;
    }

    public int getDeliveryTimeMinutes() {
        return deliveryTimeMinutes;
    }

    public void setDeliveryTimeMinutes(int deliveryTimeMinutes) {
        this.deliveryTimeMinutes = deliveryTimeMinutes;
    }

    public String getImageUrl() {
        return imageUrl;
    }

    public void setImageUrl(String imageUrl) {
        this.imageUrl = imageUrl;
    }

    public double getDeliveryCharge() {
        return deliveryCharge;
    }

    public void setDeliveryCharge(double deliveryCharge) {
        this.deliveryCharge = deliveryCharge;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }

    public boolean isFreeDelivery() {
        return freeDelivery;
    }

    public void setFreeDelivery(boolean freeDelivery) {
        this.freeDelivery = freeDelivery;
    }

    public String getApprovalStatus() {
        return approvalStatus;
    }

    public void setApprovalStatus(String approvalStatus) {
        this.approvalStatus = approvalStatus;
    }

    public String getRejectionReason() {
        return rejectionReason;
    }

    public void setRejectionReason(String rejectionReason) {
        this.rejectionReason = rejectionReason;
    }

    // ==========================================
    // FSSAI GETTERS AND SETTERS
    // ==========================================

    public String getFssaiLicenseNumber() {
        return fssaiLicenseNumber;
    }

    public void setFssaiLicenseNumber(String fssaiLicenseNumber) {
        this.fssaiLicenseNumber = fssaiLicenseNumber;
    }

    public String getFssaiValidFrom() {
        return fssaiValidFrom;
    }

    public void setFssaiValidFrom(String fssaiValidFrom) {
        this.fssaiValidFrom = fssaiValidFrom;
    }

    public String getFssaiValidUntil() {
        return fssaiValidUntil;
    }

    public void setFssaiValidUntil(String fssaiValidUntil) {
        this.fssaiValidUntil = fssaiValidUntil;
    }

    public String getFssaiDocumentFilename() {
        return fssaiDocumentFilename;
    }

    public void setFssaiDocumentFilename(String filename) {
        this.fssaiDocumentFilename = filename;
    }

    public String getFssaiVerificationStatus() {
        return fssaiVerificationStatus;
    }

    public void setFssaiVerificationStatus(String status) {
        this.fssaiVerificationStatus = status;
    }

    public String getFssaiVerificationReason() {
        return fssaiVerificationReason;
    }

    public void setFssaiVerificationReason(String reason) {
        this.fssaiVerificationReason = reason;
    }

    // ==========================================
    // LOCATION GETTERS AND SETTERS
    // ==========================================

    public Double getLatitude() {
        return latitude;
    }

    public void setLatitude(Double latitude) {
        this.latitude = latitude;
    }

    public Double getLongitude() {
        return longitude;
    }

    public void setLongitude(Double longitude) {
        this.longitude = longitude;
    }

    // ==========================================
    // CATEGORY AND COMMISSION GETTERS / SETTERS
    // ==========================================

    public String getRestaurantCategory() {
        return restaurantCategory;
    }

    public void setRestaurantCategory(String restaurantCategory) {
        this.restaurantCategory = restaurantCategory;
    }

    public BigDecimal getCommissionRate() {
        return commissionRate;
    }

    public void setCommissionRate(BigDecimal commissionRate) {
        this.commissionRate = commissionRate;
    }

    public LocalDateTime getRegisteredAt() {
        return registeredAt;
    }

    public void setRegisteredAt(LocalDateTime registeredAt) {
        this.registeredAt = registeredAt;
    }

    public LocalDateTime getApprovedAt() {
        return approvedAt;
    }

    public void setApprovedAt(LocalDateTime approvedAt) {
        this.approvedAt = approvedAt;
    }

    public LocalDateTime getCategoryUpdatedAt() {
        return categoryUpdatedAt;
    }

    public void setCategoryUpdatedAt(LocalDateTime categoryUpdatedAt) {
        this.categoryUpdatedAt = categoryUpdatedAt;
    }
}
