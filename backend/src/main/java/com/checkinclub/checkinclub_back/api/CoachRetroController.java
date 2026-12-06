package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.ai.coach.retro.RetroResponse;
import com.checkinclub.checkinclub_back.domain.ai.coach.retro.RetroService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class CoachRetroController {

    private final RetroService retroService;

    /** best · hard 는 고를 거리 중 하나이거나 null(잘 모르겠어요), change 는 KEEP / REDUCE / MOVE */
    public record RetroRequest(String best, String hard, String reason, String change) {}

    @GetMapping("/coach/retrospect")
    public ResponseEntity<ApiResponse<RetroResponse>> view() {
        return ResponseEntity.ok(ApiResponse.success(retroService.view(SecurityUtil.getCurrentUserId()), "주간 회고예요."));
    }

    @PostMapping("/coach/retrospect")
    public ResponseEntity<ApiResponse<RetroResponse.Result>> submit(@RequestBody RetroRequest request) {
        RetroResponse.Result result = retroService.submit(SecurityUtil.getCurrentUserId(),
                request.best(), request.hard(), request.reason(), request.change());
        return ResponseEntity.ok(ApiResponse.success(result, "다음 주에 반영할게요."));
    }
}
