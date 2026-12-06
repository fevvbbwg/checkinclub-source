package com.checkinclub.checkinclub_back.domain.personal.checkin.repository;


import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.enums.TaskStatus;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.DailyCheckinTask;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;


public interface DailyCheckinTaskRepository extends JpaRepository<DailyCheckinTask, Long> {

    boolean existsByActionIdAndUserIdAndTaskDate(Long actionId, Long userId, LocalDate taskDate);

    boolean existsByUserIdAndCompletedAtBetween(Long userId, java.time.LocalDateTime from, java.time.LocalDateTime to);

    List<DailyCheckinTask> findAllByActionIdAndUserIdAndTaskDate(Long actionId, Long userId, LocalDate taskDate);

    List<DailyCheckinTask> findByUserIdAndTaskDateOrderByCreatedAtAsc(Long userId, LocalDate taskDate);

    List<DailyCheckinTask> findByUserIdAndTaskDateAndStatusOrderByCreatedAtAsc(Long userId, LocalDate taskDate, TaskStatus status);

    List<DailyCheckinTask> findByTaskDate(LocalDate taskDate);

    List<DailyCheckinTask> findByTaskDateAndStatus(LocalDate taskDate, TaskStatus status);

    List<DailyCheckinTask> findByGoalIdAndUserIdAndTaskDateOrderByCreatedAtAsc(
            Long goalId, Long userId, LocalDate taskDate
    );

    List<DailyCheckinTask> findByGoalIdAndUserIdAndTaskDateBetweenOrderByTaskDateAsc(
            Long goalId,
            Long userId,
            LocalDate startDate,
            LocalDate endDate
    );

    List<DailyCheckinTask> findByUserIdAndTaskDateBetween(Long userId, LocalDate startDate, LocalDate endDate);
}
