package com.checkinclub.checkinclub_back.domain.personal.aisupervisor.repository;


import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.entity.AIIntervention;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.enums.InterventionType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AIInterventionRepository
        extends JpaRepository<AIIntervention, Long> {

    List<AIIntervention> findByUserId(Long userId);

    boolean existsByUserIdAndInterventionTypeAndUserResponseIsNull(
            Long userId, InterventionType type
    );
}