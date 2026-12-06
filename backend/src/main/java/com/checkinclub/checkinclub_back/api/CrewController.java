package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.social.crew.dto.request.CrewCreateRequest;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.request.CrewInviteCreateRequest;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.request.CrewJoinByInviteRequest;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.request.CrewJoinRequest;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.response.CrewCreateResponse;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.response.CrewInviteResponse;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.response.CrewJoinResponse;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.response.CrewLeaveResponse;
import com.checkinclub.checkinclub_back.domain.social.crew.service.CrewCommandService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/crew")
@RequiredArgsConstructor
public class CrewController {

    private final CrewCommandService crewCommandService;

    @PostMapping
    public ResponseEntity<ApiResponse<CrewCreateResponse>> createCrew(
            @Valid @RequestBody CrewCreateRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        CrewCreateResponse response = crewCommandService.createCrew(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(response, "크루를 생성했습니다."));
    }

    @PostMapping("/{crewId}/invites")
    public ResponseEntity<ApiResponse<CrewInviteResponse>> createInvite(
            @PathVariable Long crewId,
            @Valid @RequestBody CrewInviteCreateRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        CrewInviteResponse response = crewCommandService.createInvite(userId, crewId, request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(response, "초대 코드를 생성했습니다."));
    }

    @PostMapping("/join/invite")
    public ResponseEntity<ApiResponse<CrewJoinResponse>> joinByInvite(
            @Valid @RequestBody CrewJoinByInviteRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        CrewJoinResponse response = crewCommandService.joinByInvite(userId, request);
        return ResponseEntity.ok(ApiResponse.success(response, "크루에 가입했습니다."));
    }

    @PostMapping("/{crewId}/join")
    public ResponseEntity<ApiResponse<CrewJoinResponse>> joinCrew(
            @PathVariable Long crewId,
            @RequestBody(required = false) CrewJoinRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        CrewJoinResponse response = crewCommandService.joinCrew(userId, crewId, request);
        return ResponseEntity.ok(ApiResponse.success(response, "크루 합류 및 행동 목표 설계가 완료되었습니다!"));
    }

    @PostMapping("/{crewId}/leave")
    public ResponseEntity<ApiResponse<CrewLeaveResponse>> leaveCrew(@PathVariable Long crewId) {
        Long userId = SecurityUtil.getCurrentUserId();
        CrewLeaveResponse response = crewCommandService.leaveCrew(userId, crewId);
        return ResponseEntity.ok(ApiResponse.success(response, response.getMessage()));
    }

    @PostMapping("/{crewId}/kick/{userId}")
    public ResponseEntity<ApiResponse<Void>> kickMember(
            @PathVariable Long crewId,
            @PathVariable Long userId
    ) {
        Long leaderId = SecurityUtil.getCurrentUserId();
        crewCommandService.kickMember(leaderId, crewId, userId);
        return ResponseEntity.ok(ApiResponse.success(null, "멤버를 추방했습니다."));
    }
}
