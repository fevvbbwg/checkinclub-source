package com.checkinclub.checkinclub_back.scheduler;

import com.checkinclub.checkinclub_back.domain.personal.goal.service.GoalMedalService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
public class GoalEvaluationScheduler {

    private final GoalMedalService goalMedalService;

    @Scheduled(cron = "0 0 0 * * *", zone = "Asia/Seoul")
    public void evaluateFinishedGoals() {
        int evaluatedCount = goalMedalService.evaluateFinishedGoals();
        log.info("Goal evaluation scheduler finished | evaluatedCount={}", evaluatedCount);
    }
}
