package com.checkinclub.checkinclub_back.domain.ai.memory.enums;

public enum MemoryStatus {
    CANDIDATE,  // 근거가 아직 약함. 답변에 쓰지 않는다
    ACTIVE,     // 답변에 쓸 수 있음
    WEAK,       // 근거가 끊김. 다시 관측되면 ACTIVE 로 돌아온다
    DISCARDED   // 반박되거나 사용자가 지움. 이력으로만 남는다
}
