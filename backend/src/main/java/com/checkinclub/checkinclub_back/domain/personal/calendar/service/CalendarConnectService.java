package com.checkinclub.checkinclub_back.domain.personal.calendar.service;

import com.checkinclub.checkinclub_back.domain.personal.calendar.dto.CalendarStatusResponse;
import com.checkinclub.checkinclub_back.domain.personal.calendar.entity.CalendarOAuthRequest;
import com.checkinclub.checkinclub_back.domain.personal.calendar.enums.CalendarConnectionStatus;
import com.checkinclub.checkinclub_back.domain.personal.calendar.repository.CalendarConnectionRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.global.crypto.EncryptedStringConverter;
import com.checkinclub.checkinclub_back.global.security.JwtTokenProvider;
import com.checkinclub.checkinclub_back.infra.google.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.Instant;
import java.util.Base64;

@Service
@RequiredArgsConstructor
@Slf4j
public class CalendarConnectService {
    private final CalendarConnectionRepository connectionRepository;
    private final UserRepository userRepository;
    private final GoogleCalendarProperties properties;
    private final GoogleOAuthClient googleOAuthClient;
    private final JwtTokenProvider jwtTokenProvider;
    private final CalendarSyncService calendarSyncService;
    private final CalendarPersistenceService persistenceService;
    private final EncryptedStringConverter tokenConverter;

    public String createConnectUrl(Long userId, boolean allowWrites) {
        ensureConfigured();
        if (!userRepository.existsById(userId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "사용자를 찾을 수 없습니다.");
        }
        String state = jwtTokenProvider.createCalendarState(userId);
        byte[] random = new byte[32];
        new SecureRandom().nextBytes(random);
        String verifier = Base64.getUrlEncoder().withoutPadding().encodeToString(random);
        persistenceService.saveOAuthRequest(CalendarOAuthRequest.builder()
                .nonce(jwtTokenProvider.getCalendarStateNonce(state)).userId(userId)
                .codeVerifier(verifier).expiresAt(Instant.now().plusSeconds(600)).allowWrites(allowWrites).build());
        try {
            String challenge = Base64.getUrlEncoder().withoutPadding().encodeToString(
                    MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII)));
            return googleOAuthClient.buildAuthorizationUrl(state, challenge, allowWrites);
        } catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }

    public boolean completeConnection(String code, String state) {
        ensureConfigured();
        Long userId = jwtTokenProvider.getCalendarStateUserId(state);
        CalendarOAuthRequest request = persistenceService.consumeOAuthRequest(
                jwtTokenProvider.getCalendarStateNonce(state), userId);
        GoogleOAuthClient.GoogleTokenResponse token = googleOAuthClient.exchangeCode(code, request.getCodeVerifier());
        if (!token.hasFreeBusyScope() || (request.isAllowWrites() && !token.hasScope(GoogleOAuthClient.WRITE_SCOPE))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "요청한 Google 캘린더 권한을 허용해주세요.");
        }
        if (token.refreshToken() == null || token.refreshToken().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "새 refresh token을 받지 못했습니다. 다시 동의해주세요.");
        }
        CalendarCredentials credentials = persistenceService.saveConnection(userId,
                googleOAuthClient.fetchIdentity(token.accessToken()), token.refreshToken(),
                token.hasScope(GoogleOAuthClient.WRITE_SCOPE));
        try {
            calendarSyncService.synchronizeWithAccessToken(credentials, token.accessToken());
            return true;
        } catch (RuntimeException e) {
            log.warn("캘린더 첫 동기화 실패 | userId={}, type={}", userId, e.getClass().getSimpleName());
            persistenceService.markError(credentials);
            return false;
        }
    }

    @Transactional(readOnly = true)
    public CalendarStatusResponse getStatus(Long userId) {
        return connectionRepository.findByUserId(userId).map(c -> new CalendarStatusResponse(
                c.getStatus() != CalendarConnectionStatus.REVOKED, c.getProvider(), c.getGoogleEmail(),
                c.getStatus(), c.getLastSyncedAt(), c.isWriteGranted(), c.isAutoRegisterEnabled()))
                .orElseGet(CalendarStatusResponse::disconnected);
    }

    public void disconnect(Long userId) {
        CalendarCredentials credentials = persistenceService.readCredentials(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "연결된 캘린더가 없습니다."));
        try { googleOAuthClient.revoke(credentials.refreshToken()); }
        catch (RuntimeException e) { log.warn("Google 연결 해제 실패 | userId={}, type={}", userId, e.getClass().getSimpleName()); }
        persistenceService.disconnect(userId);
    }

    public String getAppRedirectUri() { return properties.getAppRedirectUri(); }

    private void ensureConfigured() {
        if (!properties.isConfigured() || !tokenConverter.isConfigured()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Google OAuth 및 토큰 암호화 환경변수를 설정해주세요.");
        }
    }
}
