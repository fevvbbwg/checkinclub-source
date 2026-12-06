package com.checkinclub.checkinclub_back.scheduler;

import com.checkinclub.checkinclub_back.domain.personal.calendar.service.CalendarSyncService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
public class CalendarSyncScheduler {

    private final CalendarSyncService calendarSyncService;

    @Scheduled(cron = "0 0 5 * * *", zone = "Asia/Seoul")
    public void synchronizeConnectedCalendars() {
        for (Long userId : calendarSyncService.findSynchronizableUserIds()) {
            try {
                calendarSyncService.synchronize(userId, true);
            } catch (RuntimeException e) {
                log.warn("정기 캘린더 동기화 실패 | userId={}, error={}", userId, e.getMessage());
            }
        }
    }
}
