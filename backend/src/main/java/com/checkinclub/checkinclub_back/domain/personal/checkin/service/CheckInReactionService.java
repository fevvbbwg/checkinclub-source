package com.checkinclub.checkinclub_back.domain.personal.checkin.service;

import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response.ReactionResult;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckIn;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckInReaction;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInReactionRepository;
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
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CheckInReactionService {

    private final CheckInReactionRepository reactionRepository;
    private final CheckInRepository checkInRepository;
    private final UserRepository userRepository;
    private final NotificationCommandService notificationCommandService;

    @Transactional
    public ReactionResult toggleReaction(Long checkInId, Long userId, String emoji) {
        CheckIn checkIn = checkInRepository.findById(checkInId)
                .orElseThrow(() -> new BusinessException(ErrorCode.CHECKIN_NOT_FOUND));

        Optional<CheckInReaction> existing =
                reactionRepository.findByCheckInIdAndUserIdAndEmoji(checkInId, userId, emoji);

        if (existing.isPresent()) {
            reactionRepository.delete(existing.get());
            long count = reactionRepository.countByCheckInIdAndEmoji(checkInId, emoji);
            return new ReactionResult(checkInId, emoji, false, count);
        } else {
            CheckInReaction reaction = CheckInReaction.builder()
                    .checkIn(checkIn)
                    .userId(userId)
                    .emoji(emoji)
                    .build();
            reactionRepository.save(reaction);
            long count = reactionRepository.countByCheckInIdAndEmoji(checkInId, emoji);

            User owner = checkIn.getUser();
            if (!owner.getId().equals(userId)) {
                User reactor = userRepository.findById(userId).orElseThrow();
                notificationCommandService.notify(
                        owner,
                        NotificationType.REACTION,
                        "크루 반응 도착!",
                        reactor.getNickname() + "님이 레이스에 응원을 남겼어요",
                        "/main/MainScreen"
                );
            }

            return new ReactionResult(checkInId, emoji, true, count);
        }
    }

    @Transactional(readOnly = true)
    public Map<String, Integer> getReactionCounts(Long checkInId) {
        return reactionRepository.countByCheckInIdGroupByEmoji(checkInId).stream()
                .collect(Collectors.toMap(
                        row -> (String) row[0],
                        row -> ((Long) row[1]).intValue()
                ));
    }

    @Transactional(readOnly = true)
    public List<String> getMyReactions(Long checkInId, Long userId) {
        return reactionRepository.findByCheckInIdAndUserId(checkInId, userId).stream()
                .map(CheckInReaction::getEmoji)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public Map<Long, Map<String, Integer>> getReactionCountsBatch(List<Long> checkInIds) {
        return reactionRepository.countByCheckInIdsGroupByEmoji(checkInIds).stream()
                .collect(Collectors.groupingBy(
                        row -> (Long) row[0],
                        Collectors.toMap(
                                row -> (String) row[1],
                                row -> ((Long) row[2]).intValue()
                        )
                ));
    }

    @Transactional
    public ReactionResult addLike(Long checkInId, Long userId) {
        CheckIn checkIn = checkInRepository.findById(checkInId)
                .orElseThrow(() -> new BusinessException(ErrorCode.CHECKIN_NOT_FOUND));

        boolean alreadyLiked = reactionRepository
                .findByCheckInIdAndUserIdAndEmoji(checkInId, userId, "❤️").isPresent();

        if (!alreadyLiked) {
            reactionRepository.save(CheckInReaction.builder()
                    .checkIn(checkIn)
                    .userId(userId)
                    .emoji("❤️")
                    .build());

            User owner = checkIn.getUser();
            if (!owner.getId().equals(userId)) {
                User reactor = userRepository.findById(userId).orElseThrow();
                notificationCommandService.notify(
                        owner,
                        NotificationType.REACTION,
                        "좋아요가 왔어요!",
                        reactor.getNickname() + "님이 체크인에 좋아요를 눌렀어요",
                        "/main/MainScreen"
                );
            }
        }

        long count = reactionRepository.countByCheckInIdAndEmoji(checkInId, "❤️");
        return new ReactionResult(checkInId, "❤️", true, count);
    }

    @Transactional
    public ReactionResult removeLike(Long checkInId, Long userId) {
        checkInRepository.findById(checkInId)
                .orElseThrow(() -> new BusinessException(ErrorCode.CHECKIN_NOT_FOUND));

        reactionRepository.findByCheckInIdAndUserIdAndEmoji(checkInId, userId, "❤️")
                .ifPresent(reactionRepository::delete);

        long count = reactionRepository.countByCheckInIdAndEmoji(checkInId, "❤️");
        return new ReactionResult(checkInId, "❤️", false, count);
    }

    @Transactional(readOnly = true)
    public Map<Long, List<String>> getMyReactionsBatch(List<Long> checkInIds, Long userId) {
        return reactionRepository.findByCheckInIdInAndUserId(checkInIds, userId).stream()
                .collect(Collectors.groupingBy(
                        r -> r.getCheckIn().getId(),
                        Collectors.mapping(CheckInReaction::getEmoji, Collectors.toList())
                ));
    }
}
