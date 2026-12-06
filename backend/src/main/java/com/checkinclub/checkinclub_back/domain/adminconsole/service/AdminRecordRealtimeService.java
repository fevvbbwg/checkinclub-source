package com.checkinclub.checkinclub_back.domain.adminconsole.service;

import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.Locale;

@Component
public class AdminRecordRealtimeService {
    private final Map<String, Set<SseEmitter>> subscribers = new ConcurrentHashMap<>();

    public SseEmitter subscribe(String recordType) {
        String type = normalize(recordType);
        SseEmitter emitter = new SseEmitter(0L);
        Set<SseEmitter> typeSubscribers = subscribers.computeIfAbsent(type, ignored -> ConcurrentHashMap.newKeySet());
        typeSubscribers.add(emitter);

        Runnable remove = () -> {
            typeSubscribers.remove(emitter);
            if (typeSubscribers.isEmpty()) subscribers.remove(type, typeSubscribers);
        };
        emitter.onCompletion(remove);
        emitter.onTimeout(() -> { remove.run(); emitter.complete(); });
        emitter.onError(ignored -> remove.run());

        try {
            emitter.send(SseEmitter.event().name("ready").data(Map.of("type", type)));
        } catch (IOException error) {
            remove.run();
            emitter.completeWithError(error);
        }
        return emitter;
    }

    public void publishAfterCommit(String recordType, Long recordId) {
        String type = normalize(recordType);
        Runnable publish = () -> publish(type, recordId);
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            publish.run();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                publish.run();
            }
        });
    }

    private void publish(String type, Long recordId) {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("type", type);
        if (recordId != null) data.put("id", recordId);
        sendToSubscribers(type, data);
        if (!"ALL".equals(type)) sendToSubscribers("ALL", data);
    }

    private void sendToSubscribers(String subscriptionType, Map<String, Object> data) {
        Set<SseEmitter> typeSubscribers = subscribers.get(subscriptionType);
        if (typeSubscribers == null || typeSubscribers.isEmpty()) return;

        for (SseEmitter emitter : typeSubscribers) {
            try {
                emitter.send(SseEmitter.event().name("record-changed").data(data));
            } catch (IOException | IllegalStateException error) {
                typeSubscribers.remove(emitter);
                emitter.completeWithError(error);
            }
        }
    }

    private static String normalize(String recordType) {
        if (recordType == null || !recordType.matches("[A-Za-z0-9_]{1,40}")) {
            throw new IllegalArgumentException("올바르지 않은 데이터 유형입니다.");
        }
        return recordType.toUpperCase(Locale.ROOT);
    }
}
