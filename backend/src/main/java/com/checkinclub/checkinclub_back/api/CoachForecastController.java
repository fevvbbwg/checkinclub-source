package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.ai.coach.forecast.ForecastResponse;
import com.checkinclub.checkinclub_back.domain.ai.coach.forecast.ForecastService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class CoachForecastController {

    private final ForecastService forecastService;

    // 지금까지 기록을 이어 본 목표일의 모습. 성공 확률이 아니다
    @GetMapping("/coach/forecast/{goalId}")
    public ResponseEntity<ApiResponse<ForecastResponse>> forecast(@PathVariable Long goalId) {
        ForecastResponse response = forecastService.forecast(SecurityUtil.getCurrentUserId(), goalId);
        return ResponseEntity.ok(ApiResponse.success(response, "완주 전망이에요."));
    }
}
