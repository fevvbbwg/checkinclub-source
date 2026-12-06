package com.checkinclub.checkinclub_back.domain.personal.checkin.service;

import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.request.CommentRequest;
import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response.CheckInCommentResponse;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckIn;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckInComment;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInCommentRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.personal.notification.enums.NotificationType;
import com.checkinclub.checkinclub_back.domain.personal.notification.service.NotificationCommandService;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import com.checkinclub.checkinclub_back.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class CheckInCommentService {

    private final CheckInCommentRepository checkInCommentRepository;
    private final CheckInRepository checkInRepository;
    private final UserRepository userRepository;
    private final NotificationCommandService notificationCommandService;

    @Transactional(readOnly = true)
    public List<CheckInCommentResponse> getComments(Long checkInId, Long currentUserId) {
        return checkInCommentRepository.findByCheckInIdOrderByCreatedAtAsc(checkInId).stream()
                .map(comment -> CheckInCommentResponse.from(comment, currentUserId))
                .toList();
    }

    public CheckInCommentResponse addComment(Long checkInId, Long userId, CommentRequest request) {
        CheckIn checkIn = checkInRepository.findById(checkInId)
                .orElseThrow(() -> new BusinessException(ErrorCode.CHECKIN_NOT_FOUND));

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

        CheckInComment comment = checkInCommentRepository.save(
                CheckInComment.builder()
                        .checkIn(checkIn)
                        .user(user)
                        .content(request.getContent().trim())
                        .build()
        );

        User owner = checkIn.getUser();
        if (!owner.getId().equals(userId)) {
            notificationCommandService.notify(
                    owner,
                    NotificationType.COMMENT,
                    "새 댓글이 달렸어요",
                    user.getNickname() + "님이 회원님의 체크인에 댓글을 남겼어요",
                    "/main/MainScreen"
            );
        }

        return CheckInCommentResponse.from(comment, userId);
    }

    public CheckInCommentResponse updateComment(Long commentId, Long userId, CommentRequest request) {
        CheckInComment comment = checkInCommentRepository.findById(commentId)
                .orElseThrow(() -> new BusinessException(ErrorCode.CHECKIN_NOT_FOUND, "댓글을 찾을 수 없습니다."));

        if (!comment.getUser().getId().equals(userId)) {
            throw new BusinessException(ErrorCode.PERMISSION_DENIED);
        }

        comment.setContent(request.getContent().trim());
        return CheckInCommentResponse.from(comment, userId);
    }

    public void deleteComment(Long commentId, Long userId) {
        CheckInComment comment = checkInCommentRepository.findById(commentId)
                .orElseThrow(() -> new BusinessException(ErrorCode.CHECKIN_NOT_FOUND, "댓글을 찾을 수 없습니다."));

        if (!comment.getUser().getId().equals(userId)) {
            throw new BusinessException(ErrorCode.PERMISSION_DENIED);
        }

        checkInCommentRepository.delete(comment);
    }

    public void deleteCommentByAdmin(Long commentId) {
        CheckInComment comment = checkInCommentRepository.findById(commentId)
                .orElseThrow(() -> new BusinessException(ErrorCode.CHECKIN_NOT_FOUND, "댓글을 찾을 수 없습니다."));
        checkInCommentRepository.delete(comment);
    }
}
