package com.checkinclub.checkinclub_back.dto.response;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdminDashboardResponse {
    private long totalUsers;       // 총 회원 수
    private long totalCheckins;    // 누적 체크인 수
    private long todayCheckins;    // 오늘 체크인 수
    private long activeCrews;      // 활성 크루 수
    private Double systemLoad;     // 시스템 부하율 (%), 측정 불가 시 null
    private long totalGoals;       // 전체 목표 수
    private long activeGoals;      // 진행 중 목표 수
    private List<DailyCheckinCountResponse> last7DaysCheckins;
}
