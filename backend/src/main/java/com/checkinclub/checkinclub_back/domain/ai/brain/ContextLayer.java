package com.checkinclub.checkinclub_back.domain.ai.brain;

/** 맥락 칸. 충돌하면 앞쪽이 우선이다 */
public enum ContextLayer {
    STATED,   // ① 사용자가 직접 말한 것 (설문, 코칭 스타일)
    STATE,    // ② 지금 상태 (오늘 할 일, 캘린더, 컨디션)
    FACT      // ③ 알아낸 사실 (user_memory)
}
