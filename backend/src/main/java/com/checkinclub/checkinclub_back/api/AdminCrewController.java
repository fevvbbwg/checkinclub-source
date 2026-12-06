package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.social.crew.dto.response.CrewSummaryResponse;
import com.checkinclub.checkinclub_back.domain.social.crew.service.CrewCommandService;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.response.CrewDetailResponse;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.response.CrewMemberResponse;
import com.checkinclub.checkinclub_back.domain.social.crew.service.CrewQueryService;
import com.checkinclub.checkinclub_back.domain.social.crew.repository.CrewRepository;
import com.checkinclub.checkinclub_back.domain.social.feed.repository.FeedRepository;
import com.checkinclub.checkinclub_back.domain.social.crewNotice.dto.response.CrewNoticeResponse;
import com.checkinclub.checkinclub_back.domain.social.crewNotice.service.CrewNoticeService;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import com.checkinclub.checkinclub_back.domain.adminconsole.service.AdminActionAuditService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import java.util.Map;
import java.time.LocalDate;
import org.springframework.data.domain.Page;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Admin Crew", description = "관리자 전용 크루 관리 API")
@RestController
@RequestMapping("/api/admin/crews")
@RequiredArgsConstructor
public class AdminCrewController {

    private final CrewCommandService crewCommandService;
    private final CrewQueryService crewQueryService;
    private final CrewNoticeService crewNoticeService;
    private final AdminActionAuditService audit;
    private final JdbcTemplate jdbc;
    private final CrewRepository crewRepository;
    private final FeedRepository feedRepository;

    @GetMapping("/{crewId}/feeds")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_ADMIN_READ_ONLY')")
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<Page<AdminCrewFeed>>> getCrewFeeds(
            @PathVariable Long crewId,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        if (!crewRepository.existsById(crewId)) throw new IllegalArgumentException("크루를 찾을 수 없습니다.");
        Page<AdminCrewFeed> response = feedRepository.findByCrewId(crewId, pageable).map(feed -> new AdminCrewFeed(
                feed.getId(), feed.getFeedType().name(), feed.getUser().getUsername(),
                feed.getRaceMessage() == null ? feed.getContent() : feed.getRaceMessage(),
                feed.getLikesCount(), feed.getCommentsCount(), feed.getIsPinned()));
        return ResponseEntity.ok(ApiResponse.success(response, "관리자 크루 피드 조회 성공"));
    }

    public record AdminCrewFeed(Long feedId, String feedType, String username, String raceMessage,
                                Integer likesCount, Integer commentsCount, Boolean isPinned) {}

    @GetMapping("/overview")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_ADMIN_READ_ONLY')")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> overview() {
        LocalDate from = LocalDate.now().minusDays(6);
        List<Map<String, Object>> result = jdbc.queryForList("""
                select w.workspace_id as "crewId",
                  (select count(*) from checkins c join actions a on a.action_id = c.action_id
                   join goals g on g.goal_id = a.goal_id where g.workspace_id = w.workspace_id and c.checkin_date >= ?) as "recentCheckins",
                  (select count(distinct c.user_id) from checkins c join actions a on a.action_id = c.action_id
                   join goals g on g.goal_id = a.goal_id where g.workspace_id = w.workspace_id and c.checkin_date >= ?) as "activeMembers",
                  (select count(*) from admin_console_records r where r.record_type = 'REPORT' and r.status in ('OPEN','IN_PROGRESS')
                   and ((r.title like 'CREW #%' and r.related_id = w.workspace_id)
                   or (r.title like 'CHECKIN #%' and exists (
                     select 1 from checkins c join actions a on a.action_id = c.action_id
                     join goals g on g.goal_id = a.goal_id where c.checkin_id = r.related_id and g.workspace_id = w.workspace_id)))) as "openReports"
                from workspaces w
                """, from, from);
        return ResponseEntity.ok(ApiResponse.success(result, "크루 운영 현황 조회 성공"));
    }

    @Operation(summary = "전체 크루 목록 조회 (관리자용 페이징/검색)")
    @GetMapping
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_ADMIN_READ_ONLY')")
    public ResponseEntity<ApiResponse<Page<CrewSummaryResponse>>> getAllCrewsForAdmin(
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        Page<CrewSummaryResponse> response = crewCommandService.getAdminCrewList(search, pageable);
        return ResponseEntity.ok(ApiResponse.success(response, "관리자 크루 목록 조회 성공"));
    }

    @GetMapping("/{crewId}/details")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_ADMIN_READ_ONLY')")
    public ResponseEntity<ApiResponse<CrewDetailResponse>> getCrewDetails(@PathVariable Long crewId) {
        return ResponseEntity.ok(ApiResponse.success(crewQueryService.getCrewDetailResponse(crewId, SecurityUtil.getCurrentUserId()), "크루 상세 조회 성공"));
    }

    @GetMapping("/{crewId}/members")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_ADMIN_READ_ONLY')")
    public ResponseEntity<ApiResponse<List<CrewMemberResponse>>> getCrewMembers(@PathVariable Long crewId) {
        return ResponseEntity.ok(ApiResponse.success(crewQueryService.getCrewMembers(crewId), "크루 회원 조회 성공"));
    }

    @GetMapping("/{crewId}/notices")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_ADMIN_READ_ONLY')")
    public ResponseEntity<ApiResponse<List<CrewNoticeResponse>>> getCrewNotices(@PathVariable Long crewId) {
        return ResponseEntity.ok(ApiResponse.success(crewNoticeService.getNoticesForAdmin(crewId), "크루 공지 조회 성공"));
    }

    @Operation(summary = "크루 강제 폐쇄/삭제")
    @DeleteMapping("/{crewId}")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public ResponseEntity<ApiResponse<Void>> deleteCrewByAdmin(@PathVariable Long crewId) {
        crewCommandService.deleteCrewByAdmin(crewId);
        audit.record("크루 삭제", "CREW", crewId);
        return ResponseEntity.ok(ApiResponse.success(null, "크루가 성공적으로 삭제되었습니다."));
    }
}
