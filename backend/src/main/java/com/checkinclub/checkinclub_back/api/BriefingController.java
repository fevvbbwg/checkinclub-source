package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.ai.coach.briefing.BriefingResponse;
import com.checkinclub.checkinclub_back.domain.ai.coach.briefing.BriefingService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequiredArgsConstructor
public class BriefingController {

    private final BriefingService briefingService;

    // 오늘의 브리핑 받기. 하루 한 건을 저장하고, 컨디션 등이 바뀌면 다시 계산한다
    @PostMapping("/coach/briefing/today")
    public ResponseEntity<ApiResponse<BriefingResponse>> today() {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(ApiResponse.success(briefingService.today(userId), "오늘의 브리핑이에요."));
    }

    // 지난 브리핑 (최대 31일)
    @GetMapping("/coach/briefings")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> history(@RequestParam(defaultValue = "14") int days) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(ApiResponse.success(briefingService.history(userId, days), "지난 브리핑이에요."));
    }
}
