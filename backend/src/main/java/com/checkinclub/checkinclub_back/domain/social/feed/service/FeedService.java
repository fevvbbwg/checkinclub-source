package com.checkinclub.checkinclub_back.domain.social.feed.service;

import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.social.feed.dto.request.FeedCreateRequest;
import com.checkinclub.checkinclub_back.domain.social.feed.entity.Feed;
import com.checkinclub.checkinclub_back.domain.social.feed.repository.FeedRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class FeedService {

    private final FeedRepository feedRepository;
    private final UserRepository userRepository;

    /**
     * 피드 생성 로직 (Create)
     */
    public Long createFeed(FeedCreateRequest request, Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 사용자입니다."));

        Feed feed = Feed.builder()
                .content(request.getContent())
                .feedType(request.getFeedType())
                .user(user)
                .build();

        return feedRepository.save(feed).getId();
    }

    /**
     * 피드 수정 로직 (Update)
     */
    @Transactional
    public void updateFeed(Long feedId, String content, Long userId) {
        Feed feed = feedRepository.findById(feedId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 피드입니다."));

        // 작성자 본인 확인
        if (!feed.getUser().getId().equals(userId)) {
            throw new IllegalStateException("수정 권한이 없습니다.");
        }

        // 엔티티의 content 수정
        feed.setContent(content);
    }

    /**
     * 피드 삭제 로직 (Delete)
     */
    public void deleteFeed(Long feedId, Long userId) {
        Feed feed = feedRepository.findById(feedId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 피드입니다."));

        // 작성자 본인 확인
        if (!feed.getUser().getId().equals(userId)) {
            throw new IllegalStateException("삭제 권한이 없습니다.");
        }

        feedRepository.delete(feed);
    }
}