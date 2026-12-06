package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.personal.profile.dto.request.ProfileUpdateDto;
import com.checkinclub.checkinclub_back.domain.personal.profile.dto.response.ProfileResponse;
import com.checkinclub.checkinclub_back.domain.personal.profile.service.ProfileQueryService;
import com.checkinclub.checkinclub_back.service.ProfileService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/profile")
@RequiredArgsConstructor
public class ProfileQueryController {

    private final ProfileQueryService profileQueryService;
    private final ProfileService profileService;

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<ProfileResponse>> getMyProfile() {
        Long userId = SecurityUtil.getCurrentUserId();
        ProfileResponse response = profileQueryService.getMyProfile(userId);
        return ResponseEntity.ok(ApiResponse.success(response, "프로필 정보를 조회했습니다."));
    }

    @PatchMapping("/me")
    public ResponseEntity<ApiResponse<ProfileResponse>> updateMyProfile(@RequestBody ProfileUpdateDto updateDto) {
        Long userId = SecurityUtil.getCurrentUserId();
        profileService.updateProfile(userId, updateDto);
        ProfileResponse response = profileQueryService.getMyProfile(userId);
        return ResponseEntity.ok(ApiResponse.success(response, "프로필이 업데이트되었습니다."));
    }
}
