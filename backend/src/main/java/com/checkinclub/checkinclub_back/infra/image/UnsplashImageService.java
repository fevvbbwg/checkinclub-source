package com.checkinclub.checkinclub_back.infra.image;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;

@Service
@Slf4j
public class UnsplashImageService {

    @Value("${unsplash.access-key:}")
    private String accessKey;

    private static final String UNSPLASH_API_URL = "https://api.unsplash.com";
    private static final String FALLBACK_IMAGE_URL = "https://images.unsplash.com/photo-1571902943202-507ec2618e8f?w=800";

    private final WebClient webClient = WebClient.create(UNSPLASH_API_URL);
    private final ObjectMapper objectMapper = new ObjectMapper();

    public String fetchImageByKeyword(String keyword) {
        if (accessKey == null || accessKey.isBlank()) {
            log.warn("Unsplash access key가 설정되지 않았습니다. 기본 이미지를 사용합니다.");
            return FALLBACK_IMAGE_URL;
        }

        try {
            String response = webClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/search/photos")
                            .queryParam("query", keyword)
                            .queryParam("per_page", 1)
                            .queryParam("orientation", "landscape")
                            .build())
                    .header("Authorization", "Client-ID " + accessKey)
                    .retrieve()
                    .bodyToMono(String.class)
                    .block();

            JsonNode root = objectMapper.readTree(response);
            JsonNode results = root.path("results");

            if (results.isArray() && results.size() > 0) {
                String imageUrl = results.get(0).path("urls").path("regular").asText();
                if (!imageUrl.isBlank()) {
                    log.info("Unsplash 이미지 검색 성공 - keyword: {}", keyword);
                    return imageUrl;
                }
            }

            log.warn("Unsplash 검색 결과 없음 - keyword: {}. 기본 이미지 사용", keyword);
            return FALLBACK_IMAGE_URL;

        } catch (Exception e) {
            log.error("Unsplash 이미지 검색 실패 - keyword: {}, error: {}", keyword, e.getMessage());
            return FALLBACK_IMAGE_URL;
        }
    }
}
