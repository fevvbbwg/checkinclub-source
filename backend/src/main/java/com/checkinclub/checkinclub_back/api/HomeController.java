package com.checkinclub.checkinclub_back.api;


import com.checkinclub.checkinclub_back.domain.personal.activityLog.service.ActivityLogService;
import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response.DailyCheckinTaskResponse;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.DailyCheckinTaskRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.service.DailyCheckinTaskService;
import com.checkinclub.checkinclub_back.domain.personal.home.dto.HomeResponse;
import com.checkinclub.checkinclub_back.domain.personal.home.service.HomeService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/home")
@RequiredArgsConstructor
public class HomeController {

    private final HomeService homeService;
    private final DailyCheckinTaskService dailyCheckinTaskService;
    private final ActivityLogService activityLogService;


    @GetMapping
    public ResponseEntity<ApiResponse<HomeResponse>> getDashboard() {
        Long userId = SecurityUtil.getCurrentUserId();
        activityLogService.logDailyAppOpen(userId);
        dailyCheckinTaskService.createTodayTasksForUser(userId);
        List<DailyCheckinTaskResponse> todayTasks = dailyCheckinTaskService.getTodayTasks(userId);
        HomeResponse response = homeService.getDashboard(userId);
        return ResponseEntity.ok(
                ApiResponse.success(response, "오늘의 레이스 현황입니다.")
        );
    }
}
