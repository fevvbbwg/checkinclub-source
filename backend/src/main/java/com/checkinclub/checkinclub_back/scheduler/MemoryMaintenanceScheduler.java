package com.checkinclub.checkinclub_back.scheduler;

import com.checkinclub.checkinclub_back.domain.ai.memory.learn.ChatFactLearner;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.ZoneId;

/** 대화에서 들은 사실 중 오래 다시 듣지 못한 것을 약해짐으로 내린다 */
@Component
@RequiredArgsConstructor
@Slf4j
public class MemoryMaintenanceScheduler {

    private final ChatFactLearner chatFactLearner;

    @Scheduled(cron = "0 20 3 * * *", zone = "Asia/Seoul")
    public void weakenStaleLearned() {
        try {
            int n = chatFactLearner.weakenStale(LocalDate.now(ZoneId.of("Asia/Seoul")));
            if (n > 0) log.info("오래 못 들은 대화 사실 {}건 약해짐", n);
        } catch (Exception e) {
            log.warn("대화 사실 정리 실패 | {}", e.getMessage());
        }
    }
}
