
package com.example.FoodXpress_backend.repository;

import com.example.FoodXpress_backend.entity.DeliveryPartner;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DeliveryPartnerRepository
        extends JpaRepository<DeliveryPartner, Long> {

    Optional<DeliveryPartner> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByLicenseNumberIgnoreCase(String licenseNumber);

    List<DeliveryPartner> findByApprovalStatusIgnoreCaseOrderByIdDesc(
            String approvalStatus
    );

    // Find approved, active and online delivery partners.
    List<DeliveryPartner> findByApprovalStatusIgnoreCaseAndActiveTrueAndAvailableTrue(
            String approvalStatus
    );
}
