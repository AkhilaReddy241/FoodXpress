
package com.example.FoodXpress_backend.service;

import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

@Service
public class OpenRouterService {

    private static final Logger log =
            LoggerFactory.getLogger(OpenRouterService.class);

    private final RestClient restClient;
    private final String apiKey;
    private final String model;

    private static final String INSTRUCTIONS = """
            You are the official AI customer support assistant
            for Food Xpress, an online food ordering platform.

            Answer questions about:
            - Food Xpress services and features.
            - Restaurants and food menus.
            - Food ordering and cart operations.
            - Coupons and discounts.
            - Payments and delivery.
            - Customer accounts and addresses.
            - Order tracking and general customer support.

            Use simple, friendly and clear language.
            Give step-by-step instructions when appropriate.

            Important limitations:
            - You do not have live access to customer orders.
            - You cannot access the Food Xpress database.
            - Never invent restaurant details, prices,
              order statuses, refunds or delivery information.
            - If a question requires account-specific information,
              direct the customer to My Orders or Food Xpress support.
            """;

    public OpenRouterService(
            @Value("${openrouter.api.key:}") String apiKey,
            @Value("${openrouter.api.model:openrouter/free}") String model) {

        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.model = model;

        this.restClient = RestClient.builder()
                .baseUrl("https://openrouter.ai/api/v1")
                .build();
    }

    public String generateReply(String userMessage) {

        if (apiKey.isBlank()) {
            throw new IllegalStateException(
                    "OpenRouter API key is missing. Check your application configuration."
            );
        }

        if (userMessage == null || userMessage.isBlank()) {
            throw new IllegalStateException(
                    "Please enter a message."
            );
        }

       Map<String, Object> requestBody = Map.of(
        "model", model,
        "messages", List.of(
                Map.of(
                        "role", "system",
                        "content", INSTRUCTIONS
                ),
                Map.of(
                        "role", "user",
                        "content", userMessage.trim()
                )
        ),
        "max_tokens", 2000,
        "reasoning", Map.of(
                "effort", "low"
        )
);

        try {

            Map<?, ?> response = restClient.post()
                    .uri("/chat/completions")
                    .header("Authorization", "Bearer " + apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(requestBody)
                    .retrieve()
                    .body(Map.class);

            if (response == null) {
                throw new IllegalStateException(
                        "OpenRouter returned an empty response."
                );
            }

            Object choicesObject = response.get("choices");

            if (!(choicesObject instanceof List<?> choices)
                    || choices.isEmpty()) {

                log.error("OpenRouter returned an unexpected response: {}", response);

                throw new IllegalStateException(
                        "The AI service did not return an answer. Please try again."
                );
            }

            Object firstChoice = choices.get(0);

            if (!(firstChoice instanceof Map<?, ?> choice)) {
                throw new IllegalStateException(
                        "Invalid AI response format."
                );
            }

            Object messageObject = choice.get("message");

            if (!(messageObject instanceof Map<?, ?> message)) {
                throw new IllegalStateException(
                        "AI response does not contain a message."
                );
            }

            Object content = message.get("content");

            if (content == null || content.toString().isBlank()) {

                log.error("OpenRouter returned an empty message: {}", response);

                throw new IllegalStateException(
                        "The AI service returned an empty answer."
                );
            }

            return content.toString().trim();

        } catch (RestClientResponseException ex) {

            

            throw new IllegalStateException(
                    "OpenRouter request failed with HTTP "
                            + ex.getStatusCode().value()
                            + ". Check the backend terminal for details."
            );

        } catch (ResourceAccessException ex) {

            log.error("Could not connect to OpenRouter.", ex);

            throw new IllegalStateException(
                    "Could not connect to OpenRouter. Check your internet connection."
            );

        } catch (IllegalStateException ex) {
            throw ex;

        } catch (Exception ex) {

            log.error("Unexpected chatbot error.", ex);

            throw new IllegalStateException(
                    "An unexpected error occurred while generating the answer."
            );
        }
    }
}
