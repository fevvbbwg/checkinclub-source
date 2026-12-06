package com.checkinclub.checkinclub_back.domain.social.feedReaction.service;

import com.checkinclub.checkinclub_back.domain.personal.notification.enums.NotificationType;
import com.checkinclub.checkinclub_back.domain.personal.notification.service.NotificationCommandService;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.social.feed.entity.Feed;
import com.checkinclub.checkinclub_back.domain.social.feed.repository.FeedRepository;
import com.checkinclub.checkinclub_back.domain.social.feedReaction.dto.response.FeedReactionResult;
import com.checkinclub.checkinclub_back.domain.social.feedReaction.entity.FeedReaction;
import com.checkinclub.checkinclub_back.domain.social.feedReaction.enums.ReactionType;
import com.checkinclub.checkinclub_back.domain.social.feedReaction.repository.FeedReactionRepository;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import com.checkinclub.checkinclub_back.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class FeedReactionService {

    private final FeedReactionRepository feedReactionRepository;
    private final FeedRepository feedRepository;
    private final UserRepository userRepository;
    private final NotificationCommandService notificationCommandService;

    public FeedReactionResult toggleReaction(Long feedId, Long userId, ReactionType type) {
        Feed feed = feedRepository.findById(feedId)
                .orElseThrow(() -> new BusinessException(ErrorCode.FEED_NOT_FOUND));

        boolean existed = feedReactionRepository.existsByFeedIdAndUserIdAndReactionType(feedId, userId, type);

        if (existed) {
            feedReactionRepository.deleteByFeedIdAndUserIdAndReactionType(feedId, userId, type);
            if (type == ReactionType.LIKE) {
                feed.decrementLikes();
                feedRepository.save(feed);
            }
            return new FeedReactionResult(feedId, type, false);
        }

        User reactor = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

        feedReactionRepository.save(
                FeedReaction.builder()
                        .feed(feed)
                        .user(reactor)
                        .reactionType(type)
                        .build()
        );

        if (type == ReactionType.LIKE) {
            feed.incrementLikes();
            feedRepository.save(feed);
        }

        User owner = feed.getUser();
        if (!owner.getId().equals(userId)) {
            notificationCommandService.notify(
                    owner,
                    NotificationType.REACTION,
                    reactionTitle(type),
                    reactor.getNickname() + "님이 회원님의 피드에 " + reactionLabel(type) + "을(를) 남겼어요",
                    "/main/MainScreen"
            );
        }

        return new FeedReactionResult(feedId, type, true);
    }

    private String reactionTitle(ReactionType type) {
        return switch (type) {
            case LIKE -> "좋아요가 왔어요!";
            case CHEER -> "응원이 도착했어요!";
            case FIRE -> "불꽃 반응이 왔어요!";
            case BOOST -> "부스트가 도착했어요!";
        };
    }

    private String reactionLabel(ReactionType type) {
        return switch (type) {
            case LIKE -> "좋아요";
            case CHEER -> "응원";
            case FIRE -> "불꽃";
            case BOOST -> "부스트";
        };
    }
}
