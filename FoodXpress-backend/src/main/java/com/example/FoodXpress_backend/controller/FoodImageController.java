
package com.example.FoodXpress_backend.controller;

import com.example.FoodXpress_backend.service.LocalFileStorageService;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestController
@RequestMapping("/api/restaurant-owner/food-items")
public class FoodImageController {

    private final LocalFileStorageService fileStorageService;

    public FoodImageController(
            LocalFileStorageService fileStorageService) {
        this.fileStorageService = fileStorageService;
    }

    @PostMapping(
            value = "/upload-image",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    public ResponseEntity<Map<String, String>> uploadImage(
            Authentication authentication,
            @RequestParam("image") MultipartFile image
    ) {

        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication.getPrincipal() == null) {

            throw new AccessDeniedException(
                    "Please log in again."
            );
        }

        if (image == null || image.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Please select an image."
            );
        }

        try {

            String imageUrl =
                    fileStorageService.saveFoodImage(image);

            return ResponseEntity.ok(
                    Map.of("imageUrl", imageUrl)
            );

        } catch (IllegalArgumentException ex) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    ex.getMessage()
            );
        }
    }
}
