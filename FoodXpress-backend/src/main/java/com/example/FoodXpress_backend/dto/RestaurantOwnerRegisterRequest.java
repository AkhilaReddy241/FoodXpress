
package com.example.FoodXpress_backend.dto;

import org.springframework.web.multipart.MultipartFile;

public class RestaurantOwnerRegisterRequest {

    private String restaurantName;
    private String email;
    private String phone;

    private String address;
    private String street;
    private String city;
    private String state;
    private String pincode;

    private String cuisine;
    private String description;

    // Existing image URL retained for profile compatibility
    private String imageUrl;

    // Restaurant photo upload
    private MultipartFile restaurantImage;

    // FSSAI details
    private String fssaiLicenseNumber;
    private String fssaiValidFrom;
    private String fssaiValidUntil;
    private MultipartFile fssaiDocument;

    private int deliveryTimeMinutes = 30;
    private double deliveryCharge = 40.0;
    private boolean freeDelivery = false;
    private double rating = 0.0;

    private String openingTime;
    private String closingTime;
    private String openingHours;
    private boolean open = true;

    private Double latitude;
    private Double longitude;

    private String password;
    private String confirmPassword;

    // Restaurant registration email OTP
    private String registrationOtp;

    public String getRestaurantName() {
        return restaurantName;
    }

    public void setRestaurantName(String restaurantName) {
        this.restaurantName = restaurantName;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPhone() {
        return phone;
    }

    public void setPhone(String phone) {
        this.phone = phone;
    }

    public String getAddress() {
        return address;
    }

    public void setAddress(String address) {
        this.address = address;
    }

    public String getStreet() {
        return street;
    }

    public void setStreet(String street) {
        this.street = street;
    }

    public String getCity() {
        return city;
    }

    public void setCity(String city) {
        this.city = city;
    }

    public String getState() {
        return state;
    }

    public void setState(String state) {
        this.state = state;
    }

    public String getPincode() {
        return pincode;
    }

    public void setPincode(String pincode) {
        this.pincode = pincode;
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

    public String getImageUrl() {
        return imageUrl;
    }

    public void setImageUrl(String imageUrl) {
        this.imageUrl = imageUrl;
    }

    public MultipartFile getRestaurantImage() {
        return restaurantImage;
    }

    public void setRestaurantImage(MultipartFile restaurantImage) {
        this.restaurantImage = restaurantImage;
    }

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

    public MultipartFile getFssaiDocument() {
        return fssaiDocument;
    }

    public void setFssaiDocument(MultipartFile fssaiDocument) {
        this.fssaiDocument = fssaiDocument;
    }

    public int getDeliveryTimeMinutes() {
        return deliveryTimeMinutes;
    }

    public void setDeliveryTimeMinutes(int deliveryTimeMinutes) {
        this.deliveryTimeMinutes = deliveryTimeMinutes;
    }

    public double getDeliveryCharge() {
        return deliveryCharge;
    }

    public void setDeliveryCharge(double deliveryCharge) {
        this.deliveryCharge = deliveryCharge;
    }

    public boolean isFreeDelivery() {
        return freeDelivery;
    }

    public void setFreeDelivery(boolean freeDelivery) {
        this.freeDelivery = freeDelivery;
    }

    public double getRating() {
        return rating;
    }

    public void setRating(double rating) {
        this.rating = rating;
    }

    public String getOpeningTime() {
        return openingTime;
    }

    public void setOpeningTime(String openingTime) {
        this.openingTime = openingTime;
    }

    public String getClosingTime() {
        return closingTime;
    }

    public void setClosingTime(String closingTime) {
        this.closingTime = closingTime;
    }

    public String getOpeningHours() {
        return openingHours;
    }

    public void setOpeningHours(String openingHours) {
        this.openingHours = openingHours;
    }

    public boolean isOpen() {
        return open;
    }

    public void setOpen(boolean open) {
        this.open = open;
    }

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

    public String getPassword() {
        return password;
    }

    public void setPassword(String password) {
        this.password = password;
    }

    public String getConfirmPassword() {
        return confirmPassword;
    }

    public void setConfirmPassword(String confirmPassword) {
        this.confirmPassword = confirmPassword;
    }

    // Registration OTP getter and setter
    public String getRegistrationOtp() {
        return registrationOtp;
    }

    public void setRegistrationOtp(String registrationOtp) {
        this.registrationOtp = registrationOtp;
    }
}
