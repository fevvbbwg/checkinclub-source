package com.checkinclub.checkinclub_back.domain.personal.calendar.service;

import com.checkinclub.checkinclub_back.domain.personal.calendar.enums.CalendarConnectionStatus;
import com.checkinclub.checkinclub_back.domain.personal.calendar.repository.CalendarConnectionRepository;
import com.checkinclub.checkinclub_back.infra.google.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;
import java.time.*;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class CalendarSyncService {
    private final CalendarConnectionRepository connectionRepository;
    private final GoogleOAuthClient googleOAuthClient;
    private final GoogleCalendarClient googleCalendarClient;
    private final CalendarSummarizer calendarSummarizer;
    private final CalendarPersistenceService persistenceService;

    public CalendarSummary synchronize(Long userId, boolean bypassRateLimit) {
        CalendarCredentials credentials = persistenceService.beginSync(userId, bypassRateLimit);
        try {
            return synchronizeWithAccessToken(credentials,
                    googleOAuthClient.refreshAccessToken(credentials.refreshToken()).accessToken());
        } catch (GoogleOAuthClient.GoogleOAuthException e) {
            if (e.isInvalidGrant()) {
                persistenceService.markRevokedAndNotify(credentials);
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Google 캘린더를 다시 연결해주세요.");
            }
            persistenceService.markError(credentials);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Google 토큰 갱신에 실패했습니다.", e);
        } catch (RuntimeException e) {
            persistenceService.markError(credentials);
            if (e instanceof ResponseStatusException response) throw response;
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Google 캘린더 동기화에 실패했습니다.", e);
        }
    }

    public CalendarSummary synchronizeWithAccessToken(CalendarCredentials credentials, String accessToken) {
        LocalDate startDate = LocalDate.now(CalendarSummarizer.SEOUL);
        List<String> calendars = credentials.appCalendarId() == null
                ? List.of("primary") : List.of("primary", credentials.appCalendarId());
        List<BusyInterval> busy = googleCalendarClient.getBusyIntervals(accessToken,
                startDate.atStartOfDay(CalendarSummarizer.SEOUL).toInstant(),
                startDate.plusDays(CalendarSummarizer.RANGE_DAYS).atStartOfDay(CalendarSummarizer.SEOUL).toInstant(),
                calendars);
        CalendarSummary summary = calendarSummarizer.summarize(busy, startDate,
                LocalDateTime.now(CalendarSummarizer.SEOUL));
        persistenceService.saveSuccessfulSync(credentials, summary);
        if (!TransactionSynchronizationManager.isActualTransactionActive()) {
            persistenceService.mirrorSummary(credentials.userId(), summary.toContextMap());
        }
        return summary;
    }

    public void refreshForPromptIfStale(Long userId) {
        persistenceService.readCredentials(userId)
                .filter(c -> c.status() != CalendarConnectionStatus.REVOKED)
                .filter(c -> c.lastSyncedAt() == null || c.lastSyncedAt()
                        .isBefore(LocalDateTime.now(CalendarSummarizer.SEOUL).minusHours(24)))
                .ifPresent(c -> {
                    try { synchronize(userId, true); }
                    catch (RuntimeException e) { log.warn("캘린더 최신화 실패 | userId={}, type={}", userId, e.getClass().getSimpleName()); }
                });
    }

    public Map<String, Object> getPromptData(Long userId) {
        Map<String, Object> summary = persistenceService.readSummary(userId);
        return summary.isEmpty() ? Map.of() : Map.of("calendar", summary);
    }

    public List<Long> findSynchronizableUserIds() {
        return connectionRepository.findUserIdsByStatusIn(
                EnumSet.of(CalendarConnectionStatus.ACTIVE, CalendarConnectionStatus.ERROR));
    }
}
