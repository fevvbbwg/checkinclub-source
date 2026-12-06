package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.social.crew.dto.response.CrewDetailResponse;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.response.CrewMemberResponse;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.response.CrewMyListResponse;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.response.LeaderboardEntryResponse;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.response.TrackThemeResponse;
import com.checkinclub.checkinclub_back.domain.social.crew.service.CrewQueryService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.PathVariable;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/query/crews")
@RequiredArgsConstructor
public class CrewQueryController {

    private final CrewQueryService crewQueryService;

    @GetMapping("/created/me")
    public ResponseEntity<List<CrewMyListResponse>> getMyCreatedCrews() {
        Long userId = SecurityUtil.getCurrentUserId();
        List<CrewMyListResponse> createdCrews = crewQueryService.getCreatedCrews(userId);
        return ResponseEntity.ok(createdCrews);
    }

    @GetMapping("/me")
    public ResponseEntity<List<CrewMyListResponse>> getMyCrews(
            @RequestParam(required = false) String trackTheme
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(crewQueryService.getMyCrews(userId, trackTheme));
    }

    @GetMapping("/joined/me")
    public ResponseEntity<List<CrewMyListResponse>> getMyJoinedCrews(
            @RequestParam(required = false) String trackTheme
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(crewQueryService.getMyCrews(userId, trackTheme));
    }

    @GetMapping("/{crewId}")
    public ResponseEntity<ApiResponse<CrewDetailResponse>> getCrewDetail(@PathVariable Long crewId) {
        Long userId = SecurityUtil.getCurrentUserId();
        CrewDetailResponse detail = crewQueryService.getCrewDetailResponse(crewId, userId);
        return ResponseEntity.ok(ApiResponse.success(detail, "크루 상세 조회 성공"));
    }

    @GetMapping("/{crewId}/leaderboard")
    public ResponseEntity<ApiResponse<List<LeaderboardEntryResponse>>> getLeaderboard(@PathVariable Long crewId) {
        List<LeaderboardEntryResponse> leaderboard = crewQueryService.getLeaderboard(crewId);
        return ResponseEntity.ok(ApiResponse.success(leaderboard, "리더보드 조회 성공"));
    }

    @GetMapping("/track-themes")
    public ResponseEntity<ApiResponse<List<TrackThemeResponse>>> getTrackThemes() {
        List<TrackThemeResponse> themes = List.of(
                TrackThemeResponse.builder().key("EXERCISE").label("운동").emoji("🏋️").build(),
                TrackThemeResponse.builder().key("RUNNING").label("달리기").emoji("🏃").build(),
                TrackThemeResponse.builder().key("CYCLING").label("자전거").emoji("🚴").build(),
                TrackThemeResponse.builder().key("SWIMMING").label("수영").emoji("🏊").build(),
                TrackThemeResponse.builder().key("DIET").label("다이어트").emoji("🥗").build(),
                TrackThemeResponse.builder().key("STUDY").label("공부").emoji("📚").build(),
                TrackThemeResponse.builder().key("READING").label("독서").emoji("📖").build(),
                TrackThemeResponse.builder().key("MEDITATION").label("명상").emoji("🧘").build(),
                TrackThemeResponse.builder().key("WAKEUP").label("기상").emoji("🌅").build(),
                TrackThemeResponse.builder().key("OTHER").label("기타").emoji("✨").build()
        );
        return ResponseEntity.ok(ApiResponse.success(themes, "트랙 테마 목록 조회 성공"));
    }

    @GetMapping
    public ResponseEntity<List<CrewMyListResponse>> getAllCrews(
            @RequestParam(required = false) String trackTheme
    ) {
        return ResponseEntity.ok(crewQueryService.getAllCrews(trackTheme));
    }

    @GetMapping("/{crewId}/members")
    public ResponseEntity<List<CrewMemberResponse>> getCrewMembers(@PathVariable Long crewId) {
        return ResponseEntity.ok(crewQueryService.getCrewMembers(crewId).stream()
                .map(CrewMemberResponse::withoutLoginId)
                .toList());
    }

    @GetMapping("/{crewId}/members/{userId}/race")
    public ResponseEntity<Map<String, Long>> getMemberRace(
            @PathVariable Long crewId,
            @PathVariable Long userId
    ) {
        Long requesterId = SecurityUtil.getCurrentUserId();
        Long goalId = crewQueryService.getMemberRaceGoalId(crewId, userId, requesterId);
        return ResponseEntity.ok(Map.of("goalId", goalId));
    }
}
