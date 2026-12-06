package com.checkinclub.checkinclub_back.domain.ai.brain;

/** 두뇌를 부르는 목적. 목적마다 쓰는 맥락이 다르다 */
public enum BrainPurpose {
    CHAT,
    BRIEFING,
    MEMORY_EXTRACT,  // 대화에서 사실 뽑기
    REDESIGN,        // 계속 놓치는 할 일 재설계
    REPORT,          // 주간 · 완주 리포트 문장
    GOAL_DESIGN,     // 새 목표의 코스 설계
    FORECAST,        // 완주 전망 한마디
    WHAT_IF,         // 만약 플랜 제안
    CHECKIN_FEEDBACK // 체크인 직후 한마디
}
