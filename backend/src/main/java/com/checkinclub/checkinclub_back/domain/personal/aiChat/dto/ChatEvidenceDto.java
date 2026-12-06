package com.checkinclub.checkinclub_back.domain.personal.aiChat.dto;

import com.checkinclub.checkinclub_back.domain.ai.brain.EvidenceLine;

/** 답변에 쓴 근거 한 줄. memoryId 는 체키가 알아낸 사실일 때만 있다 */
public record ChatEvidenceDto(String text, String layer, Long memoryId) {

    public static ChatEvidenceDto from(EvidenceLine line) {
        return new ChatEvidenceDto(line.text(), line.layer().name(), line.memoryId());
    }
}
