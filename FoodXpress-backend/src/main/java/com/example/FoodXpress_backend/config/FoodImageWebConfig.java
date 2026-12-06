package com.example.FoodXpress_backend.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.nio.file.Path;

@Configuration
public class FoodImageWebConfig implements WebMvcConfigurer {

    @Value("${foodxpress.upload-dir:uploads}")
    private String uploadDirectory;

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {

        Path uploadPath = Path.of(uploadDirectory)
                .toAbsolutePath()
                .normalize();

        // Existing food images - preserved
        Path foodImageDirectory = uploadPath.resolve("food-images");

        String foodImageLocation =
                foodImageDirectory.toUri().toString();

        if (!foodImageLocation.endsWith("/")) {
            foodImageLocation += "/";
        }

        registry.addResourceHandler("/uploads/food-images/**")
                .addResourceLocations(foodImageLocation);

        // Restaurant photos - new public mapping
        Path restaurantImageDirectory =
                uploadPath.resolve("restaurants");

        String restaurantImageLocation =
                restaurantImageDirectory.toUri().toString();

        if (!restaurantImageLocation.endsWith("/")) {
            restaurantImageLocation += "/";
        }

        registry.addResourceHandler("/uploads/restaurants/**")
                .addResourceLocations(restaurantImageLocation);
    }
}