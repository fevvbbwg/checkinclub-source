package com.checkinclub.checkinclub_back.domain.personal.calendar.service;

import com.checkinclub.checkinclub_back.domain.personal.calendar.entity.CalendarConnection;
import com.checkinclub.checkinclub_back.domain.personal.calendar.enums.CalendarConnectionStatus;
import com.checkinclub.checkinclub_back.domain.personal.calendar.repository.CalendarConnectionRepository;
import com.checkinclub.checkinclub_back.infra.google.GoogleCalendarClient;
import com.checkinclub.checkinclub_back.infra.google.GoogleOAuthClient;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CalendarSyncServiceTest {

    @Mock
    private CalendarConnectionRepository connectionRepository;
    @Mock
    private GoogleOAuthClient googleOAuthClient;
    @Mock
    private GoogleCalendarClient googleCalendarClient;
    @Mock
    private CalendarSummarizer calendarSummarizer;
    @Mock
    private CalendarPersistenceService persistenceService;

    private CalendarSyncService calendarSyncService;
    private final CalendarCredentials credentials = new CalendarCredentials(1L, "version", "account", "dummy-refresh-token",
            false, false, null, CalendarConnectionStatus.ACTIVE, null);

    @BeforeEach
    void setUp() {
        calendarSyncService = new CalendarSyncService(
                connectionRepository,
                googleOAuthClient,
                googleCalendarClient,
                calendarSummarizer,
                persistenceService
        );
        when(persistenceService.beginSync(1L, true)).thenReturn(credentials);
    }

    @Test
    void invalidGrantPersistsRevokedStateAndRequestsReconnect() {
        when(googleOAuthClient.refreshAccessToken(anyString()))
                .thenThrow(new GoogleOAuthClient.GoogleOAuthException("invalid grant", true));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> calendarSyncService.synchronize(1L, true)
        );

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verify(persistenceService).markRevokedAndNotify(credentials);
        verify(persistenceService, never()).markError(any());
    }

    @Test
    void otherTokenFailurePersistsErrorState() {
        when(googleOAuthClient.refreshAccessToken(anyString()))
                .thenThrow(new GoogleOAuthClient.GoogleOAuthException("temporary failure", false));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> calendarSyncService.synchronize(1L, true)
        );

        assertEquals(HttpStatus.BAD_GATEWAY, exception.getStatusCode());
        verify(persistenceService).markError(credentials);
        verify(persistenceService, never()).markRevokedAndNotify(any());
    }

    @Test
    void calendarFailureDoesNotOverwriteStoredSummary() {
        when(googleOAuthClient.refreshAccessToken(anyString()))
                .thenReturn(new GoogleOAuthClient.GoogleTokenResponse("access", 3600L, null, "Bearer", null));
        when(googleCalendarClient.getBusyIntervals(anyString(), any(), any(), anyList()))
                .thenThrow(new IllegalStateException("Google calendar internalError"));
        assertThrows(ResponseStatusException.class, () -> calendarSyncService.synchronize(1L, true));
        verify(persistenceService).markError(credentials);
        verify(persistenceService, never()).saveSuccessfulSync(any(), any());
    }
}
