
package com.example.FoodXpress_backend.controller;

import com.example.FoodXpress_backend.entity.DeliveryPartner;
import com.example.FoodXpress_backend.repository.DeliveryPartnerRepository;
import com.example.FoodXpress_backend.service.EmailService;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/delivery-partners")
public class AdminDeliveryPartnerController {

    private final DeliveryPartnerRepository deliveryPartnerRepository;
    private final EmailService emailService;

    public AdminDeliveryPartnerController(
            DeliveryPartnerRepository deliveryPartnerRepository,
            EmailService emailService) {

        this.deliveryPartnerRepository = deliveryPartnerRepository;
        this.emailService = emailService;
    }

    // =========================================================
    // GET ALL DELIVERY PARTNERS
    // =========================================================

    @GetMapping
    public ResponseEntity<?> getAllDeliveryPartners() {

        List<DeliveryPartner> partners =
                deliveryPartnerRepository.findAll();

        return ResponseEntity.ok(toSafeList(partners));
    }

    // =========================================================
    // GET PENDING APPLICATIONS
    // =========================================================

    @GetMapping("/pending")
    public ResponseEntity<?> getPendingApplications() {

        List<DeliveryPartner> partners =
                deliveryPartnerRepository
                        .findByApprovalStatusIgnoreCaseOrderByIdDesc(
                                "PENDING_APPROVAL"
                        );

        return ResponseEntity.ok(toSafeList(partners));
    }

    // =========================================================
    // GET SINGLE DELIVERY PARTNER
    // =========================================================

    @GetMapping("/{partnerId}")
    public ResponseEntity<?> getDeliveryPartnerDetails(
            @PathVariable Long partnerId) {

        DeliveryPartner partner =
                deliveryPartnerRepository.findById(partnerId)
                        .orElse(null);

        if (partner == null) {
            return error(
                    HttpStatus.NOT_FOUND,
                    "Delivery partner not found."
            );
        }

        return ResponseEntity.ok(toSafeDetails(partner));
    }

    // =========================================================
    // VIEW ID PROOF
    // =========================================================

    @GetMapping("/{partnerId}/id-proof")
    public ResponseEntity<?> getIdProof(
            @PathVariable Long partnerId) {

        DeliveryPartner partner =
                deliveryPartnerRepository.findById(partnerId)
                        .orElse(null);

        if (partner == null) {
            return error(
                    HttpStatus.NOT_FOUND,
                    "Delivery partner not found."
            );
        }

        if (partner.getIdProofData() == null
                || partner.getIdProofData().length == 0) {

            return error(
                    HttpStatus.NOT_FOUND,
                    "ID proof file not available."
            );
        }

        return fileResponse(
                partner.getIdProofData(),
                partner.getIdProofContentType(),
                partner.getIdProofFileName()
        );
    }

    // =========================================================
    // VIEW DRIVING LICENCE PROOF
    // =========================================================

    @GetMapping("/{partnerId}/license-proof")
    public ResponseEntity<?> getLicenseProof(
            @PathVariable Long partnerId) {

        DeliveryPartner partner =
                deliveryPartnerRepository.findById(partnerId)
                        .orElse(null);

        if (partner == null) {
            return error(
                    HttpStatus.NOT_FOUND,
                    "Delivery partner not found."
            );
        }

        if (partner.getLicenseProofData() == null
                || partner.getLicenseProofData().length == 0) {

            return error(
                    HttpStatus.NOT_FOUND,
                    "Driving licence proof file not available."
            );
        }

        return fileResponse(
                partner.getLicenseProofData(),
                partner.getLicenseProofContentType(),
                partner.getLicenseProofFileName()
        );
    }

    // =========================================================
    // APPROVE DELIVERY PARTNER
    // =========================================================

    @PatchMapping("/{partnerId}/approve")
    @Transactional
    public ResponseEntity<?> approvePartner(
            @PathVariable Long partnerId) {

        DeliveryPartner partner =
                deliveryPartnerRepository.findById(partnerId)
                        .orElse(null);

        if (partner == null) {
            return error(
                    HttpStatus.NOT_FOUND,
                    "Delivery partner not found."
            );
        }

        if ("APPROVED".equalsIgnoreCase(partner.getApprovalStatus())) {
            return error(
                    HttpStatus.BAD_REQUEST,
                    "This delivery partner is already approved."
            );
        }

        partner.setApprovalStatus("APPROVED");
        partner.setRejectionReason(null);
        partner.setActive(true);
        partner.setAvailable(false);

        deliveryPartnerRepository.save(partner);

        Map<String, Object> response = new HashMap<>();

        response.put(
                "message",
                "Delivery partner approved successfully."
        );

        response.put("id", partner.getId());
        response.put("approvalStatus", partner.getApprovalStatus());
        response.put("rejectionReason", null);
        response.put("active", partner.isActive());
        response.put("available", partner.isAvailable());

        return ResponseEntity.ok(response);
    }

    // =========================================================
    // REJECT DELIVERY PARTNER WITH REASON + EMAIL
    // =========================================================

    @PatchMapping("/{partnerId}/reject")
    @Transactional
    public ResponseEntity<?> rejectPartner(
            @PathVariable Long partnerId,
            @RequestBody(required = false) Map<String, String> request) {

        DeliveryPartner partner =
                deliveryPartnerRepository.findById(partnerId)
                        .orElse(null);

        if (partner == null) {
            return error(
                    HttpStatus.NOT_FOUND,
                    "Delivery partner not found."
            );
        }

        // Get the rejection reason entered by admin.
        String reason = request == null
                ? null
                : request.get("reason");

        // Validate rejection reason.
        if (reason == null || reason.isBlank()) {
            return error(
                    HttpStatus.BAD_REQUEST,
                    "Please provide a rejection reason."
            );
        }

        reason = reason.trim();

        if (reason.length() > 1000) {
            return error(
                    HttpStatus.BAD_REQUEST,
                    "Rejection reason cannot exceed 1000 characters."
            );
        }

        if ("REJECTED".equalsIgnoreCase(partner.getApprovalStatus())) {
            return error(
                    HttpStatus.BAD_REQUEST,
                    "This delivery partner application is already rejected."
            );
        }

        // Update application status.
        partner.setApprovalStatus("REJECTED");
        partner.setRejectionReason(reason);
        partner.setActive(false);
        partner.setAvailable(false);

        deliveryPartnerRepository.save(partner);

        // Send rejection email to the registered email address.
        emailService.sendDeliveryPartnerRejectionEmail(
                partner.getFullName(),
                partner.getEmail(),
                reason
        );

        Map<String, Object> response = new HashMap<>();

        response.put(
                "message",
                "Delivery partner rejected successfully. Rejection email sent."
        );

        response.put("id", partner.getId());
        response.put("fullName", partner.getFullName());
        response.put("email", partner.getEmail());
        response.put("approvalStatus", partner.getApprovalStatus());
        response.put("rejectionReason", partner.getRejectionReason());
        response.put("active", partner.isActive());
        response.put("available", partner.isAvailable());

        return ResponseEntity.ok(response);
    }

    // =========================================================
    // SAFE LIST RESPONSE
    // =========================================================

    private List<Map<String, Object>> toSafeList(
            List<DeliveryPartner> partners) {

        List<Map<String, Object>> result = new ArrayList<>();

        for (DeliveryPartner partner : partners) {
            result.add(toSafeDetails(partner));
        }

        return result;
    }

    // =========================================================
    // SAFE DETAILS RESPONSE
    // =========================================================

    private Map<String, Object> toSafeDetails(
            DeliveryPartner partner) {

        Map<String, Object> item = new HashMap<>();

        item.put("id", partner.getId());

        item.put("fullName", partner.getFullName());
        item.put("email", partner.getEmail());
        item.put("phone", partner.getPhone());
        item.put("address", partner.getAddress());

        item.put("idProofType", partner.getIdProofType());
        item.put("idProofNumber", partner.getIdProofNumber());

        item.put(
                "idProofUploaded",
                hasFile(partner.getIdProofData())
        );

        item.put("idProofFileName", partner.getIdProofFileName());
        item.put("idProofContentType", partner.getIdProofContentType());

        item.put("vehicleType", partner.getVehicleType());
        item.put("vehicleNumber", partner.getVehicleNumber());

        item.put("licenseNumber", partner.getLicenseNumber());

        item.put(
                "licenseProofUploaded",
                hasFile(partner.getLicenseProofData())
        );

        item.put(
                "licenseProofFileName",
                partner.getLicenseProofFileName()
        );

        item.put(
                "licenseProofContentType",
                partner.getLicenseProofContentType()
        );

        item.put(
                "bankAccountHolderName",
                partner.getBankAccountHolderName()
        );

        item.put("bankName", partner.getBankName());

        // Return masked bank account value only.
        item.put(
                "bankAccountNumber",
                maskBankAccountNumber(
                        partner.getEncryptedBankAccountNumber()
                )
        );

        item.put("ifscCode", partner.getIfscCode());
        item.put("upiId", partner.getUpiId());

        item.put("approvalStatus", partner.getApprovalStatus());

        // Include rejection reason in admin details.
        item.put("rejectionReason", partner.getRejectionReason());

        item.put("active", partner.isActive());
        item.put("available", partner.isAvailable());

        return item;
    }

    // =========================================================
    // CHECK UPLOADED FILE
    // =========================================================

    private boolean hasFile(byte[] data) {
        return data != null && data.length > 0;
    }

    // =========================================================
    // RETURN UPLOADED DOCUMENT
    // =========================================================

    private ResponseEntity<byte[]> fileResponse(
            byte[] data,
            String contentType,
            String fileName) {

        MediaType mediaType = MediaType.APPLICATION_OCTET_STREAM;

        if (contentType != null && !contentType.isBlank()) {
            try {
                mediaType = MediaType.parseMediaType(contentType);
            } catch (Exception ignored) {
                mediaType = MediaType.APPLICATION_OCTET_STREAM;
            }
        }

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(mediaType);

        if (fileName != null && !fileName.isBlank()) {
            headers.setContentDispositionFormData(
                    "inline",
                    fileName
            );
        }

        return new ResponseEntity<>(
                data,
                headers,
                HttpStatus.OK
        );
    }

    // =========================================================
    // MASK BANK ACCOUNT NUMBER
    // =========================================================

    private String maskBankAccountNumber(String accountNumber) {

        if (accountNumber == null || accountNumber.isBlank()) {
            return "Not provided";
        }

        String value = accountNumber.trim();

        if (value.length() <= 4) {
            return "****";
        }

        return "*".repeat(value.length() - 4)
                + value.substring(value.length() - 4);
    }

    // =========================================================
    // COMMON ERROR RESPONSE
    // =========================================================

    private ResponseEntity<Map<String, String>> error(
            HttpStatus status,
            String message) {

        return ResponseEntity.status(status)
                .body(Map.of("message", message));
    }
}
