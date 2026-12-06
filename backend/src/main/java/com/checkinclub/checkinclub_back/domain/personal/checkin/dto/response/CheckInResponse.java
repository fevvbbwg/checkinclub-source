package com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CheckInResponse {

    private Long checkInId;
    private Long taskId;
    private String actionTitle;
    private String actionKind;
    private String aiFeedback;
    private Integer currentStreak;
    private Long distanceEarned;
    private Double goalCompletionRate;

    // ================= [팀장님 명세서 반영: 프론트엔드 연동 지원 필드] =================
    private Integer expGained;         // 이번에 획득한 EXP
    private Integer totalExp;          // 누적 총 EXP
    private boolean isVehicleUpgraded; // 차량 업그레이드 여부
    private Integer newVehicleLevel;   // 변경된 차량 레벨
    private String newVehicleName;     // 변경된 차량 이름
    private Integer remainingTodayTasks; // 오늘 남은 할 일 수 (0 이면 오늘 몫 완주)
    private boolean paceDown;          // 캘린더가 꽉 찬 날이라 워밍업만으로 오늘 몫을 채우는지
}