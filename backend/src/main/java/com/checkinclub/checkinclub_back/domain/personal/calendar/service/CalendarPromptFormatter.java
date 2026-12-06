package com.checkinclub.checkinclub_back.domain.personal.calendar.service;

import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Component
public class CalendarPromptFormatter {

    private static final Map<String, String> DAY_LABELS = Map.of(
            "MONDAY", "월",
            "TUESDAY", "화",
            "WEDNESDAY", "수",
            "THURSDAY", "목",
            "FRIDAY", "금",
            "SATURDAY", "토",
            "SUNDAY", "일"
    );

    public String format(Map<String, Object> aiContextData) {
        if (aiContextData == null || !(aiContextData.get("calendar") instanceof Map<?, ?> calendar)) {
            return "";
        }

        boolean lowSignal = Boolean.TRUE.equals(calendar.get("lowSignal"));
        Object syncedAtValue = calendar.get("syncedAt");
        String syncedAt = syncedAtValue == null ? "알 수 없음" : String.valueOf(syncedAtValue);
        double thisWeek = number(calendar.get("busyScoreThisWeek"));
        double nextWeek = number(calendar.get("busyScoreNextWeek"));

        StringBuilder prompt = new StringBuilder("\n캘린더 기반 실제 일정 (최근 동기화: ")
                .append(shortDate(syncedAt))
                .append("):\n");

        List<String> freeSlotDescriptions = freeSlotDescriptions(calendar.get("dateFreeSlots"));
        if (!freeSlotDescriptions.isEmpty()) {
            prompt.append("- 날짜별 빈 시간 (Asia/Seoul): ")
                    .append(String.join(", ", freeSlotDescriptions))
                    .append("\n");
        }
        prompt.append("- 앞으로 7일 바쁨 지수: ")
                .append(Math.round(thisWeek * 100))
                .append("%, 그다음 7일: ")
                .append(Math.round(nextWeek * 100))
                .append("%\n");

        List<String> heavyDays = stringList(calendar.get("heavyDays"));
        if (!heavyDays.isEmpty()) {
            prompt.append("- 일정이 몰린 날: ").append(String.join(", ", heavyDays)).append("\n");
        }

        if (lowSignal) {
            prompt.append("- 캘린더 일정이 적어 신뢰도가 낮음. 설문 응답을 우선 참고할 것.\n");
        } else {
            prompt.append("지침: 행동은 해당 날짜의 빈 시간 안에만 배치할 것. ")
                    .append("바쁨 지수가 70% 이상인 주는 행동 강도를 낮출 것. ")
                    .append("설문의 가용 시간과 충돌하면 캘린더를 우선하되 힘든 시간대는 존중할 것.\n");
        }
        prompt.append("각 행동 JSON에 calendarSchedule 배열을 추가할 것. 각 항목은 ")
                .append("startsAt, endsAt을 ISO-8601 +09:00 형식으로 명시할 것. ")
                .append("현재 시각은 ").append(java.time.ZonedDateTime.now(CalendarSummarizer.SEOUL))
                .append(". 과거 시간이나 목표 기간 밖의 일정을 생성하지 말 것. ")
                .append("일정이 없어 배치할 수 없으면 calendarSchedule은 빈 배열로 반환할 것.\n");
        return prompt.toString();
    }

    private List<String> freeSlotDescriptions(Object value) {
        if (!(value instanceof Map<?, ?> slotsByDay)) {
            return List.of();
        }

        List<String> descriptions = new ArrayList<>();
        slotsByDay.forEach((day, slots) -> {
            List<String> values = stringList(slots);
            if (!values.isEmpty()) {
                descriptions.add(DAY_LABELS.getOrDefault(String.valueOf(day), String.valueOf(day))
                        + " " + String.join("/", values));
            }
        });
        return descriptions;
    }

    private List<String> stringList(Object value) {
        if (!(value instanceof Iterable<?> values)) {
            return List.of();
        }
        List<String> result = new ArrayList<>();
        values.forEach(item -> result.add(String.valueOf(item)));
        return result;
    }

    private double number(Object value) {
        return value instanceof Number number ? number.doubleValue() : 0.0;
    }

    private String shortDate(String value) {
        return value.length() >= 10 ? value.substring(5, 10).replace('-', '/') : value;
    }
}
