package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.dto.request.AdditionalSurveyRequest;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.dto.response.AdditionalSurveyResponse;
import com.checkinclub.checkinclub_back.domain.personal.userContext.dto.request.UserContextRequest;
import com.checkinclub.checkinclub_back.domain.personal.userContext.dto.response.UserContextResponse;
import com.checkinclub.checkinclub_back.domain.personal.userContext.service.UserContextService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/users/context")
@RequiredArgsConstructor
public class UserContextController {

    private final UserContextService userContextService;


    @PostMapping
    public ResponseEntity<ApiResponse<UserContextResponse>> saveContext(
            @RequestBody UserContextRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        UserContextResponse response = userContextService.saveOrUpdate(userId, request);
        return ResponseEntity.ok(ApiResponse.success(response, "설문이 저장되었어요!"));
    }


    @GetMapping
    public ResponseEntity<ApiResponse<UserContextResponse>> getContext() {
        Long userId = SecurityUtil.getCurrentUserId();
        UserContextResponse response = userContextService.getContext(userId);
        return ResponseEntity.ok(ApiResponse.success(response, "컨텍스트 조회 성공"));
    }

    @PostMapping("/survey/additional")
    public ResponseEntity<ApiResponse<AdditionalSurveyResponse>> generateAdditionalSurvey(
            @RequestBody AdditionalSurveyRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        AdditionalSurveyResponse response = userContextService.generateAdditionalSurvey(userId, request);
        return ResponseEntity.ok(ApiResponse.success(response, "추가 설문이 생성되었어요!"));
    }
}