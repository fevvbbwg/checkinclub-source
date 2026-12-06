package com.checkinclub.checkinclub_back.domain.personal.aiChat.repository;

import com.checkinclub.checkinclub_back.domain.personal.aiChat.entity.AIChatMessage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AIChatMessageRepository extends JpaRepository<AIChatMessage, Long> {
    // 가장 최근 10개. 시간순으로 쓰려면 호출하는 쪽에서 뒤집는다
    List<AIChatMessage> findTop10BySessionIdOrderByCreatedAtDescIdDesc(Long sessionId);

    List<AIChatMessage> findBySessionIdOrderByCreatedAtAsc(Long id);
}