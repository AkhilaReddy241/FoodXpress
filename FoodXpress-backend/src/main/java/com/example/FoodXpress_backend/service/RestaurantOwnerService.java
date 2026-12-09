
package com.example.FoodXpress_backend.service;

import com.example.FoodXpress_backend.dto.RestaurantOwnerAuthResponse;
import com.example.FoodXpress_backend.dto.RestaurantOwnerLoginRequest;
import com.example.FoodXpress_backend.dto.RestaurantOwnerProfileResponse;
import com.example.FoodXpress_backend.dto.RestaurantOwnerRegisterRequest;

import com.example.FoodXpress_backend.entity.Restaurant;
import com.example.FoodXpress_backend.entity.RestaurantOwner;

import com.example.FoodXpress_backend.repository.RestaurantOwnerRepository;
import com.example.FoodXpress_backend.repository.RestaurantRepository;

import org.springframework.core.io.Resource;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;
import java.util.Locale;
import java.util.Map;
import java.util.HashMap;

@Service
public class RestaurantOwnerService {

    private final RestaurantOwnerRepository ownerRepository;
    private final RestaurantRepository restaurantRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final EmailService emailService;
    private final LocalFileStorageService fileStorageService;
    private final RestaurantOwnerRegistrationOtpService registrationOtpService;

    public RestaurantOwnerService(
            RestaurantOwnerRepository ownerRepository,
            RestaurantRepository restaurantRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            EmailService emailService,
            LocalFileStorageService fileStorageService,
            RestaurantOwnerRegistrationOtpService registrationOtpService) {

        this.ownerRepository = ownerRepository;
        this.restaurantRepository = restaurantRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.emailService = emailService;
        this.fileStorageService = fileStorageService;
        this.registrationOtpService = registrationOtpService;
    }

    // ==========================================
    // REGISTER RESTAURANT OWNER
    // ==========================================

    @Transactional
    public RestaurantOwnerAuthResponse register(
            RestaurantOwnerRegisterRequest request) {

        if (request == null) {
            throw new IllegalArgumentException(
                    "Registration details are required."
            );
        }

        String restaurantName =
                required(request.getRestaurantName(), "Restaurant name");

        String email = normalizeEmail(request.getEmail());
        String phone = required(request.getPhone(), "Phone");
        String address = required(request.getAddress(), "Address");
        String cuisine = required(request.getCuisine(), "Cuisine");

        registrationOtpService.validateVerifiedOtp(
                email,
                request.getRegistrationOtp()
        );

        String password = request.getPassword();

        if (password == null || password.length() < 8) {
            throw new IllegalArgumentException(
                    "Password must contain at least 8 characters."
            );
        }

        if (!password.equals(request.getConfirmPassword())) {
            throw new IllegalArgumentException(
                    "Passwords do not match."
            );
        }

        if (ownerRepository.existsByEmailIgnoreCase(email)) {
            throw new IllegalArgumentException(
                    "An account with this email already exists."
            );
        }

        if (request.getDeliveryTimeMinutes() < 1) {
            throw new IllegalArgumentException(
                    "Delivery time must be at least 1 minute."
            );
        }

        if (request.getDeliveryCharge() < 0) {
            throw new IllegalArgumentException(
                    "Delivery charge cannot be negative."
            );
        }

        if (request.getRating() < 0 || request.getRating() > 5) {
            throw new IllegalArgumentException(
                    "Rating must be between 0 and 5."
            );
        }

        if (request.getRestaurantImage() == null
                || request.getRestaurantImage().isEmpty()) {
            throw new IllegalArgumentException(
                    "Please upload a restaurant photo."
            );
        }

        String licenseNumber = required(
                request.getFssaiLicenseNumber(),
                "FSSAI license number"
        );

        if (!licenseNumber.matches("\\d{14}")) {
            throw new IllegalArgumentException(
                    "FSSAI license number must contain exactly 14 digits."
            );
        }

        String validFrom = required(
                request.getFssaiValidFrom(),
                "FSSAI valid-from date"
        );

        String validUntil = required(
                request.getFssaiValidUntil(),
                "FSSAI validity/expiry date"
        );

        LocalDate fromDate;
        LocalDate untilDate;

        try {
            fromDate = LocalDate.parse(validFrom);
            untilDate = LocalDate.parse(validUntil);
        } catch (Exception e) {
            throw new IllegalArgumentException(
                    "Please provide valid FSSAI dates in YYYY-MM-DD format."
            );
        }

        if (!untilDate.isAfter(fromDate)) {
            throw new IllegalArgumentException(
                    "FSSAI expiry date must be after the valid-from date."
            );
        }

        if (request.getFssaiDocument() == null
                || request.getFssaiDocument().isEmpty()) {
            throw new IllegalArgumentException(
                    "Please upload your FSSAI license document."
            );
        }

        String restaurantImageUrl =
                fileStorageService.saveRestaurantImage(
                        request.getRestaurantImage()
                );

        String documentFilename =
                fileStorageService.saveFssaiDocument(
                        request.getFssaiDocument()
                );

        RestaurantOwner owner = new RestaurantOwner();

        owner.setRestaurantName(restaurantName);
        owner.setEmail(email);
        owner.setPhone(phone);
        owner.setAddress(address);

        owner.setStreet(trimToNull(request.getStreet()));
        owner.setCity(trimToNull(request.getCity()));
        owner.setState(trimToNull(request.getState()));
        owner.setPincode(trimToNull(request.getPincode()));

        owner.setCuisine(cuisine);
        owner.setPassword(passwordEncoder.encode(password));
        owner.setActive(true);

        owner.setOpeningTime(trimToNull(request.getOpeningTime()));
        owner.setClosingTime(trimToNull(request.getClosingTime()));
        owner.setOpeningHours(trimToNull(request.getOpeningHours()));
        owner.setOpen(request.isOpen());

        RestaurantOwner savedOwner = ownerRepository.save(owner);

        Restaurant restaurant = new Restaurant(
                restaurantName,
                cuisine,
                request.getDescription() == null
                        ? ""
                        : request.getDescription().trim(),
                request.getRating(),
                request.getDeliveryTimeMinutes(),
                restaurantImageUrl,
                false,
                request.isFreeDelivery()
        );

        restaurant.setApprovalStatus("PENDING");

        restaurant.setDeliveryCharge(
                request.isFreeDelivery()
                        ? 0.0
                        : request.getDeliveryCharge()
        );

        restaurant.setRestaurantOwner(savedOwner);

        restaurant.setLatitude(request.getLatitude());
        restaurant.setLongitude(request.getLongitude());

        restaurant.setFssaiLicenseNumber(licenseNumber);
        restaurant.setFssaiValidFrom(validFrom);
        restaurant.setFssaiValidUntil(validUntil);
        restaurant.setFssaiDocumentFilename(documentFilename);
        restaurant.setFssaiVerificationStatus("PENDING");

        Restaurant savedRestaurant =
                restaurantRepository.save(restaurant);

        registrationOtpService.consumeVerifiedOtp(email);

        try {
            emailService.sendNewRestaurantRegistrationEmail(
                    restaurantName,
                    email,
                    phone,
                    cuisine
            );
        } catch (Exception e) {
            System.err.println(
                    "Restaurant registered successfully, but admin "
                    + "notification email could not be sent: "
                    + e.getMessage()
            );
        }

        try {
            emailService.sendRestaurantRegistrationConfirmationEmail(
                    restaurantName,
                    email
            );
        } catch (Exception e) {
            System.err.println(
                    "Restaurant registered successfully, but owner "
                    + "confirmation email could not be sent: "
                    + e.getMessage()
            );
        }

        String token = jwtService.generateRestaurantOwnerToken(
                savedOwner.getId(),
                savedOwner.getEmail()
        );

        return new RestaurantOwnerAuthResponse(
                savedOwner.getId(),
                savedRestaurant.getId(),
                savedOwner.getRestaurantName(),
                savedOwner.getEmail(),
                token,
                "Registration successful. Waiting for Admin approval."
        );
    }

    // ==========================================
    // LOGIN RESTAURANT OWNER
    // ==========================================

    @Transactional(readOnly = true)
    public RestaurantOwnerAuthResponse login(
            RestaurantOwnerLoginRequest request) {

        if (request == null
                || request.getEmail() == null
                || request.getPassword() == null) {
            throw new IllegalArgumentException(
                    "Email and password are required."
            );
        }

        String email = normalizeEmail(request.getEmail());

        RestaurantOwner owner = ownerRepository
                .findByEmailIgnoreCase(email)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Invalid email or password."
                        )
                );

        if (!passwordEncoder.matches(
                request.getPassword(),
                owner.getPassword())) {
            throw new IllegalArgumentException(
                    "Invalid email or password."
            );
        }

        if (!owner.isActive()) {
            throw new IllegalArgumentException(
                    "This restaurant-owner account is inactive."
            );
        }

        Restaurant restaurant = getRestaurant(owner.getId());

        String token = jwtService.generateRestaurantOwnerToken(
                owner.getId(),
                owner.getEmail()
        );

        return new RestaurantOwnerAuthResponse(
                owner.getId(),
                restaurant.getId(),
                owner.getRestaurantName(),
                owner.getEmail(),
                token,
                "Login successful."
        );
    }

    // ==========================================
    // GET RESTAURANT OWNER PROFILE
    // ==========================================

    @Transactional(readOnly = true)
    public RestaurantOwnerProfileResponse getProfile(Long ownerId) {

        RestaurantOwner owner = getOwner(ownerId);
        Restaurant restaurant = getRestaurant(ownerId);

        return toProfileResponse(owner, restaurant);
    }

    // ==========================================
    // GET RESTAURANT APPLICATION STATUS
    // ==========================================

    @Transactional(readOnly = true)
    public Map<String, Object> getApplicationStatus(Long ownerId) {

        RestaurantOwner owner = getOwner(ownerId);
        Restaurant restaurant = getRestaurant(ownerId);

        Map<String, Object> response = new HashMap<>();

        response.put("restaurantId", restaurant.getId());
        response.put("restaurantName", restaurant.getName());
        response.put("approvalStatus", restaurant.getApprovalStatus());
        response.put("rejectionReason", restaurant.getRejectionReason());

        return response;
    }

    // ==========================================
    // UPDATE RESTAURANT OWNER PROFILE
    // ==========================================

    @Transactional
    public RestaurantOwnerProfileResponse updateProfile(
            Long ownerId,
            RestaurantOwnerRegisterRequest request) {

        if (request == null) {
            throw new IllegalArgumentException(
                    "Profile details are required."
            );
        }

        RestaurantOwner owner = getOwner(ownerId);
        Restaurant restaurant = getRestaurant(ownerId);

        String restaurantName =
                required(request.getRestaurantName(), "Restaurant name");

        String phone = required(request.getPhone(), "Phone");
        String address = required(request.getAddress(), "Address");
        String cuisine = required(request.getCuisine(), "Cuisine");

        if (request.getDeliveryTimeMinutes() < 1) {
            throw new IllegalArgumentException(
                    "Delivery time must be at least 1 minute."
            );
        }

        if (request.getDeliveryCharge() < 0) {
            throw new IllegalArgumentException(
                    "Delivery charge cannot be negative."
            );
        }

        if (request.getRating() < 0 || request.getRating() > 5) {
            throw new IllegalArgumentException(
                    "Rating must be between 0 and 5."
            );
        }

        owner.setRestaurantName(restaurantName);
        owner.setPhone(phone);
        owner.setAddress(address);

        owner.setStreet(trimToNull(request.getStreet()));
        owner.setCity(trimToNull(request.getCity()));
        owner.setState(trimToNull(request.getState()));
        owner.setPincode(trimToNull(request.getPincode()));

        owner.setCuisine(cuisine);

        owner.setOpeningTime(trimToNull(request.getOpeningTime()));
        owner.setClosingTime(trimToNull(request.getClosingTime()));
        owner.setOpeningHours(trimToNull(request.getOpeningHours()));
        owner.setOpen(request.isOpen());

        RestaurantOwner savedOwner = ownerRepository.save(owner);

        restaurant.setName(restaurantName);
        restaurant.setCuisine(cuisine);

        restaurant.setDescription(
                request.getDescription() == null
                        ? ""
                        : request.getDescription().trim()
        );

        // Preserve the current image if no new URL is supplied.
        if (request.getImageUrl() != null
                && !request.getImageUrl().isBlank()) {
            restaurant.setImageUrl(request.getImageUrl().trim());
        }

        restaurant.setDeliveryTimeMinutes(
                request.getDeliveryTimeMinutes()
        );

        restaurant.setFreeDelivery(request.isFreeDelivery());

        restaurant.setDeliveryCharge(
                request.isFreeDelivery()
                        ? 0.0
                        : request.getDeliveryCharge()
        );

        restaurant.setRating(request.getRating());

        restaurant.setLatitude(request.getLatitude());
        restaurant.setLongitude(request.getLongitude());

        Restaurant savedRestaurant =
                restaurantRepository.save(restaurant);

        return toProfileResponse(savedOwner, savedRestaurant);
    }

    // ==========================================
    // UPDATE RESTAURANT PROFILE PHOTO
    // ==========================================

    @Transactional
    public RestaurantOwnerProfileResponse updateRestaurantImage(
            Long ownerId,
            MultipartFile restaurantImage) {

        RestaurantOwner owner = getOwner(ownerId);
        Restaurant restaurant = getRestaurant(ownerId);

        String imageUrl =
                fileStorageService.saveRestaurantImage(restaurantImage);

        restaurant.setImageUrl(imageUrl);

        Restaurant savedRestaurant =
                restaurantRepository.save(restaurant);

        return toProfileResponse(owner, savedRestaurant);
    }

    // ==========================================
    // UPDATE FSSAI LICENCE FROM PROFILE
    // ==========================================

    @Transactional
    public RestaurantOwnerProfileResponse updateFssaiDetails(
            Long ownerId,
            String licenseNumber,
            String validFrom,
            String validUntil,
            MultipartFile document) {

        RestaurantOwner owner = getOwner(ownerId);
        Restaurant restaurant = getRestaurant(ownerId);

        licenseNumber = required(
                licenseNumber,
                "FSSAI license number"
        );

        if (!licenseNumber.matches("\\d{14}")) {
            throw new IllegalArgumentException(
                    "FSSAI license number must contain exactly 14 digits."
            );
        }

        validFrom = required(validFrom, "FSSAI valid-from date");
        validUntil = required(validUntil, "FSSAI expiry date");

        LocalDate fromDate;
        LocalDate untilDate;

        try {
            fromDate = LocalDate.parse(validFrom);
            untilDate = LocalDate.parse(validUntil);
        } catch (Exception e) {
            throw new IllegalArgumentException(
                    "Please enter valid dates in YYYY-MM-DD format."
            );
        }

        if (!untilDate.isAfter(fromDate)) {
            throw new IllegalArgumentException(
                    "FSSAI expiry date must be after the valid-from date."
            );
        }

        if (document != null && !document.isEmpty()) {
            String documentFilename =
                    fileStorageService.saveFssaiDocument(document);

            restaurant.setFssaiDocumentFilename(documentFilename);
        }

        if (restaurant.getFssaiDocumentFilename() == null
                || restaurant.getFssaiDocumentFilename().isBlank()) {
            throw new IllegalArgumentException(
                    "Please upload your FSSAI license document."
            );
        }

        restaurant.setFssaiLicenseNumber(licenseNumber);
        restaurant.setFssaiValidFrom(validFrom);
        restaurant.setFssaiValidUntil(validUntil);
        restaurant.setFssaiVerificationStatus("PENDING");

        Restaurant savedRestaurant =
                restaurantRepository.save(restaurant);

        return toProfileResponse(owner, savedRestaurant);
    }

    // ==========================================
    // GET PRIVATE FSSAI DOCUMENT
    // ==========================================

    @Transactional(readOnly = true)
    public Resource getFssaiDocument(Long ownerId) {

        // Retrieve only the restaurant belonging to this owner.
        Restaurant restaurant = getRestaurant(ownerId);

        String filename = restaurant.getFssaiDocumentFilename();

        if (filename == null || filename.isBlank()) {
            throw new IllegalArgumentException(
                    "No FSSAI document has been uploaded."
            );
        }

        // Load from private storage, not a public URL.
        return fileStorageService.loadFssaiDocument(filename);
    }

    // ==========================================
    // FIND RESTAURANT OWNER
    // ==========================================

    private RestaurantOwner getOwner(Long ownerId) {

        if (ownerId == null) {
            throw new IllegalArgumentException(
                    "Owner ID is required."
            );
        }

        return ownerRepository.findById(ownerId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Restaurant owner was not found."
                        )
                );
    }

    // ==========================================
    // FIND OWNER'S RESTAURANT
    // ==========================================

    private Restaurant getRestaurant(Long ownerId) {

        return restaurantRepository
                .findByRestaurantOwner_Id(ownerId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Restaurant details were not found for this owner."
                        )
                );
    }

    // ==========================================
    // CONVERT TO PROFILE RESPONSE
    // ==========================================

    private RestaurantOwnerProfileResponse toProfileResponse(
            RestaurantOwner owner,
            Restaurant restaurant) {

        return new RestaurantOwnerProfileResponse(
                owner.getId(),
                owner.getRestaurantName(),
                owner.getEmail(),
                owner.getPhone(),

                owner.getAddress(),

                owner.getStreet(),
                owner.getCity(),
                owner.getState(),
                owner.getPincode(),

                owner.getCuisine(),

                owner.isActive(),

                restaurant.getApprovalStatus(),
                restaurant.isActive(),

                restaurant.getDescription(),
                restaurant.getImageUrl(),

                restaurant.getDeliveryTimeMinutes(),
                restaurant.getDeliveryCharge(),
                restaurant.isFreeDelivery(),
                restaurant.getRating(),

                owner.getOpeningTime(),
                owner.getClosingTime(),
                owner.getOpeningHours(),
                owner.isOpen(),

                restaurant.getLatitude(),
                restaurant.getLongitude(),

                restaurant.getFssaiLicenseNumber(),
                restaurant.getFssaiValidFrom(),
                restaurant.getFssaiValidUntil(),
                restaurant.getFssaiVerificationStatus(),

                restaurant.getFssaiDocumentFilename() != null
                        && !restaurant.getFssaiDocumentFilename().isBlank()
        );
    }

    // ==========================================
    // NORMALIZE EMAIL
    // ==========================================

    private String normalizeEmail(String email) {

        if (email == null || email.isBlank()) {
            throw new IllegalArgumentException(
                    "Email is required."
            );
        }

        return email.trim().toLowerCase(Locale.ROOT);
    }

    // ==========================================
    // VALIDATE REQUIRED FIELDS
    // ==========================================

    private String required(String value, String fieldName) {

        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(
                    fieldName + " is required."
            );
        }

        return value.trim();
    }

    // ==========================================
    // CONVERT BLANK TO NULL
    // ==========================================

    private String trimToNull(String value) {

        if (value == null || value.isBlank()) {
            return null;
        }

        return value.trim();
    }
}
