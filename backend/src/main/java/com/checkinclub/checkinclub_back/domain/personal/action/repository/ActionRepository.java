package com.checkinclub.checkinclub_back.domain.personal.action.repository;

import com.checkinclub.checkinclub_back.domain.personal.action.entity.Action;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionKind;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface ActionRepository extends JpaRepository<Action, Long> {


    List<Action> findByGoalIdAndStatus(Long goalId , ActionStatus status);
    List<Action> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<Action> findByUserIdAndStatus(Long userId , ActionStatus status);
    List<Action> findByGoalId(Long goalId);
    List<Action> findByUserIdAndStatusAndConsecutiveFailuresGreaterThanEqual(
            Long userId, ActionStatus status, int failures
    );
    List<Action> findByStatusAndConsecutiveFailuresGreaterThanEqual(
            ActionStatus status, int failures
    );




    @Query("SELECT a FROM Action a WHERE a.user.id = :userId " +
            "AND a.status = 'ACTIVE' " +
            "AND a.nextCheckinDue <= :deadline " +
            "ORDER BY a.nextCheckinDue ASC")
        List<Action> findTodayActions(
                @Param("userId") Long userId,
                @Param("deadline") LocalDateTime deadline
        );


    @Query("SELECT a FROM Action a WHERE a.status = 'ACTIVE' " +
            "AND a.nextCheckinDue < :now")

    List<Action> findOverdueActions(@Param("now") LocalDateTime now);

    List<Action> findByGoalIdAndStatusOrderByCandidateGroupIdAscSequenceOrderAsc(Long goalId, ActionStatus status);

    @Modifying
    @Transactional
    void deleteByGoalIdAndStatus(Long goalId, ActionStatus status);

    boolean existsByGoalIdAndUserIdAndKindAndStatus(Long id, Long id1, ActionKind actionKind, ActionStatus actionStatus);

        Optional<Action> findFirstByGoalIdAndUserIdAndKindAndStatus(
                Long goalId,
                Long userId,
                ActionKind kind,
                ActionStatus status
        );

        Optional<Action> findFirstByGoalIdAndUserIdAndKindAndStatusAndIdNot(
                Long goalId,
                Long userId,
                ActionKind kind,
                ActionStatus status,
                Long id
        );

    }

