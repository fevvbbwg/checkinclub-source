package com.checkinclub.checkinclub_back.domain.ai.brain;

import java.util.List;

/** 고른 근거와, 그중 user_memory 에서 온 사실의 id */
public record ContextBundle(List<EvidenceLine> lines, List<Long> usedMemoryIds) {

    public boolean isEmpty() {
        return lines.isEmpty();
    }

    /** 프롬프트에 넣을 근거 블록. 근거가 없으면 지어내지 말라는 지시를 넣는다 */
    public String toPromptBlock() {
        if (lines.isEmpty()) {
            return "- 아직 기록이 적어 이 사용자의 패턴을 모른다. 패턴이나 숫자를 지어내지 마라.";
        }
        StringBuilder sb = new StringBuilder();
        for (EvidenceLine line : lines) {
            sb.append("- ").append(line.text()).append('\n');
        }
        return sb.toString().stripTrailing();
    }
}
