package com.checkinclub.checkinclub_back.domain.ai.memory.dto;

import com.checkinclub.checkinclub_back.domain.ai.memory.entity.UserMemory;

import java.time.LocalDate;
import java.util.Map;

public record MemoryResponse(
        Long memoryId,
        Long goalId,
        String kind,
        String statement,
        double confidence,
        String source,
        String status,
        boolean pinned,
        LocalDate lastSeen,
        LocalDate validUntil,
        String userVerdict,
        Map<String, Object> evidence
) {
    public static MemoryResponse from(UserMemory m) {
        return new MemoryResponse(m.getId(), m.getGoalId(), m.getKind().name(), m.getStatement(),
                m.getConfidence(), m.getSource().name(), m.getStatus().name(), m.isPinned(),
                m.getLastSeen(), m.getValidUntil(),
                m.getUserVerdict() == null ? null : m.getUserVerdict().name(), m.getEvidence());
    }
}
