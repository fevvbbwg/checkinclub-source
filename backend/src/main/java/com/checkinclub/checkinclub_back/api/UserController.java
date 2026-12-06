package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.personal.goal.dto.response.GoalHistoryResponse;
import com.checkinclub.checkinclub_back.domain.personal.goal.service.GoalMedalService;
import com.checkinclub.checkinclub_back.domain.personal.user.dto.request.FindIdRequest;
import com.checkinclub.checkinclub_back.domain.personal.user.dto.request.FindPasswordRequest;
import com.checkinclub.checkinclub_back.domain.personal.user.dto.request.PasswordResetCodeRequest;
import com.checkinclub.checkinclub_back.domain.personal.user.dto.request.LoginRequest;
import com.checkinclub.checkinclub_back.domain.personal.user.dto.request.PushTokenRequest;
import com.checkinclub.checkinclub_back.domain.personal.user.dto.request.SignupRequest;
import com.checkinclub.checkinclub_back.domain.personal.user.dto.response.FindIdResponse;
import com.checkinclub.checkinclub_back.domain.personal.user.dto.response.FindPasswordResponse;
import com.checkinclub.checkinclub_back.domain.personal.user.dto.response.LogoutResponse;
import com.checkinclub.checkinclub_back.domain.personal.user.dto.response.UserResponse;
import com.checkinclub.checkinclub_back.domain.personal.user.service.UserService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.CustomUserDetails;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;
    private final GoalMedalService goalMedalService;

    @PostMapping("/signup")
    public ApiResponse<UserResponse> signup(@Valid @RequestBody SignupRequest signupRequest) {
        UserResponse response = userService.createUser(signupRequest);
        return ApiResponse.raceSuccess(response, "회원가입이 완료되었습니다.");
    }

    @PostMapping("/login")
    public ResponseEntity<UserResponse> login(@Valid @RequestBody LoginRequest loginRequest) {
        UserResponse response = userService.login(loginRequest);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/find-id")
    public ApiResponse<FindIdResponse> findId(@Valid @RequestBody FindIdRequest request) {
        FindIdResponse response = userService.findId(request);
        return ApiResponse.success(response, "아이디 조회가 완료되었습니다.");
    }

    // 비밀번호 재설정 1단계: 아이디·전화번호가 맞으면 가입 이메일로 인증번호 발송 (가입 여부는 응답으로 드러내지 않음)
    @PostMapping("/reset-password/code")
    public ApiResponse<Void> sendPasswordResetCode(@Valid @RequestBody PasswordResetCodeRequest request) {
        userService.sendPasswordResetCode(request);
        return ApiResponse.success(null, "정보가 맞다면 가입하신 이메일로 인증번호를 보냈어요.");
    }

    // 2단계: 인증번호 + 새 비밀번호
    @PostMapping("/reset-password")
    public ApiResponse<FindPasswordResponse> resetPassword(@Valid @RequestBody FindPasswordRequest request) {
        FindPasswordResponse response = userService.resetPassword(request);
        return ApiResponse.success(response, "비밀번호가 재설정되었습니다.");
    }

    @PostMapping("/me/push-token")
    public ResponseEntity<Void> updatePushToken(@RequestBody PushTokenRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        userService.updatePushToken(userId, request.getPushToken());
        return ResponseEntity.ok().build();
    }

    @GetMapping("/{userId}/goals/history")
    public ApiResponse<GoalHistoryResponse> getGoalHistory(
            @PathVariable Long userId,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        boolean isAdmin = currentUser.getAuthorities().contains(new SimpleGrantedAuthority("ROLE_ADMIN"));
        if (!isAdmin && !currentUser.getUserId().equals(userId)) {
            throw new AccessDeniedException("본인의 목표 이력만 조회할 수 있습니다.");
        }
        GoalHistoryResponse response = goalMedalService.getGoalHistory(userId);
        return ApiResponse.success(response, "유저 레이스 이력을 조회했습니다.");
    }

    @GetMapping("/test")
    public ResponseEntity<String> test() {
        return ResponseEntity.ok("인증된 사용자만 접근 가능합니다.");
    }

    @PostMapping("/logout")
    public ApiResponse<LogoutResponse> logout() {
        return ApiResponse.success(new LogoutResponse(true), "로그아웃이 완료되었습니다.");
    }
}