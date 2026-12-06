package com.checkinclub.checkinclub_back.domain.social.feedComment.service;

import com.checkinclub.checkinclub_back.domain.personal.notification.enums.NotificationType;
import com.checkinclub.checkinclub_back.domain.personal.notification.service.NotificationCommandService;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.social.feed.entity.Feed;
import com.checkinclub.checkinclub_back.domain.social.feed.repository.FeedRepository;
import com.checkinclub.checkinclub_back.domain.social.feedComment.dto.request.FeedCommentRequest;
import com.checkinclub.checkinclub_back.domain.social.feedComment.dto.response.FeedCommentResponse;
import com.checkinclub.checkinclub_back.domain.social.feedComment.entity.FeedComment;
import com.checkinclub.checkinclub_back.domain.social.feedComment.repository.FeedCommentRepository;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import com.checkinclub.checkinclub_back.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class FeedCommentService {

    private final FeedCommentRepository feedCommentRepository;
    private final FeedRepository feedRepository;
    private final UserRepository userRepository;
    private final NotificationCommandService notificationCommandService;

    public FeedCommentResponse addComment(Long feedId, Long userId, FeedCommentRequest request) {
        Feed feed = feedRepository.findById(feedId)
                .orElseThrow(() -> new BusinessException(ErrorCode.FEED_NOT_FOUND));

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

        FeedComment saved = feedCommentRepository.save(
                FeedComment.builder()
                        .feed(feed)
                        .user(user)
                        .content(request.getContent().trim())
                        .build()
        );

        feed.incrementComments();
        feedRepository.save(feed);

        User owner = feed.getUser();
        if (!owner.getId().equals(userId)) {
            notificationCommandService.notify(
                    owner,
                    NotificationType.COMMENT,
                    "새 댓글이 달렸어요",
                    user.getNickname() + "님이 회원님의 피드에 댓글을 남겼어요",
                    "/main/MainScreen"
            );
        }

        return FeedCommentResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<FeedCommentResponse> getComments(Long feedId) {
        return feedCommentRepository.findByFeedIdAndParentCommentIsNull(feedId).stream()
                .map(FeedCommentResponse::from)
                .toList();
    }

    public void deleteComment(Long commentId, Long userId) {
        FeedComment comment = feedCommentRepository.findById(commentId)
                .orElseThrow(() -> new BusinessException(ErrorCode.COMMENT_NOT_FOUND));

        if (!comment.getUser().getId().equals(userId)) {
            throw new BusinessException(ErrorCode.PERMISSION_DENIED);
        }

        Feed feed = comment.getFeed();
        feed.decrementComments();
        feedRepository.save(feed);

        feedCommentRepository.delete(comment);
    }
}
