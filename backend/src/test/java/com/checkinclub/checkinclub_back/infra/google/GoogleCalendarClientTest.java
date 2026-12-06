package com.checkinclub.checkinclub_back.infra.google;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.reactive.function.client.*;
import reactor.core.publisher.Mono;
import java.time.Instant;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

class GoogleCalendarClientTest {
    @Test
    void rejectsCalendarErrorInsideSuccessfulHttpResponse() {
        GoogleCalendarClient client = client(request -> Mono.just(response(HttpStatus.OK,
                "{\"calendars\":{\"primary\":{\"errors\":[{\"reason\":\"internalError\"}]}}}")));
        assertThrows(IllegalStateException.class, () -> client.getBusyIntervals(
                "dummy", Instant.now(), Instant.now().plusSeconds(3600)));
    }

    @Test
    void distinguishesEmptyCalendarFromMissingCalendar() {
        GoogleCalendarClient empty = client(request -> Mono.just(response(HttpStatus.OK,
                "{\"calendars\":{\"primary\":{\"busy\":[]}}}")));
        assertTrue(empty.getBusyIntervals("dummy", Instant.now(), Instant.now().plusSeconds(3600)).isEmpty());
        GoogleCalendarClient missing = client(request -> Mono.just(response(HttpStatus.OK, "{}")));
        assertThrows(IllegalStateException.class, () -> missing.getBusyIntervals(
                "dummy", Instant.now(), Instant.now().plusSeconds(3600)));
    }

    @Test
    void retryUsesSameEventIdAndUpdatesExistingEventAfterConflict() {
        List<ClientRequest> requests = new ArrayList<>();
        GoogleCalendarClient client = client(request -> {
            requests.add(request);
            return Mono.just(response(requests.size() == 1 ? HttpStatus.CONFLICT : HttpStatus.OK, "{}"));
        });
        client.upsertEvent("dummy", "app-calendar", "cic012345", "Action", Instant.now(), Instant.now().plusSeconds(1800), 1L, null);
        assertEquals(2, requests.size());
        assertEquals("POST", requests.get(0).method().name());
        assertEquals("PUT", requests.get(1).method().name());
        assertTrue(requests.get(1).url().getPath().endsWith("/app-calendar/events/cic012345"));
    }

    private GoogleCalendarClient client(ExchangeFunction exchange) {
        GoogleCalendarClient client = new GoogleCalendarClient(new GoogleCalendarProperties());
        ReflectionTestUtils.setField(client, "webClient", WebClient.builder().exchangeFunction(exchange).build());
        return client;
    }
    private ClientResponse response(HttpStatus status, String body) {
        return ClientResponse.create(status).header("Content-Type", "application/json").body(body).build();
    }
}
