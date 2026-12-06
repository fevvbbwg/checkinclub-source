package com.checkinclub.checkinclub_back.domain.personal.aiChat.repository;

import com.checkinclub.checkinclub_back.domain.personal.aiChat.entity.AIChatSession;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface AIChatSessionRepository extends JpaRepository<AIChatSession, Long> {
    Optional<AIChatSession> findTopByUserIdAndActiveTrueOrderByCreatedAtDesc(Long userId);
}