package com.checkinclub.checkinclub_back.domain.social.feed.service;

import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckIn;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInFeedRepository;
import com.checkinclub.checkinclub_back.domain.social.feed.dto.response.CheckInFeedResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CheckInFeedQueryService {

    private final CheckInFeedRepository checkInFeedRepository;

    public List<CheckInFeedResponse> getMyCheckInFeed(Long userId, int page, int size) {
        return checkInFeedRepository
                .findByUserIdOrderByCheckinDateDescIdDesc(userId, PageRequest.of(page, size))
                .stream()
                .map(this::toResponse)
                .toList();
    }

    private CheckInFeedResponse toResponse(CheckIn checkIn) {
        return CheckInFeedResponse.builder()
                .checkInId(checkIn.getId())
                .userId(checkIn.getUser().getId())
                .username(checkIn.getUser().getUsername())
                .nickname(checkIn.getUser().getNickname())
                .profileImageUrl(checkIn.getUser().getProfileImageUrl())
                .vehicleName(checkIn.getUser().getVehicleName())
                .goalId(checkIn.getAction().getGoal().getId())
                .goalTitle(checkIn.getAction().getGoal().getTitle())
                .actionId(checkIn.getAction().getId())
                .actionTitle(checkIn.getAction().getTitle())
                .note(checkIn.getNote())
                .proofImageUrl(checkIn.getProofImageUrl())
                .aiFeedback(checkIn.getAiFeedback())
                .status(checkIn.getStatus())
                .distanceEarned(checkIn.getDistanceEarned())
                .checkinDate(checkIn.getCheckinDate())
                .build();
    }
}
