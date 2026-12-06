package com.checkinclub.checkinclub_back.domain.ai.eventlog.enums;

/** 답변 · 브리핑에 대한 의견 */
public enum AnswerVerdict {
    HELPFUL("도움됐어요"),
    TIME_MISMATCH("시간이 안 맞아요"),
    TOO_MANY("할 일이 너무 많아요"),
    TOO_FEW("너무 적어요"),
    SITUATION_DIFFERENT("내 상황이 달라요"),
    TONE("말투가 별로예요"),
    WRONG_EVIDENCE("근거가 틀렸어요");

    private final String label;

    AnswerVerdict(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }
}
