package com.checkinclub.checkinclub_back.domain.personal.calendar.service;

import com.checkinclub.checkinclub_back.domain.personal.calendar.entity.*;
import com.checkinclub.checkinclub_back.domain.personal.calendar.enums.CalendarConnectionStatus;
import com.checkinclub.checkinclub_back.domain.personal.calendar.repository.*;
import com.checkinclub.checkinclub_back.domain.personal.notification.enums.NotificationType;
import com.checkinclub.checkinclub_back.domain.personal.notification.service.NotificationCommandService;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.userContext.entity.UserContext;
import com.checkinclub.checkinclub_back.domain.personal.userContext.repository.UserContextRepository;
import com.checkinclub.checkinclub_back.infra.google.GoogleOAuthClient.GoogleIdentity;
import jakarta.persistence.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.time.*;
import java.util.*;

@Service
@RequiredArgsConstructor
@Transactional(propagation = Propagation.REQUIRES_NEW)
public class CalendarPersistenceService {
    private final CalendarConnectionRepository connectionRepository;
    private final CalendarOAuthRequestRepository oauthRequestRepository;
    private final UserContextRepository userContextRepository;
    private final NotificationCommandService notificationCommandService;
    @PersistenceContext
    private EntityManager entityManager;

    public void saveOAuthRequest(CalendarOAuthRequest request) { oauthRequestRepository.save(request); }

    public CalendarOAuthRequest consumeOAuthRequest(String nonce, Long userId) {
        CalendarOAuthRequest request = oauthRequestRepository.findForUpdate(nonce)
                .orElseThrow(() -> error(HttpStatus.BAD_REQUEST, "이미 사용했거나 유효하지 않은 연결 요청입니다."));
        if (!request.getUserId().equals(userId) || !request.getExpiresAt().isAfter(Instant.now())) {
            throw error(HttpStatus.BAD_REQUEST, "만료되었거나 유효하지 않은 연결 요청입니다.");
        }
        oauthRequestRepository.delete(request);
        oauthRequestRepository.flush();
        return request;
    }

    public CalendarCredentials saveConnection(Long userId, GoogleIdentity identity,
                                               String refreshToken, boolean writeGranted) {
        User user = entityManager.find(User.class, userId, LockModeType.PESSIMISTIC_WRITE);
        if (user == null) throw error(HttpStatus.NOT_FOUND, "사용자를 찾을 수 없습니다.");
        CalendarConnection connection = connectionRepository.findForUpdate(userId)
                .orElseGet(() -> CalendarConnection.builder().user(user).build());
        connection.connect(identity.subject(), identity.email(), refreshToken, writeGranted);
        connectionRepository.saveAndFlush(connection);
        return CalendarCredentials.from(connection);
    }

    public Optional<CalendarCredentials> readCredentials(Long userId) {
        return connectionRepository.findByUserId(userId).map(CalendarCredentials::from);
    }

    // 요약 컬럼만 읽는다 — 체크인 경로에서도 불리므로 토큰 복호화에 기대지 않는다
    @SuppressWarnings("unchecked")
    public Map<String, Object> readSummary(Long userId) {
        return connectionRepository.findSummaryByUserId(userId).stream().findFirst()
                .filter(Map.class::isInstance)
                .map(s -> (Map<String, Object>) new HashMap<>((Map<String, Object>) s))
                .orElseGet(Map::of);
    }

    public CalendarCredentials beginSync(Long userId, boolean bypassRateLimit) {
        CalendarConnection connection = requireConnection(userId);
        if (connection.getStatus() == CalendarConnectionStatus.REVOKED) {
            throw error(HttpStatus.UNAUTHORIZED, "Google 캘린더를 다시 연결해주세요.");
        }
        Instant now = Instant.now();
        if (connection.getSyncLeaseUntil() != null && connection.getSyncLeaseUntil().isAfter(now)) {
            throw error(HttpStatus.TOO_MANY_REQUESTS, "캘린더 동기화가 진행 중입니다.");
        }
        if (!bypassRateLimit && connection.getLastSyncAttemptAt() != null
                && connection.getLastSyncAttemptAt().isAfter(now.minusSeconds(300))) {
            throw error(HttpStatus.TOO_MANY_REQUESTS, "수동 동기화는 실패 여부와 관계없이 5분에 한 번 가능합니다.");
        }
        connection.beginSync(now);
        return CalendarCredentials.from(connection);
    }

    public void saveSuccessfulSync(CalendarCredentials credentials, CalendarSummary summary) {
        CalendarConnection connection = requireVersion(credentials);
        connection.setSummary(summary.toContextMap());
        connection.markSynced(summary.syncedAt());
        connection.releaseSync();
    }

    // A prompt caller may hold an uncommitted survey row; mirror only outside that transaction.
    @Transactional(propagation = Propagation.REQUIRED)
    public void mirrorSummary(Long userId, Map<String, Object> summary) {
        userContextRepository.findByUserId(userId).ifPresent(context -> {
            Map<String, Object> data = new HashMap<>(safeContextData(context));
            data.put("calendar", summary);
            context.setAiContextData(data);
        });
    }

    public void markError(CalendarCredentials credentials) {
        connectionRepository.findForUpdate(credentials.userId())
                .filter(c -> c.getConnectionVersion().equals(credentials.version())).ifPresent(c -> {
                    c.markError();
                    c.releaseSync();
                });
    }

    public void markRevokedAndNotify(CalendarCredentials credentials) {
        connectionRepository.findForUpdate(credentials.userId())
                .filter(c -> c.getConnectionVersion().equals(credentials.version()))
                .filter(c -> c.getStatus() != CalendarConnectionStatus.REVOKED).ifPresent(connection -> {
                    connection.markRevoked();
                    connection.releaseSync();
                    notificationCommandService.notify(connection.getUser(), NotificationType.CALENDAR_RECONNECT,
                            "Google 캘린더 재연결이 필요해요", "연결 권한이 만료되었습니다. 다시 연결해주세요.", "/profile/calendar-settings");
                });
    }

    public CalendarCredentials updateSettings(Long userId, boolean enabled) {
        CalendarConnection connection = requireConnection(userId);
        if (enabled && (!connection.isWriteGranted() || connection.getStatus() == CalendarConnectionStatus.REVOKED)) {
            throw error(HttpStatus.CONFLICT, "일정 등록 권한을 허용해 Google 캘린더를 다시 연결해주세요.");
        }
        connection.setAutoRegisterEnabled(enabled);
        return CalendarCredentials.from(connection);
    }

    public CalendarCredentials claimExport(Long userId) {
        CalendarConnection connection = requireConnection(userId);
        if (!connection.isWriteGranted() || !connection.isAutoRegisterEnabled()
                || connection.getStatus() == CalendarConnectionStatus.REVOKED) {
            throw error(HttpStatus.CONFLICT, "캘린더 자동 등록이 활성화되어 있지 않습니다.");
        }
        if (connection.getExportLeaseUntil() != null && connection.getExportLeaseUntil().isAfter(Instant.now())) {
            throw error(HttpStatus.TOO_MANY_REQUESTS, "다른 일정 등록 작업이 진행 중입니다.");
        }
        connection.setExportLeaseUntil(Instant.now().plusSeconds(60));
        return CalendarCredentials.from(connection);
    }

    public void saveAppCalendar(CalendarCredentials credentials, String calendarId) {
        requireVersion(credentials).setAppCalendarId(calendarId);
    }

    public void beginAppCalendarCreation(CalendarCredentials credentials) {
        CalendarConnection connection = requireVersion(credentials);
        if (connection.isCalendarCreationStarted()) {
            throw error(HttpStatus.CONFLICT, "이전 캘린더 생성 결과를 확인할 수 없습니다. Google 연결을 다시 진행해주세요.");
        }
        connection.beginCalendarCreation();
    }

    public void releaseExport(CalendarCredentials credentials) {
        connectionRepository.findForUpdate(credentials.userId())
                .filter(c -> c.getConnectionVersion().equals(credentials.version()))
                .ifPresent(c -> c.setExportLeaseUntil(null));
    }

    public void disconnect(Long userId) {
        connectionRepository.delete(requireConnection(userId));
        userContextRepository.findByUserId(userId).ifPresent(context -> {
            Map<String, Object> data = new HashMap<>(safeContextData(context));
            data.remove("calendar");
            context.setAiContextData(data);
        });
    }

    private CalendarConnection requireVersion(CalendarCredentials credentials) {
        CalendarConnection connection = requireConnection(credentials.userId());
        if (!connection.getConnectionVersion().equals(credentials.version())) {
            throw error(HttpStatus.CONFLICT, "캘린더 계정 연결이 변경되었습니다. 다시 시도해주세요.");
        }
        return connection;
    }

    private CalendarConnection requireConnection(Long userId) {
        return connectionRepository.findForUpdate(userId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "연결된 Google 캘린더가 없습니다."));
    }

    private Map<String, Object> safeContextData(UserContext context) {
        return context.getAiContextData() == null ? Map.of() : context.getAiContextData();
    }
    private ResponseStatusException error(HttpStatus status, String message) {
        return new ResponseStatusException(status, message);
    }
}
