package com.checkinclub.checkinclub_back.domain.personal.dashboard.repository;

import com.checkinclub.checkinclub_back.domain.personal.dashboard.entity.DailyInspiration;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Optional;

public interface DailyInspirationRepository extends JpaRepository<DailyInspiration, Long> {
    Optional<DailyInspiration> findTopByUserIdAndTargetDateOrderByCreatedAtDesc(Long userId, LocalDate targetDate);
}
