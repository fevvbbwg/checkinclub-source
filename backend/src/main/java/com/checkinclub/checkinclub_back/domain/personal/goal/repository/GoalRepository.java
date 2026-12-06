package com.checkinclub.checkinclub_back.domain.personal.goal.repository;

import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.DailyCheckinTask;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalType;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

@Repository
public interface GoalRepository  extends JpaRepository<Goal, Long> {

    // 목표당 한 번만 만드는 결과물(레이스 결과 등)을 동시에 만들지 않도록 목표 행을 잠근다
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT g FROM Goal g WHERE g.id = :goalId")
    java.util.Optional<Goal> findByIdForUpdate(@Param("goalId") Long goalId);

    long countByStatus(GoalStatus status);

    long countByStatusNot(GoalStatus status);


    List<Goal> findByUserIdAndStatus(Long userId, GoalStatus status);
    List<Goal> findByUserId(Long userId);
    List<Goal> findByUserIdAndStatusIn(Long userId, List<GoalStatus> statuses);
    List<Goal> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<Goal> findByUserIdAndIsAiGeneratedTrue(Long userId);
    List<Goal> findByUserIdAndGoalType(Long userId , GoalType goalType);

    @Query("SELECT g FROM Goal g WHERE g.user.id = :userId AND g.status = 'ACTIVE' ORDER BY g.completionRate DESC")
    List<Goal> findActiveGoalsOrderByCompletionRate(@Param("userId") Long userId);

    @Query("SELECT DISTINCT g.category FROM Goal g WHERE g.user.id = :userId AND g.category IS NOT NULL AND g.category <> '' ORDER BY g.category")
    List<String> findDistinctCategoriesByUserId(@Param("userId") Long userId);

    // 지난 레이스: 완료됐거나 기한이 지난 목표 (삭제 제외)
    @Query("""
            SELECT g
            FROM Goal g
            WHERE g.user.id = :userId
              AND g.status <> com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus.DELETED
              AND (g.status = com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus.COMPLETED
                   OR (g.targetDate IS NOT NULL AND g.targetDate < :today))
            ORDER BY g.targetDate DESC
            """)
    List<Goal> findArchivedByUserId(@Param("userId") Long userId, @Param("today") java.time.LocalDate today);

    @Query("SELECT g FROM Goal g WHERE g.user.id = :userId AND g.crewId = :workspaceId AND g.status != 'DELETED'")
    java.util.Optional<Goal> findByUserIdAndWorkspaceId(@Param("userId") Long userId, @Param("workspaceId") Long workspaceId);

    @Query("""
            SELECT g
            FROM Goal g
            WHERE g.targetDate < :today
              AND g.isEvaluated = false
              AND g.status <> com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus.DELETED
            ORDER BY g.targetDate ASC, g.id ASC
            """)
    List<Goal> findFinishedGoalsNotEvaluated(@Param("today") LocalDate today);

    @Query("""
            SELECT g
            FROM Goal g
            WHERE g.user.id = :userId
              AND g.status <> com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus.DELETED
            ORDER BY COALESCE(g.originalGoalId, g.id) ASC, g.startDate ASC, g.id ASC
            """)
    List<Goal> findHistoryGoalsByUserId(@Param("userId") Long userId);

    // 완주 리포트를 아직 못 받은 지난 레이스 — 평가가 끝난 목표만
    @Query("""
            SELECT g FROM Goal g
            WHERE g.isEvaluated = true
              AND g.targetDate >= :from
              AND g.status <> com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus.DELETED
            """)
    List<Goal> findEvaluatedSince(@Param("from") LocalDate from);
}
