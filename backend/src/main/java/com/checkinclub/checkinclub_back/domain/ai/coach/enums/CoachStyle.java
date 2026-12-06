package com.checkinclub.checkinclub_back.domain.ai.coach.enums;

/** 모든 AI 문장의 말투 */
public enum CoachStyle {
    WARM("다정하게", "따뜻하게 공감하면서 현실적인 다음 행동을 권한다. 다그치지 않는다."),
    FIRM("단호하게", "핑계를 받아주지 않고 짧고 단호하게 해야 할 행동을 요구한다. 무례하거나 비꼬지 않는다."),
    DATA("데이터 중심", "감정 표현을 줄이고 근거의 숫자로 상황을 설명한 뒤 행동을 제안한다.");

    private final String label;
    private final String instruction;

    CoachStyle(String label, String instruction) {
        this.label = label;
        this.instruction = instruction;
    }

    public String label() {
        return label;
    }

    public String instruction() {
        return instruction;
    }

    public static CoachStyle fromNullable(String value) {
        if (value == null) return WARM;
        try {
            return valueOf(value);
        } catch (IllegalArgumentException e) {
            return WARM;
        }
    }
}
