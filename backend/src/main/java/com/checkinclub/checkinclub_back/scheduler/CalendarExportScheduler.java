package com.checkinclub.checkinclub_back.scheduler;

import com.checkinclub.checkinclub_back.domain.personal.calendar.service.*;
import com.checkinclub.checkinclub_back.infra.google.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;

@Component
@RequiredArgsConstructor
@Slf4j
public class CalendarExportScheduler {
    private final CalendarScheduleService scheduleService;
    private final CalendarPersistenceService persistenceService;
    private final GoogleOAuthClient oauthClient;
    private final GoogleCalendarClient calendarClient;

    @Scheduled(fixedDelayString = "${google.calendar.export-delay-ms:30000}", initialDelay = 30000)
    public void exportPendingSchedules() {
        for (Long id : scheduleService.readyIds()) {
            try { scheduleService.claim(id).ifPresent(this::export); }
            catch (RuntimeException e) { log.warn("캘린더 작업 처리 실패 | scheduleId={}, type={}", id, e.getClass().getSimpleName()); }
        }
    }

    @Scheduled(cron = "0 40 23 * * *", zone = "Asia/Seoul")
    public void markMissedToday() {
        int count = scheduleService.markMissed(LocalDate.now(CalendarSummarizer.SEOUL));
        if (count > 0) log.info("놓친 캘린더 일정 {}건 표시 요청", count);
    }

    public void export(CalendarScheduleService.ExportJob job) {
        CalendarCredentials credentials = null;
        String calendarId = job.calendarId();
        try {
            credentials = persistenceService.claimExport(job.userId());
            if (!credentials.accountVersion().equals(job.accountVersion())) {
                scheduleService.complete(job, calendarId, "계정 연결이 변경되었습니다. 일정을 다시 확정해주세요.", true);
                return;
            }
            String accessToken = oauthClient.refreshAccessToken(credentials.refreshToken()).accessToken();
            if (calendarId == null) calendarId = credentials.appCalendarId();
            if (!job.desiredPresent()) {
                if (calendarId != null) calendarClient.deleteEvent(accessToken, calendarId, job.eventId());
            } else {
                // 결과 표시(완료·놓침)만 바꾸는 갱신은 이미 지난 자리라 겹침을 다시 보지 않는다
                boolean conflict = job.colorId() == null && (scheduleService.hasInternalConflict(job)
                        || calendarClient.getBusyIntervals(accessToken, job.start(), job.end()).stream()
                        .anyMatch(b -> b.start().isBefore(job.end()) && b.end().isAfter(job.start())));
                if (conflict) {
                    scheduleService.complete(job, calendarId, "Google 개인 일정과 겹칩니다. 실행 시간을 다시 설계해주세요.", false);
                    return;
                }
                if (calendarId == null) {
                    persistenceService.beginAppCalendarCreation(credentials);
                    calendarId = calendarClient.createAppCalendar(accessToken);
                    persistenceService.saveAppCalendar(credentials, calendarId);
                }
                scheduleService.bindCalendar(job, calendarId);
                calendarClient.upsertEvent(accessToken, calendarId, job.eventId(),
                        job.title(), job.start(), job.end(), job.id(), job.colorId());
            }
            scheduleService.complete(job, calendarId, null, false);
        } catch (GoogleOAuthClient.GoogleOAuthException e) {
            if (credentials != null && e.isInvalidGrant()) persistenceService.markRevokedAndNotify(credentials);
            scheduleService.complete(job, calendarId, "Google 인증 실패. 캘린더 연결을 확인해주세요.", false);
        } catch (ResponseStatusException e) {
            scheduleService.complete(job, calendarId, e.getReason(), false);
        } catch (RuntimeException e) {
            log.warn("Google 일정 등록 실패 | scheduleId={}, type={}, error={}", job.id(), e.getClass().getSimpleName(), e.getMessage());
            scheduleService.complete(job, calendarId, "Google 일정 처리 실패. 재시도하거나 연결 상태를 확인해주세요.", false);
        } finally {
            if (credentials != null) persistenceService.releaseExport(credentials);
        }
    }
}
