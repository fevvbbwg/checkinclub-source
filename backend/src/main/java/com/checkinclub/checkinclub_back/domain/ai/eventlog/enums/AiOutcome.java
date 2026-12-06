package com.checkinclub.checkinclub_back.domain.ai.eventlog.enums;

/** AI 답변 뒤에 사용자가 실제로 움직였는지 */
public enum AiOutcome {
    COMPLETED,      // 정해진 시간 안에 할 일을 체크인함
    NOT_COMPLETED   // 체크인하지 않음
}
