package com.checkinclub.checkinclub_back.domain.personal.calendar.dto;

import com.checkinclub.checkinclub_back.domain.personal.calendar.enums.CalendarConnectionStatus;

import java.time.LocalDateTime;

public record CalendarStatusResponse(
        boolean connected,
        String provider,
        String googleEmail,
        CalendarConnectionStatus status,
        LocalDateTime lastSyncedAt,
        boolean writeGranted,
        boolean autoRegisterEnabled
) {
    public static CalendarStatusResponse disconnected() {
        return new CalendarStatusResponse(false, null, null, null, null, false, false);
    }
}
