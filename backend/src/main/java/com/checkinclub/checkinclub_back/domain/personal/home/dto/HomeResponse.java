package com.checkinclub.checkinclub_back.domain.personal.home.dto;

import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.TodayTaskDto;
import com.checkinclub.checkinclub_back.domain.personal.dashboard.dto.DailyInspirationResponse;
import com.checkinclub.checkinclub_back.domain.personal.goal.dto.response.GoalResponse;
import lombok.*;

import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class HomeResponse {

    private Long userId;
    private String username;
    private String nickname;
    private String vehicleName;
    private Integer vehicleLevel;
    private Long totalDistance;
    private Integer currentStreak;
    /** 최장 연속 기록 — 연속이 끊겨도 줄지 않아 감독관 아이템 해금 기준으로 쓴다 */
    private Integer longestStreak;
    private Integer energy;

    private List<GoalResponse> activeGoals;
    private List<TodayTaskDto> todayTasks;

    private Integer todayCompletedCount;
    private Integer todayTotalCount;

    private DailyInspirationResponse dailyInspiration;
}