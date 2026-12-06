package com.checkinclub.checkinclub_back.domain.ai.coach.repository;

import com.checkinclub.checkinclub_back.domain.ai.coach.entity.DailyCondition;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Optional;

public interface DailyConditionRepository extends JpaRepository<DailyCondition, Long> {

    Optional<DailyCondition> findByUserIdAndDate(Long userId, LocalDate date);
}
