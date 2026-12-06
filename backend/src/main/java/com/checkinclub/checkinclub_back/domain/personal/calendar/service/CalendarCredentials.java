package com.checkinclub.checkinclub_back.domain.personal.calendar.service;

import com.checkinclub.checkinclub_back.domain.personal.calendar.entity.CalendarConnection;
import com.checkinclub.checkinclub_back.domain.personal.calendar.enums.CalendarConnectionStatus;
import java.time.LocalDateTime;

public record CalendarCredentials(Long userId, String version, String accountVersion, String refreshToken,
        boolean writeGranted, boolean autoRegisterEnabled, String appCalendarId,
        CalendarConnectionStatus status, LocalDateTime lastSyncedAt) {
    public static CalendarCredentials from(CalendarConnection connection) {
        return new CalendarCredentials(connection.getUser().getId(), connection.getConnectionVersion(), connection.getAccountVersion(),
                connection.getRefreshToken(), connection.isWriteGranted(), connection.isAutoRegisterEnabled(),
                connection.getAppCalendarId(), connection.getStatus(), connection.getLastSyncedAt());
    }
    @Override
    public String toString() { return "CalendarCredentials[userId=" + userId + "]"; }
}
