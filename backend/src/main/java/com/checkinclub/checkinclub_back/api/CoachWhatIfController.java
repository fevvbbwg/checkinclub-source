package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.ai.coach.whatif.WhatIfResponse;
import com.checkinclub.checkinclub_back.domain.ai.coach.whatif.WhatIfService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

// 지우기는 다른 기억과 같이 DELETE /coach/memories/{memoryId}
@RestController
@RequiredArgsConstructor
public class CoachWhatIfController {

    private final WhatIfService whatIfService;

    public record PlanRequest(String reason, String when, String then) {}

    @GetMapping("/coach/what-if")
    public ResponseEntity<ApiResponse<WhatIfResponse>> view() {
        return ResponseEntity.ok(ApiResponse.success(whatIfService.view(SecurityUtil.getCurrentUserId()), "만약 플랜이에요."));
    }

    @PostMapping("/coach/what-if")
    public ResponseEntity<ApiResponse<WhatIfResponse.PlanView>> add(@RequestBody PlanRequest request) {
        WhatIfResponse.PlanView plan = whatIfService.add(SecurityUtil.getCurrentUserId(), request.reason(), request.when(), request.then());
        return ResponseEntity.ok(ApiResponse.success(plan, "만약 플랜에 추가했어요."));
    }
}
