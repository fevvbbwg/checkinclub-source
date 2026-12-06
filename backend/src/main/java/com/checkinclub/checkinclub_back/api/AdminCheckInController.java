package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response.CheckInFeedResponse;
import com.checkinclub.checkinclub_back.domain.personal.checkin.service.CheckInService;
import com.checkinclub.checkinclub_back.domain.personal.checkin.service.CheckInCommentService;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInCommentRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response.CheckInCommentResponse;
import com.checkinclub.checkinclub_back.domain.adminconsole.service.AdminActionAuditService;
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

@Tag(name = "Admin Check-in", description = "관리자 전용 체크인/피드 관리 API")
@RestController
@RequestMapping("/api/admin/checkins")
@RequiredArgsConstructor
public class AdminCheckInController {

    private final CheckInService checkInService;
    private final AdminActionAuditService audit;
    private final CheckInCommentService commentService;
    private final CheckInCommentRepository commentRepository;

    @Operation(summary = "전체 체크인 목록 조회 (관리자용 페이징)")
    @GetMapping
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_ADMIN_READ_ONLY')")
    public ResponseEntity<ApiResponse<Page<CheckInFeedResponse>>> getAllCheckIns(
            @RequestParam(required = false, defaultValue = "ALL") String filter,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        // 관리자 전용 전체 피드/체크인 조회 메서드호출 (페이징 적용)
        Page<CheckInFeedResponse> response = checkInService.getAdminCheckInList(filter, pageable);
        return ResponseEntity.ok(ApiResponse.success(response, "관리자 체크인 목록 조회 성공"));
    }

    @Operation(summary = "특정 회원의 체크인 이력 조회")
    @GetMapping("/users/{userId}")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_ADMIN_READ_ONLY')")
    public ResponseEntity<ApiResponse<Page<CheckInFeedResponse>>> getUserCheckIns(
            @PathVariable Long userId,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        Page<CheckInFeedResponse> response = checkInService.getAdminUserCheckIns(userId, pageable);
        return ResponseEntity.ok(ApiResponse.success(response, "회원 체크인 이력 조회 성공"));
    }

    @Operation(summary = "특정 크루의 체크인 이력 조회")
    @GetMapping("/crews/{crewId}")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_ADMIN_READ_ONLY')")
    public ResponseEntity<ApiResponse<Page<CheckInFeedResponse>>> getCrewCheckIns(
            @PathVariable Long crewId,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        Page<CheckInFeedResponse> response = checkInService.getAdminCrewCheckIns(crewId, pageable);
        return ResponseEntity.ok(ApiResponse.success(response, "크루 체크인 이력 조회 성공"));
    }

    @Operation(summary = "체크인 상세 조회")
    @GetMapping("/{checkInId}")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_ADMIN_READ_ONLY')")
    public ResponseEntity<ApiResponse<CheckInFeedResponse>> getCheckInDetail(@PathVariable Long checkInId) {
        return ResponseEntity.ok(ApiResponse.success(checkInService.getAdminCheckInDetail(checkInId), "체크인 상세 조회 성공"));
    }

    @Operation(summary = "부적절한 체크인 삭제/숨김 처리")
    @DeleteMapping("/{checkInId}")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public ResponseEntity<ApiResponse<Void>> deleteCheckInByAdmin(@PathVariable Long checkInId, @RequestBody ActionReason input) {
        String reason = requireReason(input == null ? null : input.reason());
        checkInService.deleteCheckInByAdmin(checkInId);
        audit.record("체크인 삭제", "CHECKIN", checkInId, reason);
        return ResponseEntity.ok(ApiResponse.success(null, "체크인이 성공적으로 삭제/블라인드 처리되었습니다."));
    }

    @GetMapping("/{checkInId}/comments")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_ADMIN_READ_ONLY')")
    public ResponseEntity<ApiResponse<java.util.List<CheckInCommentResponse>>> getAdminComments(@PathVariable Long checkInId) {
        return ResponseEntity.ok(ApiResponse.success(commentService.getComments(checkInId, null), "관리자 댓글 조회 성공"));
    }

    @DeleteMapping("/comments/{commentId}")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public ResponseEntity<ApiResponse<Void>> deleteCommentByAdmin(@PathVariable Long commentId, @RequestBody ActionReason input) {
        String reason = requireReason(input == null ? null : input.reason());
        var comment = commentRepository.findById(commentId).orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "댓글을 찾을 수 없습니다."));
        Long checkInId = comment.getCheckIn().getId();
        commentService.deleteCommentByAdmin(commentId);
        audit.record("체크인 댓글 삭제", "CHECKIN", checkInId, "댓글 #" + commentId + " · " + reason);
        return ResponseEntity.ok(ApiResponse.success(null, "댓글을 삭제했습니다."));
    }

    private static String requireReason(String reason) {
        if (reason == null || reason.isBlank()) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "조치 사유를 입력하세요.");
        return reason.trim();
    }

    public record ActionReason(String reason) {}
}
