package com.checkinclub.checkinclub_back.domain.ai.brain.source;

import com.checkinclub.checkinclub_back.domain.ai.brain.ContextLayer;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextSource;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextTopic;
import com.checkinclub.checkinclub_back.domain.ai.brain.EvidenceLine;
import com.checkinclub.checkinclub_back.domain.personal.calendar.service.CalendarScheduleService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.List;

/** ② 지금 상태 — 오늘 캘린더가 얼마나 찼는지. 일정 제목은 넘기지 않는다 */
@Component
@RequiredArgsConstructor
public class CalendarContextSource implements ContextSource {

    private final CalendarScheduleService calendarScheduleService;

    @Override
    public List<EvidenceLine> collect(Long userId, LocalDate today) {
        long minutes = calendarScheduleService.busyMinutes(userId, today);
        if (minutes <= 0) return List.of();

        String text = String.format("오늘 캘린더 개인 일정 약 %d시간 %d분%s", minutes / 60, minutes % 60,
                minutes >= CalendarScheduleService.HEAVY_MINUTES ? " · 꽉 찬 날" : "");
        return List.of(EvidenceLine.of(text, ContextLayer.STATE, ContextTopic.CALENDAR, today));
    }
}
