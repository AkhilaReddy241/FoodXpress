
package com.example.FoodXpress_backend.service;

import com.cloudinary.Cloudinary;
import com.cloudinary.utils.ObjectUtils;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class LocalFileStorageService {

    @Value("${foodxpress.upload-dir:uploads}")
    private String uploadDirectory;

    @Value("${cloudinary.cloud-name:}")
    private String cloudinaryCloudName;

    @Value("${cloudinary.api-key:}")
    private String cloudinaryApiKey;

    @Value("${cloudinary.api-secret:}")
    private String cloudinaryApiSecret;

    private static final long MAX_FILE_SIZE = 10 * 1024 * 1024;

    private static final Set<String> ALLOWED_FSSAI_TYPES = Set.of(
            "application/pdf",
            "image/jpeg",
            "image/png"
    );

    private static final Set<String> ALLOWED_RESTAURANT_IMAGE_TYPES = Set.of(
            "image/jpeg",
            "image/png",
            "image/webp"
    );

    // ==========================================
    // SAVE FSSAI DOCUMENT - PRIVATE LOCAL STORAGE
    // ==========================================

    public String saveFssaiDocument(MultipartFile file) {

        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException(
                    "Please upload your FSSAI license document."
            );
        }

        if (file.getSize() > MAX_FILE_SIZE) {
            throw new IllegalArgumentException(
                    "FSSAI document must not exceed 10 MB."
            );
        }

        String contentType = file.getContentType();

        if (contentType == null ||
                !ALLOWED_FSSAI_TYPES.contains(contentType.toLowerCase())) {
            throw new IllegalArgumentException(
                    "Only PDF, JPG, JPEG and PNG files are allowed for FSSAI."
            );
        }

        String extension = getExtensionFromContentType(contentType);
        String filename = UUID.randomUUID() + extension;

        try {
            Path directory = Paths.get(
                    uploadDirectory,
                    "private",
                    "fssai"
            ).toAbsolutePath().normalize();

            Files.createDirectories(directory);

            Path destination = directory.resolve(filename).normalize();

            if (!destination.startsWith(directory)) {
                throw new IllegalArgumentException(
                        "Invalid document filename."
                );
            }

            Files.copy(file.getInputStream(), destination);

            return filename;

        } catch (IOException ex) {
            throw new IllegalArgumentException(
                    "Unable to save FSSAI document.", ex
            );
        }
    }

    // ==========================================
    // LOAD FSSAI DOCUMENT - PRIVATE LOCAL STORAGE
    // ==========================================

    public Resource loadFssaiDocument(String filename) {

        if (filename == null || filename.isBlank()) {
            throw new IllegalArgumentException(
                    "FSSAI document is not available."
            );
        }

        if (!filename.matches(
                "[a-fA-F0-9-]{36}\\.(pdf|jpg|png)")) {

            throw new IllegalArgumentException(
                    "Invalid FSSAI document filename."
            );
        }

        try {
            Path directory = Paths.get(
                    uploadDirectory,
                    "private",
                    "fssai"
            ).toAbsolutePath().normalize();

            Path filePath = directory.resolve(filename).normalize();

            if (!filePath.startsWith(directory)
                    || !Files.isRegularFile(filePath)) {

                throw new IllegalArgumentException(
                        "FSSAI document was not found."
                );
            }

            Resource resource = new UrlResource(filePath.toUri());

            if (!resource.exists() || !resource.isReadable()) {
                throw new IllegalArgumentException(
                        "FSSAI document cannot be read."
                );
            }

            return resource;

        } catch (IOException ex) {
            throw new IllegalArgumentException(
                    "Unable to retrieve FSSAI document.", ex
            );
        }
    }

    // ==========================================
    // SAVE FOOD IMAGE - CLOUDINARY
    // ==========================================

    public String saveFoodImage(MultipartFile file) {

        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException(
                    "Please upload a food image."
            );
        }

        if (file.getSize() > MAX_FILE_SIZE) {
            throw new IllegalArgumentException(
                    "Food image must not exceed 10 MB."
            );
        }

        String contentType = file.getContentType();

        if (contentType == null ||
                !ALLOWED_RESTAURANT_IMAGE_TYPES.contains(
                        contentType.toLowerCase()
                )) {

            throw new IllegalArgumentException(
                    "Food image must be JPG, PNG or WEBP."
            );
        }

        if (cloudinaryCloudName.isBlank()
                || cloudinaryApiKey.isBlank()
                || cloudinaryApiSecret.isBlank()) {

            throw new IllegalStateException(
                    "Cloudinary configuration is missing. "
                            + "Please configure Cloudinary environment variables."
            );
        }

        try {

            Cloudinary cloudinary = new Cloudinary(
                    ObjectUtils.asMap(
                            "cloud_name", cloudinaryCloudName,
                            "api_key", cloudinaryApiKey,
                            "api_secret", cloudinaryApiSecret,
                            "secure", true
                    )
            );

            Map<?, ?> uploadResult = cloudinary.uploader().upload(
                    file.getBytes(),
                    ObjectUtils.asMap(
                            "folder", "foodxpress/food-items",
                            "resource_type", "image"
                    )
            );

            Object secureUrl = uploadResult.get("secure_url");

            if (secureUrl == null || secureUrl.toString().isBlank()) {
                throw new IllegalStateException(
                        "Cloudinary did not return an image URL."
                );
            }

            return secureUrl.toString();

        } catch (Exception ex) {

            throw new IllegalArgumentException(
                    "Unable to upload food image to Cloudinary: "
                            + ex.getMessage(),
                    ex
            );
        }
    }

    // ==========================================
    // SAVE RESTAURANT PHOTO - CLOUDINARY
    // ==========================================

    public String saveRestaurantImage(MultipartFile file) {

        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException(
                    "Please upload a restaurant photo."
            );
        }

        if (file.getSize() > MAX_FILE_SIZE) {
            throw new IllegalArgumentException(
                    "Restaurant photo must not exceed 10 MB."
            );
        }

        String contentType = file.getContentType();

        if (contentType == null ||
                !ALLOWED_RESTAURANT_IMAGE_TYPES.contains(
                        contentType.toLowerCase()
                )) {

            throw new IllegalArgumentException(
                    "Restaurant photo must be JPG, JPEG, PNG or WEBP."
            );
        }

        if (cloudinaryCloudName.isBlank()
                || cloudinaryApiKey.isBlank()
                || cloudinaryApiSecret.isBlank()) {

            throw new IllegalStateException(
                    "Cloudinary configuration is missing. "
                            + "Please configure Cloudinary environment variables."
            );
        }

        try {

            Cloudinary cloudinary = new Cloudinary(
                    ObjectUtils.asMap(
                            "cloud_name", cloudinaryCloudName,
                            "api_key", cloudinaryApiKey,
                            "api_secret", cloudinaryApiSecret,
                            "secure", true
                    )
            );

            Map<?, ?> uploadResult = cloudinary.uploader().upload(
                    file.getBytes(),
                    ObjectUtils.asMap(
                            "folder", "foodxpress/restaurants",
                            "resource_type", "image"
                    )
            );

            Object secureUrl = uploadResult.get("secure_url");

            if (secureUrl == null || secureUrl.toString().isBlank()) {
                throw new IllegalStateException(
                        "Cloudinary did not return an image URL."
                );
            }

            return secureUrl.toString();

        } catch (Exception ex) {

            throw new IllegalArgumentException(
                    "Unable to upload restaurant photo to Cloudinary: "
                            + ex.getMessage(),
                    ex
            );
        }
    }

    // ==========================================
    // GET SAFE FILE EXTENSION
    // ==========================================

    private String getExtensionFromContentType(String contentType) {

        return switch (contentType.toLowerCase()) {
            case "application/pdf" -> ".pdf";
            case "image/jpeg" -> ".jpg";
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            default -> throw new IllegalArgumentException(
                    "Unsupported file type."
            );
        };
    }
}
