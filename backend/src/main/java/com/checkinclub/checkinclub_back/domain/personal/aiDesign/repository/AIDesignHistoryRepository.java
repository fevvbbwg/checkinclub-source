package com.checkinclub.checkinclub_back.domain.personal.aiDesign.repository;

import com.checkinclub.checkinclub_back.domain.personal.aiDesign.entity.AIDesignHistory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AIDesignHistoryRepository extends JpaRepository<AIDesignHistory, Long> {

    List<AIDesignHistory> findByGoalIdOrderByVersionDesc(Long goalId);

    List<AIDesignHistory> findByUserIdOrderByCreatedAtDesc(Long userId);
    Optional<AIDesignHistory> findTopByGoalIdOrderByVersionDesc(Long goalId);

    List<AIDesignHistory> findByGoalIdAndDesignType(Long goalId, String designType);

    int countByGoalId(Long goalId);
}