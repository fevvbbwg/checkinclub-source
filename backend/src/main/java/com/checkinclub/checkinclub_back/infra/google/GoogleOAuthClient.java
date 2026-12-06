package com.checkinclub.checkinclub_back.infra.google;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.databind.JsonNode;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.reactive.function.BodyInserters;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.reactive.function.client.WebClientResponseException;
import org.springframework.web.util.UriComponentsBuilder;

import java.time.Duration;
import java.util.Arrays;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Component
@RequiredArgsConstructor
@Transactional(propagation = Propagation.NOT_SUPPORTED)
public class GoogleOAuthClient {

    private static final Duration REQUEST_TIMEOUT = Duration.ofSeconds(3);
    public static final String WRITE_SCOPE = "https://www.googleapis.com/auth/calendar.app.created";
    private static final String SCOPES = String.join(" ",
            "openid",
            "email",
            "https://www.googleapis.com/auth/calendar.events.freebusy"
    );

    private final GoogleCalendarProperties properties;
    private final WebClient webClient = WebClient.builder().build();

    public String buildAuthorizationUrl(String state, String codeChallenge, boolean allowWrites) {
        return UriComponentsBuilder.fromUriString(properties.getAuthorizationUri())
                .queryParam("client_id", properties.getClientId())
                .queryParam("redirect_uri", properties.getRedirectUri())
                .queryParam("response_type", "code")
                .queryParam("scope", allowWrites ? SCOPES + " " + WRITE_SCOPE : SCOPES)
                .queryParam("access_type", "offline")
                .queryParam("prompt", "consent")
                .queryParam("include_granted_scopes", "true")
                .queryParam("state", state)
                .queryParam("code_challenge", codeChallenge)
                .queryParam("code_challenge_method", "S256")
                .build()
                .encode()
                .toUriString();
    }

    public GoogleTokenResponse exchangeCode(String code, String codeVerifier) {
        MultiValueMap<String, String> form = baseTokenForm();
        form.add("code", code);
        form.add("redirect_uri", properties.getRedirectUri());
        form.add("grant_type", "authorization_code");
        form.add("code_verifier", codeVerifier);
        return requestToken(form);
    }

    public GoogleTokenResponse refreshAccessToken(String refreshToken) {
        MultiValueMap<String, String> form = baseTokenForm();
        form.add("refresh_token", refreshToken);
        form.add("grant_type", "refresh_token");
        return requestToken(form);
    }

    public GoogleIdentity fetchIdentity(String accessToken) {
        JsonNode response = webClient.get()
                .uri(properties.getUserInfoUri())
                .headers(headers -> headers.setBearerAuth(accessToken))
                .retrieve()
                .bodyToMono(JsonNode.class)
                .block(REQUEST_TIMEOUT);
        if (response == null || response.path("sub").asText().isBlank()
                || response.path("email").asText().isBlank()) {
            throw new GoogleOAuthException("Google 사용자 식별 정보가 없습니다.", false);
        }
        return new GoogleIdentity(response.path("sub").asText(), response.path("email").asText());
    }

    public void revoke(String refreshToken) {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("token", refreshToken);
        webClient.post()
                .uri(properties.getRevokeUri())
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(BodyInserters.fromFormData(form))
                .retrieve()
                .toBodilessEntity()
                .block(REQUEST_TIMEOUT);
    }

    private MultiValueMap<String, String> baseTokenForm() {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("client_id", properties.getClientId());
        form.add("client_secret", properties.getClientSecret());
        return form;
    }

    private GoogleTokenResponse requestToken(MultiValueMap<String, String> form) {
        try {
            GoogleTokenResponse response = webClient.post()
                    .uri(properties.getTokenUri())
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(BodyInserters.fromFormData(form))
                    .retrieve()
                    .bodyToMono(GoogleTokenResponse.class)
                    .block(REQUEST_TIMEOUT);
            if (response == null || response.accessToken() == null || response.accessToken().isBlank()) {
                throw new GoogleOAuthException("Google 토큰 응답이 비어 있습니다.", false);
            }
            return response;
        } catch (WebClientResponseException e) {
            boolean invalidGrant = e.getResponseBodyAsString().contains("invalid_grant");
            throw new GoogleOAuthException("Google OAuth 토큰 요청에 실패했습니다.", invalidGrant, e);
        }
    }

    public record GoogleTokenResponse(
            @JsonProperty("access_token") String accessToken,
            @JsonProperty("expires_in") Long expiresIn,
            @JsonProperty("refresh_token") String refreshToken,
            @JsonProperty("token_type") String tokenType,
            String scope
    ) {
        public boolean hasScope(String expected) {
            return scope != null && Arrays.asList(scope.split("\\s+")).contains(expected);
        }

        public boolean hasFreeBusyScope() {
            return hasScope("https://www.googleapis.com/auth/calendar.events.freebusy")
                    || hasScope("https://www.googleapis.com/auth/calendar.freebusy")
                    || hasScope("https://www.googleapis.com/auth/calendar.readonly")
                    || hasScope("https://www.googleapis.com/auth/calendar");
        }
    }

    public record GoogleIdentity(String subject, String email) {}

    @Getter
    public static class GoogleOAuthException extends RuntimeException {
        private final boolean invalidGrant;

        public GoogleOAuthException(String message, boolean invalidGrant) {
            super(message);
            this.invalidGrant = invalidGrant;
        }

        public GoogleOAuthException(String message, boolean invalidGrant, Throwable cause) {
            super(message, cause);
            this.invalidGrant = invalidGrant;
        }
    }
}
