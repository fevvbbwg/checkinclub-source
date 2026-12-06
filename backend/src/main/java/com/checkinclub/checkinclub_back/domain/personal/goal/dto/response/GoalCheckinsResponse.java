package com.checkinclub.checkinclub_back.domain.personal.goal.dto.response;

import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.TodayTaskDto;
import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response.CheckInFeedResponse;
import lombok.*;

import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GoalCheckinsResponse {
    private Long goalId;
    private String goalTitle;
    private String goalType;
    private Integer completionRate;
    private long daysRemaining;
    private String progressMessage;
    private Integer todayCompletedCount;
    private Integer todayTotalCount;

    private List<TodayTaskDto> todayTasks;
    private List<CheckInFeedResponse> recentCheckins;
}