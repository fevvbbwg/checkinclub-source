package com.checkinclub.checkinclub_back.domain.personal.aiChat.service;

import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class AIChatContextService {

    private final GoalRepository goalRepository;

    public List<Goal> getActiveGoals(Long userId) {
        return goalRepository.findByUserIdAndStatus(userId, GoalStatus.GOAL_ACTIVE);
    }
}