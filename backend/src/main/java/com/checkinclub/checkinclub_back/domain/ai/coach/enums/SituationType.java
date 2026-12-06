package com.checkinclub.checkinclub_back.domain.ai.coach.enums;

/** 상황 모드. 기간 동안 코치가 분량과 말을 조절한다 */
public enum SituationType {
    EXAM("시험 기간"),
    BUSY("바쁜 시기"),
    TRAVEL("여행·이동"),
    REST("쉬어 가는 중"),
    OTHER("기타");

    private final String label;

    SituationType(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }
}
