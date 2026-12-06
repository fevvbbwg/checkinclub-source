package com.checkinclub.checkinclub_back.domain.ai.eventlog.repository;

import com.checkinclub.checkinclub_back.domain.ai.brain.BrainPurpose;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.entity.AiEventLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface AiEventLogRepository extends JpaRepository<AiEventLog, Long> {

    // 결과를 아직 잇지 않은 호출
    List<AiEventLog> findByPurposeInAndOutcomeIsNullAndCreatedAtBetween(
            Collection<BrainPurpose> purposes, LocalDateTime from, LocalDateTime to);

    @Modifying
    @Query("update AiEventLog e set e.trainingConsent = false where e.userId = :userId and e.trainingConsent = true")
    int revokeTrainingConsent(@Param("userId") Long userId);

    long countByUserIdAndPurposeAndCreatedAtAfter(Long userId, BrainPurpose purpose, LocalDateTime after);

    List<AiEventLog> findByRelatedTypeAndRelatedIdIn(String relatedType, Collection<Long> relatedIds);
}
