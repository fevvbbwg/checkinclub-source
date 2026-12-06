package com.checkinclub.checkinclub_back.domain.personal.aisupervisor.repository;

import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.entity.AIRecommendation;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AIRecommendationRepository extends JpaRepository<AIRecommendation, Long> {
    List<AIRecommendation> findByUserIdAndStatus(Long userId, String status);
    boolean existsByOriginalActionIdAndStatus(Long originalActionId, String status);
    long countByStatus(String status);
}
