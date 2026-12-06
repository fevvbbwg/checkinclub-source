package com.checkinclub.checkinclub_back.domain.personal.calendar.dto;

import com.checkinclub.checkinclub_back.domain.personal.calendar.entity.CalendarSchedule;
import com.checkinclub.checkinclub_back.domain.personal.calendar.enums.CalendarScheduleStatus;
import java.time.Instant;

public record CalendarScheduleResponse(Long scheduleId, Long actionId, String title,
        Instant startsAt, Instant endsAt, String timeZone, CalendarScheduleStatus status, String lastError) {
    public static CalendarScheduleResponse from(CalendarSchedule schedule) {
        return new CalendarScheduleResponse(schedule.getId(), schedule.getAction().getId(),
                schedule.getAction().getTitle(), schedule.getStartsAt(), schedule.getEndsAt(),
                "Asia/Seoul", schedule.getStatus(), schedule.getLastError());
    }
}
