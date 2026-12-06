package com.checkinclub.checkinclub_back.scheduler;

import com.checkinclub.checkinclub_back.domain.ai.eventlog.service.AiEventLogService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.time.ZoneId;

/** AI 답변 뒤에 체크인했는지를 호출 기록에 잇는다 */
@Component
@RequiredArgsConstructor
@Slf4j
public class AiOutcomeScheduler {

    private final AiEventLogService eventLogService;

    @Scheduled(cron = "0 15 * * * *", zone = "Asia/Seoul")
    public void linkOutcomes() {
        try {
            int linked = eventLogService.linkOutcomes(LocalDateTime.now(ZoneId.of("Asia/Seoul")));
            if (linked > 0) log.info("AI 호출 결과 연결 {}건", linked);
        } catch (Exception e) {
            log.warn("AI 호출 결과 연결 실패 | {}", e.getMessage());
        }
    }
}
