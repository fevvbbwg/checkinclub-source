package com.checkinclub.checkinclub_back.domain.personal.vehicle;

/** 차체 색. 실제 색 값은 앱이 갖고, 서버는 이름과 여는 조건만 안다 */
public enum VehicleColor {
    CORAL("코랄", 0),
    BLUE("블루", 0),
    BLACK("블랙", 0),
    SUNSET("선셋", 0),
    MINT("민트", 30),
    PURPLE("퍼플", 30);

    private final String label;
    /** 최장 연속 체크인이 이만큼 되어야 열린다 */
    private final int requiredStreak;

    VehicleColor(String label, int requiredStreak) {
        this.label = label;
        this.requiredStreak = requiredStreak;
    }

    public String label() {
        return label;
    }

    public int requiredStreak() {
        return requiredStreak;
    }

    public boolean unlockedBy(int longestStreak) {
        return longestStreak >= requiredStreak;
    }
}
