package com.checkinclub.checkinclub_back.scheduler;

import com.checkinclub.checkinclub_back.domain.ai.memory.service.MemoryRefreshService;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** 매일 새벽 규칙 사실을 다시 계산한다. 하루가 지나면 기간이 밀리므로 체크인이 없어도 돌린다 */
@Component
@RequiredArgsConstructor
@Slf4j
public class MemoryRefreshScheduler {

    private final MemoryRefreshService refreshService;
    private final UserRepository userRepository;

    // 자정 무렵의 놓침 처리 작업들이 끝난 뒤
    @Scheduled(cron = "0 30 4 * * *", zone = "Asia/Seoul")
    public void refreshAll() {
        int ok = 0;
        int failed = 0;
        for (User user : userRepository.findAll()) {
            try {
                refreshService.refreshRuleFacts(user.getId());
                ok++;
            } catch (Exception e) {
                failed++;
                log.warn("사실 갱신 실패 userId={} | {}", user.getId(), e.getMessage());
            }
        }
        log.info("규칙 사실 야간 갱신 완료 성공={} 실패={}", ok, failed);
    }
}
