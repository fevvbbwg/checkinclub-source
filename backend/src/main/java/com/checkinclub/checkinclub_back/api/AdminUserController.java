package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.personal.user.dto.response.AdminUserResponse;
import com.checkinclub.checkinclub_back.domain.personal.user.service.UserService;
import com.checkinclub.checkinclub_back.domain.adminconsole.service.AdminActionAuditService;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.response.CrewMyListResponse;
import com.checkinclub.checkinclub_back.domain.social.crew.service.CrewQueryService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Admin User", description = "관리자 전용 회원 관리 API")
@RestController
@RequestMapping("/api/admin/users")
@RequiredArgsConstructor
public class AdminUserController {

    private final UserService userService;
    private final AdminActionAuditService audit;
    private final CrewQueryService crewQueryService;


    @PostMapping
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public ResponseEntity<ApiResponse<AdminUserResponse>> createAdmin(@RequestBody CreateAdminInput input) {
        AdminUserResponse user = userService.createAdminUser(input.username(), input.email(), input.nickname(), input.password(), input.role());
        audit.record("관리자 계정 생성", "USER", user.getId(), user.getRole());
        return ResponseEntity.ok(ApiResponse.success(user, "관리자 계정 생성 성공"));
    }

    public record CreateAdminInput(String username, String email, String nickname, String password, String role) {}

    @PatchMapping("/{userId}/role")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public ResponseEntity<ApiResponse<AdminUserResponse>> updateAdminRole(@PathVariable Long userId, @RequestBody RoleInput input) {
        if (input == null) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "역할과 변경 사유를 입력하세요.");
        var updated = userService.updateAdminRole(userId, input.role(), input.reason());
        audit.record("관리자 역할 변경", "USER", userId, updated.getRole() + " · " + input.reason());
        return ResponseEntity.ok(ApiResponse.success(updated, "관리자 역할 변경 성공"));
    }

    public record RoleInput(String role, String reason) {}
    @Operation(summary = "전체 회원 목록 조회 (관리자용 페이징)")
    @GetMapping
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_ADMIN_READ_ONLY')")
    public ResponseEntity<ApiResponse<Page<AdminUserResponse>>> getAllUsersForAdmin(
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        Page<AdminUserResponse> responses = userService.getAdminUserList(search, pageable);
        return ResponseEntity.ok(ApiResponse.success(responses, "관리자 회원 목록 조회 성공"));
    }

    @Operation(summary = "특정 회원 상세 정보 조회")
    @GetMapping("/{userId}")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_ADMIN_READ_ONLY')")
    public ResponseEntity<ApiResponse<AdminUserResponse>> getUserDetailForAdmin(@PathVariable Long userId) {
        AdminUserResponse response = userService.getAdminUserDetail(userId);
        return ResponseEntity.ok(ApiResponse.success(response, "회원 상세 정보 조회 성공"));
    }

    @Operation(summary = "회원의 크루 참여 이력 조회")
    @GetMapping("/{userId}/crews")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_ADMIN_READ_ONLY')")
    public ResponseEntity<ApiResponse<java.util.List<CrewMyListResponse>>> getUserCrews(@PathVariable Long userId) {
        return ResponseEntity.ok(ApiResponse.success(crewQueryService.getMyCrews(userId, null), "회원 크루 이력 조회 성공"));
    }


    @PatchMapping("/{userId}/status")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public ResponseEntity<ApiResponse<AdminUserResponse>> updateUserStatus(@PathVariable Long userId, @RequestBody StatusInput input) {
        if (input == null || input.reason() == null || input.reason().isBlank()) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "회원 상태 변경 사유를 입력하세요.");
        var updated = userService.updateAdminUserStatus(userId, input.status(), input.reason());
        audit.record("회원 상태 변경", "USER", userId, input.reason());
        return ResponseEntity.ok(ApiResponse.success(updated, "회원 상태 변경 성공"));
    }

    public record StatusInput(String status, String reason) {}

    @PostMapping("/{userId}/rewards")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public ResponseEntity<ApiResponse<AdminUserResponse>> adjustRewards(@PathVariable Long userId, @RequestBody RewardInput input) {
        var updated = userService.adjustAdminUserRewards(userId, input.expDelta(), input.ptDelta(), input.reason());
        audit.record("회원 보상 조정", "USER", userId);
        return ResponseEntity.ok(ApiResponse.success(updated, "회원 보상 조정 성공"));
    }

    public record RewardInput(Integer expDelta, Integer ptDelta, String reason) {}
    @Operation(summary = "회원 강제 탈퇴 / 상태 변경")
    @DeleteMapping("/{userId}")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public ResponseEntity<ApiResponse<Void>> deleteUserByAdmin(@PathVariable Long userId, @RequestBody ActionReason input) {
        if (input == null || input.reason() == null || input.reason().isBlank()) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "회원 삭제 사유를 입력하세요.");
        userService.deleteUserByAdmin(userId);
        audit.record("회원 삭제", "USER", userId, input.reason());
        return ResponseEntity.ok(ApiResponse.success(null, "회원이 성공적으로 처리/삭제되었습니다."));
    }

    public record ActionReason(String reason) {}
}
