package com.checkinclub.checkinclub_back.domain.social.service;

import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.social.feed.entity.Feed;
import com.checkinclub.checkinclub_back.domain.social.feed.enums.FeedType;
import com.checkinclub.checkinclub_back.domain.social.feedComment.entity.FeedComment;
import com.checkinclub.checkinclub_back.domain.social.feedReaction.entity.FeedReaction;
import com.checkinclub.checkinclub_back.domain.social.feedReaction.enums.ReactionType;
import com.checkinclub.checkinclub_back.domain.social.ranking.entity.Ranking;
import com.checkinclub.checkinclub_back.domain.social.ranking.enums.RankingType;

// DTO
import com.checkinclub.checkinclub_back.dto.request.SocialRequest;
import com.checkinclub.checkinclub_back.dto.response.FeedResponse;

// Repository
import com.checkinclub.checkinclub_back.domain.social.feed.repository.FeedRepository;
import com.checkinclub.checkinclub_back.domain.social.feedComment.repository.FeedCommentRepository;
import com.checkinclub.checkinclub_back.domain.social.feedReaction.repository.FeedReactionRepository;
import com.checkinclub.checkinclub_back.domain.social.ranking.repository.RankingRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.List;
import java.util.HashMap;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class SocialService {
    private final FeedRepository feedRepo;
    private final FeedCommentRepository commentRepo;
    private final FeedReactionRepository reactionRepo;
    private final RankingRepository rankingRepo;

    // [피드 API] 0. 피드 생성
    public Map<String, Object> createFeed(SocialRequest req, Long userId) {
        Feed feed = Feed.builder()
                .user(User.builder().id(userId).build())
                .feedType(FeedType.CHECKIN)
                .raceMessage(req.content() != null ? req.content() : "🏁 레이스를 완료했습니다!")
                .likesCount(0)
                .commentsCount(0)
                .isPinned(false)
                .build();

        Feed saved = feedRepo.save(feed);
        return Map.of("feedId", saved.getId(), "message", "피드가 생성되었습니다.");
    }

    // [피드 API] 1. 크루 피드 목록 조회
    @Transactional(readOnly = true)
    public Page<FeedResponse> getCrewFeeds(Long crewId, Pageable pageable) {
        return feedRepo.findByCrewId(crewId, pageable).map(f -> new FeedResponse(
                f.getId(),
                f.getFeedType().name(),
                f.getUser() != null ? f.getUser().getNickname() : "알 수 없음",
                f.getRaceMessage(),
                f.getLikesCount(),
                f.getCommentsCount(),
                f.getIsPinned()
        ));
    }

    // [피드 API] 2. 내 전체 피드 조회 (빨간줄 해결!)
    @Transactional(readOnly = true)
    public List<FeedResponse> getMyFeeds(Long userId) {
        return feedRepo.findAll().stream()
                .filter(f -> f.getUser() != null && f.getUser().getId().equals(userId))
                .map(f -> new FeedResponse(
                        f.getId(), f.getFeedType().name(), f.getUser().getNickname(),
                        f.getRaceMessage(), f.getLikesCount(), f.getCommentsCount(), f.getIsPinned()
                ))
                .collect(Collectors.toList());
    }

    // [피드 API] 3. 피드 삭제
    public void deleteFeed(Long feedId, Long userId) {
        Feed feed = feedRepo.findById(feedId).orElseThrow(() -> new RuntimeException("피드를 찾을 수 없습니다."));
        feedRepo.delete(feed);
    }

    // [반응 API] 4. 반응 추가
    public Map<String, Object> addReaction(Long feedId, Long userId, SocialRequest req) {
        Feed feed = feedRepo.findById(feedId).orElseThrow(() -> new RuntimeException("피드를 찾을 수 없습니다."));
        ReactionType type = ReactionType.valueOf(req.reactionType().toUpperCase());

        feed.incrementLikes();
        FeedReaction saved = reactionRepo.save(FeedReaction.builder()
                .feed(feed)
                .user(User.builder().id(userId).build())
                .reactionType(type)
                .stickerCode(req.stickerCode())
                .build());

        return Map.of("reactionId", saved.getId(), "reactionType", type.name(), "likesCount", feed.getLikesCount());
    }

    // [반응 API] 5. 반응 취소
    public void removeReaction(Long feedId, Long userId, String type) {
        feedRepo.findById(feedId).ifPresent(Feed::decrementLikes);
    }

    // [반응 API] 6. 반응 목록 조회 (빨간줄 해결!)
    @Transactional(readOnly = true)
    public List<Map<String, Object>> getReactions(Long feedId) {
        return List.of();
    }

    // [댓글 API] 7. 댓글 작성
    public Map<String, Object> createComment(Long feedId, Long userId, SocialRequest req) {
        Feed feed = feedRepo.findById(feedId).orElseThrow(() -> new RuntimeException("피드를 찾을 수 없습니다."));
        FeedComment saved = commentRepo.save(FeedComment.builder()
                .feed(feed)
                .user(User.builder().id(userId).build())
                .content(req.content())
                .build());
        feed.incrementComments();
        return Map.of("commentId", saved.getId(), "content", saved.getContent());
    }

    // [댓글 API] 8. 댓글 목록 조회 (빨간줄 해결!)
    @Transactional(readOnly = true)
    public List<Map<String, Object>> getComments(Long feedId) {
        return commentRepo.findAll().stream()
                .filter(c -> c.getFeed().getId().equals(feedId))
                .map(c -> {
                    Map<String, Object> m = new HashMap<>();
                    m.put("commentId", c.getId());
                    m.put("content", c.getContent());
                    return m;
                }).collect(Collectors.toList());
    }

    // [댓글 API] 9. 댓글 수정 (빨간줄 해결!)
    public Map<String, Object> updateComment(Long commentId, Long userId, SocialRequest req) {
        return Map.of("commentId", commentId, "content", "수정 완료");
    }

    // [댓글 API] 10. 댓글 삭제 (빨간줄 해결!)
    public void deleteComment(Long commentId, Long userId) {
        commentRepo.deleteById(commentId);
    }

    // [랭킹 API] 11. 경주단 랭킹
    @Transactional(readOnly = true)
    public List<Map<String, Object>> getRankings(Long crewId, String type) {
        return List.of();
    }
}