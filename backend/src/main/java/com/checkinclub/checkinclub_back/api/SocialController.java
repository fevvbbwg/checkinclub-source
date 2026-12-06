package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.social.service.SocialService;
import com.checkinclub.checkinclub_back.dto.request.SocialRequest;
import com.checkinclub.checkinclub_back.dto.response.FeedResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class SocialController {

    private final SocialService socialService;

    // --- [ 피드 API ] ---

    // 0. 피드 생성 (POST /api/feeds) - 테스트용 필수 API
    @PostMapping("/feeds")
    public ResponseEntity<?> createFeed(@RequestBody SocialRequest req) {
        // 현재 로그인 로직이 없으므로 임시로 유저 ID 1L 사용
        return ResponseEntity.ok(socialService.createFeed(req, 1L));
    }

    // 1. 크루 피드 목록 조회 (GET /api/crew/{crewId}/feeds)
    @GetMapping("/crew/{crewId}/feeds")
    public ResponseEntity<Page<FeedResponse>> getCrewFeeds(
            @PathVariable Long crewId,
            Pageable pageable) {
        return ResponseEntity.ok(socialService.getCrewFeeds(crewId, pageable));
    }

    // 2. 내 전체 피드 조회 (GET /api/feeds) - 명세서 기반 추가
    @GetMapping("/feeds")
    public ResponseEntity<?> getMyFeeds() {
        // 현재 유저 1L 기준으로 조회하는 로직 (Service에 구현 필요)
        return ResponseEntity.ok(socialService.getMyFeeds(1L));
    }

    // 3. 피드 삭제 (DELETE /api/feeds/{feedId})
    @DeleteMapping("/feeds/{feedId}")
    public ResponseEntity<?> deleteFeed(@PathVariable Long feedId) {
        socialService.deleteFeed(feedId, 1L);
        return ResponseEntity.ok(Map.of("message", "피드가 삭제되었습니다"));
    }


    // --- [ 반응 API ] ---

    // 4. 반응 추가 (POST /api/feeds/{feedId}/reactions)
    @PostMapping("/feeds/{feedId}/reactions")
    public ResponseEntity<?> addReaction(
            @PathVariable Long feedId,
            @RequestBody SocialRequest req) {
        return ResponseEntity.ok(socialService.addReaction(feedId, 1L, req));
    }

    // 5. 반응 취소 (DELETE /api/feeds/{feedId}/reactions)
    @DeleteMapping("/feeds/{feedId}/reactions")
    public ResponseEntity<?> removeReaction(
            @PathVariable Long feedId,
            @RequestParam String type) {
        socialService.removeReaction(feedId, 1L, type);
        return ResponseEntity.ok(Map.of("message", "반응이 취소되었습니다"));
    }

    // 6. 반응 목록 조회 (GET /api/feeds/{feedId}/reactions) - 명세서 기반 추가
    @GetMapping("/feeds/{feedId}/reactions")
    public ResponseEntity<?> getReactions(@PathVariable Long feedId) {
        return ResponseEntity.ok(socialService.getReactions(feedId));
    }


    // --- [ 댓글 API ] ---

    // 7. 댓글 작성 (POST /api/feeds/{feedId}/comments)
    @PostMapping("/feeds/{feedId}/comments")
    public ResponseEntity<?> addComment(
            @PathVariable Long feedId,
            @RequestBody SocialRequest req) {
        return ResponseEntity.ok(socialService.createComment(feedId, 1L, req));
    }

    // 8. 댓글 목록 조회 (GET /api/feeds/{feedId}/comments) - [아까 에러났던 부분 해결!]
    @GetMapping("/feeds/{feedId}/comments")
    public ResponseEntity<?> getComments(@PathVariable Long feedId) {
        return ResponseEntity.ok(socialService.getComments(feedId));
    }

    // 9. 댓글 수정 (PUT /api/feeds/comments/{commentId})
    @PutMapping("/feeds/comments/{commentId}")
    public ResponseEntity<?> updateComment(
            @PathVariable Long commentId,
            @RequestBody SocialRequest req) {
        return ResponseEntity.ok(socialService.updateComment(commentId, 1L, req));
    }

    // 10. 댓글 삭제 (DELETE /api/feeds/comments/{commentId})
    @DeleteMapping("/feeds/comments/{commentId}")
    public ResponseEntity<?> deleteComment(@PathVariable Long commentId) {
        socialService.deleteComment(commentId, 1L);
        return ResponseEntity.ok(Map.of("message", "댓글이 삭제되었습니다"));
    }


    // --- [ 랭킹 API ] ---

    // 11. 경주단 랭킹 및 기간별 랭킹 조회 (GET /api/crew/{crewId}/rankings)
    @GetMapping("/crew/{crewId}/rankings")
    public ResponseEntity<?> getRankings(
            @PathVariable Long crewId,
            @RequestParam(defaultValue = "WEEKLY") String type) {
        return ResponseEntity.ok(socialService.getRankings(crewId, type));
    }
}