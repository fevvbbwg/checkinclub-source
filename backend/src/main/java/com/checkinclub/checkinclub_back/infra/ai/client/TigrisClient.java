package com.checkinclub.checkinclub_back.infra.ai.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.reactive.function.client.WebClientResponseException;

import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * 티그리스 AI+ 게이트웨이의 ChatGPT 대화 호출부 (AI-API v0.6).
 * max_tokens는 보내지 않는다. Groq 무료 티어의 분당 한도 때문에 둔 상한이라 여기엔 필요 없고, JSON이 잘리는 원인이 된다.
 */
@Component
@Slf4j
public class TigrisClient {

    private static final String CHAT_PATH = "/ai/chatgpt/completions";

    @Value("${tigris.api.key:}")
    private String apiKey;
    @Value("${tigris.api.url:https://ai.tigrison.com/gateway/api-legacy}")
    private String apiUrl;
    @Value("${tigris.api.model:gpt-6-sol}")
    private String model;

    private final WebClient webClient = WebClient.create();
    private final ObjectMapper objectMapper = new ObjectMapper();

    public boolean isConfigured() {
        return !apiKey.isBlank();
    }

    public String chat(String prompt, double temperature) throws Exception {
        return send(prompt, temperature, false);
    }

    // 가이드에 response_format 보장이 없으므로 응답이 JSON인지 직접 확인한다
    public String chatJson(String prompt, double temperature) throws Exception {
        String text = send(prompt, temperature, true);
        if (!objectMapper.readTree(text).isContainerNode()) {
            throw new IllegalStateException("JSON 응답이 아님");
        }
        return text;
    }

    private String send(String prompt, double temperature, boolean jsonMode) throws Exception {
        Map<String, Object> requestBody = new HashMap<>();
        requestBody.put("model", model);
        requestBody.put("stream", false);
        requestBody.put("messages", List.of(Map.of("role", "user", "content", prompt)));
        requestBody.put("temperature", temperature);
        if (jsonMode) {
            requestBody.put("response_format", Map.of("type", "json_object"));
        }

        String response;
        try {
            response = webClient.post()
                    .uri(apiUrl + CHAT_PATH)
                    .header("Content-Type", "application/json")
                    .header("x-api-key", apiKey)
                    .bodyValue(requestBody)
                    .retrieve()
                    .bodyToMono(String.class)
                    .timeout(Duration.ofSeconds(60))
                    .block();
        } catch (WebClientResponseException e) {
            throw new IllegalStateException(e.getStatusCode() + " " + describeError(e.getResponseBodyAsString()));
        }

        JsonNode root = objectMapper.readTree(response);
        if (root.hasNonNull("error")) {
            throw new IllegalStateException(describeError(root));
        }

        String text = GroqClient.clean(root.path("choices").path(0).path("message").path("content").asText());
        if (text.isBlank()) {
            throw new IllegalStateException("빈 응답");
        }
        return text;
    }

    private String describeError(String body) {
        try {
            return describeError(objectMapper.readTree(body));
        } catch (Exception e) {
            return "JSON 이외의 오류 응답";
        }
    }

    // 게이트웨이 오류 형식: {"code", "error", "request_id"}
    private String describeError(JsonNode error) {
        return error.path("code").asText("PLATFORM_ERROR") + ": " + error.path("error").asText("요청 실패")
                + " (request_id: " + error.path("request_id").asText("-") + ")";
    }
}
