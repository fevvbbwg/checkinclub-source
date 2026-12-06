package com.checkinclub.checkinclub_back.scheduler;

import com.checkinclub.checkinclub_back.domain.personal.calendar.enums.CalendarConnectionStatus;
import com.checkinclub.checkinclub_back.domain.personal.calendar.service.*;
import com.checkinclub.checkinclub_back.infra.google.*;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.*;
import org.mockito.junit.jupiter.MockitoExtension;
import java.time.Instant;
import java.util.List;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CalendarExportSchedulerTest {
    @Mock CalendarScheduleService schedules;
    @Mock CalendarPersistenceService persistence;
    @Mock GoogleOAuthClient oauth;
    @Mock GoogleCalendarClient calendar;
    CalendarExportScheduler worker;
    CalendarCredentials credentials = new CalendarCredentials(1L, "v1", "v1", "dummy", true, true,
            "app-calendar", CalendarConnectionStatus.ACTIVE, null);
    CalendarScheduleService.ExportJob job = new CalendarScheduleService.ExportJob(5L, 1L, "v1", null,
            "cic12345", "Action", Instant.now().plusSeconds(3600), Instant.now().plusSeconds(5400), true, 1, "lease", null);

    @BeforeEach void setup() { worker = new CalendarExportScheduler(schedules, persistence, oauth, calendar); }

    @Test void exportsOnlyToAppCalendarAndRecordsSuccess() {
        when(persistence.claimExport(1L)).thenReturn(credentials);
        when(oauth.refreshAccessToken("dummy")).thenReturn(new GoogleOAuthClient.GoogleTokenResponse("access", 3600L, null, "Bearer", null));
        when(calendar.getBusyIntervals("access", job.start(), job.end())).thenReturn(List.of());
        worker.export(job);
        verify(calendar).upsertEvent("access", "app-calendar", job.eventId(), "Action", job.start(), job.end(), 5L, null);
        verify(schedules).complete(job, "app-calendar", null, false);
        verify(persistence).releaseExport(credentials);
    }

    @Test void reconnectDoesNotExportOldJobToNewAccount() {
        when(persistence.claimExport(1L)).thenReturn(new CalendarCredentials(1L, "v2", "v2", "new", true, true,
                "new-calendar", CalendarConnectionStatus.ACTIVE, null));
        worker.export(job);
        verifyNoInteractions(oauth, calendar);
        verify(schedules).complete(eq(job), isNull(), anyString(), eq(true));
    }

    @Test void networkFailureKeepsJobAvailableForRetry() {
        when(persistence.claimExport(1L)).thenReturn(credentials);
        when(oauth.refreshAccessToken("dummy")).thenThrow(new IllegalStateException("timeout"));
        worker.export(job);
        verify(schedules).complete(eq(job), isNull(), anyString(), eq(false));
        verify(persistence).releaseExport(credentials);
    }
}
