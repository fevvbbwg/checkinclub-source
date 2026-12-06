package com.checkinclub.checkinclub_back.infra.google;

import com.checkinclub.checkinclub_back.domain.personal.calendar.service.BusyInterval;
import com.fasterxml.jackson.databind.JsonNode;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.reactive.function.client.WebClientResponseException;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.UriComponentsBuilder;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Component
@RequiredArgsConstructor
@Transactional(propagation = Propagation.NOT_SUPPORTED)
public class GoogleCalendarClient {

    private static final Duration REQUEST_TIMEOUT = Duration.ofSeconds(3);

    private final GoogleCalendarProperties properties;
    private final WebClient webClient = WebClient.builder().build();

    public List<BusyInterval> getBusyIntervals(String accessToken, Instant timeMin, Instant timeMax) {
        return getBusyIntervals(accessToken, timeMin, timeMax, List.of("primary"));
    }

    public List<BusyInterval> getBusyIntervals(String accessToken, Instant timeMin, Instant timeMax,
                                              List<String> calendarIds) {
        Map<String, Object> request = Map.of(
                "timeMin", timeMin.toString(),
                "timeMax", timeMax.toString(),
                "timeZone", "Asia/Seoul",
                "items", calendarIds.stream().map(id -> Map.of("id", id)).toList()
        );

        JsonNode response = webClient.post()
                .uri(properties.getFreeBusyUri())
                .headers(headers -> headers.setBearerAuth(accessToken))
                .contentType(MediaType.APPLICATION_JSON)
                .bodyValue(request)
                .retrieve()
                .bodyToMono(JsonNode.class)
                .block(REQUEST_TIMEOUT);

        List<BusyInterval> intervals = new ArrayList<>();
        if (response == null || !response.path("calendars").isObject()) {
            throw new IllegalStateException("Google freeBusy 응답에 calendars가 없습니다.");
        }
        for (String calendarId : calendarIds) {
            JsonNode calendar = response.path("calendars").path(calendarId);
            if (calendar.path("errors").size() > 0 || !calendar.path("busy").isArray()) {
                throw new IllegalStateException("Google freeBusy 캘린더 조회 실패: " + calendarId);
            }
            for (JsonNode item : calendar.path("busy")) {
                String start = item.path("start").asText(null);
                String end = item.path("end").asText(null);
                if (start == null || end == null || Instant.parse(end).isBefore(Instant.parse(start))) {
                    throw new IllegalStateException("Google freeBusy 시간 구간이 올바르지 않습니다.");
                }
                // 길이 0인 일정(시작 = 종료)은 바쁜 시간이 아니므로 건너뛴다
                if (Instant.parse(end).equals(Instant.parse(start))) continue;
                intervals.add(new BusyInterval(Instant.parse(start), Instant.parse(end)));
            }
        }
        return intervals;
    }

    public String createAppCalendar(String accessToken) {
        JsonNode response = webClient.post().uri(properties.getCalendarsUri())
                .headers(headers -> headers.setBearerAuth(accessToken))
                .bodyValue(Map.of("summary", "CheckInClub", "timeZone", "Asia/Seoul"))
                .retrieve().bodyToMono(JsonNode.class).block(REQUEST_TIMEOUT);
        if (response == null || response.path("id").asText().isBlank()) {
            throw new IllegalStateException("Google 캘린더 생성 응답에 ID가 없습니다.");
        }
        return response.path("id").asText();
    }

    public void upsertEvent(String accessToken, String calendarId, String eventId,
                            String title, Instant start, Instant end, Long scheduleId, String colorId) {
        Map<String, Object> event = new HashMap<>(Map.of(
                "id", eventId,
                "summary", title,
                "status", "confirmed",
                "start", Map.of("dateTime", start.toString(), "timeZone", "Asia/Seoul"),
                "end", Map.of("dateTime", end.toString(), "timeZone", "Asia/Seoul"),
                "extendedProperties", Map.of("private", Map.of("checkinclubScheduleId", scheduleId.toString()))
        ));
        if (colorId != null) event.put("colorId", colorId);
        String eventsUri = eventsUri(calendarId);
        try {
            webClient.post().uri(eventsUri).headers(headers -> headers.setBearerAuth(accessToken))
                    .bodyValue(event).retrieve().toBodilessEntity().block(REQUEST_TIMEOUT);
        } catch (WebClientResponseException e) {
            if (e.getStatusCode().value() != 409) throw e;
            webClient.put().uri(eventsUri + "/" + eventId)
                    .headers(headers -> headers.setBearerAuth(accessToken))
                    .bodyValue(event).retrieve().toBodilessEntity().block(REQUEST_TIMEOUT);
        }
    }

    public void deleteEvent(String accessToken, String calendarId, String eventId) {
        try {
            webClient.delete().uri(eventsUri(calendarId) + "/" + eventId)
                    .headers(headers -> headers.setBearerAuth(accessToken))
                    .retrieve().toBodilessEntity().block(REQUEST_TIMEOUT);
        } catch (WebClientResponseException e) {
            if (e.getStatusCode().value() != 404 && e.getStatusCode().value() != 410) throw e;
        }
    }

    private String eventsUri(String calendarId) {
        return UriComponentsBuilder.fromUriString(properties.getCalendarsUri())
                .pathSegment(calendarId, "events").build().encode().toUriString();
    }
}
