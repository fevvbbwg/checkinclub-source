package com.checkinclub.checkinclub_back.domain.ai.coach.repository;

import com.checkinclub.checkinclub_back.domain.ai.coach.entity.UserSituation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface UserSituationRepository extends JpaRepository<UserSituation, Long> {

    // 아직 끝나지 않은 것 (진행 중 + 예정)
    List<UserSituation> findByUserIdAndEndDateGreaterThanEqualOrderByStartDateAsc(Long userId, LocalDate date);
}
