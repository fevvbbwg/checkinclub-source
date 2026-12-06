package com.checkinclub.checkinclub_back.domain.social.crew.service;

import com.checkinclub.checkinclub_back.domain.social.CrewMember.entity.CrewMember;
import com.checkinclub.checkinclub_back.domain.social.CrewMember.repository.CrewMemberRepository;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.response.CrewDetailResponse;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.response.CrewMemberResponse;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.response.CrewMyListResponse;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.response.LeaderboardEntryResponse;
import com.checkinclub.checkinclub_back.domain.social.crew.entity.Crew;
import com.checkinclub.checkinclub_back.domain.social.crew.repository.CrewRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import com.checkinclub.checkinclub_back.domain.personal.action.repository.ActionRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.response.MemberActionSummary;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import com.checkinclub.checkinclub_back.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CrewQueryService {

    private final CrewRepository crewRepository;
    private final CrewMemberRepository crewMemberRepository;
    private final GoalRepository goalRepository;
    private final ActionRepository actionRepository;
    private final CheckInRepository checkInRepository;

    public List<CrewMyListResponse> getCreatedCrews(Long userId) {
        return crewRepository.findByCreatorIdOrderByCreatedAtDesc(userId).stream()
                .map(this::toMyListResponse)
                .collect(Collectors.toList());
    }


    public Crew getCrewDetail(Long crewId) {
        return crewRepository.findById(crewId)
                .orElseThrow(() -> new RuntimeException("해당 크루를 찾을 수 없습니다."));
    }

    private CrewMyListResponse toMyListResponse(Crew crew) {
        return CrewMyListResponse.builder()
                .crewId(crew.getId())
                .crewName(crew.getName())
                .description(crew.getDescription())
                .crewGoal(crew.getCrewGoal())
                .trackTheme(crew.getTrackTheme())
                .progress("진행중")
                .currentMembersCount(crew.getCurrentMembersCount())
                .maxMembers(crew.getMaxMembers())
                .coverImageUrl(crew.getCoverImageUrl())
                .status(crew.getStatus())
                .startDate(crew.getStartDate())
                .recruitEndDate(crew.getRecruitEndDate())
                .build();
    }

    private CrewMyListResponse toMyListResponse(CrewMember member) {
        Crew crew = member.getWorkspace();
        return CrewMyListResponse.builder()
                .crewId(crew.getId())
                .crewName(crew.getName())
                .description(crew.getDescription())
                .crewGoal(crew.getCrewGoal())
                .trackTheme(crew.getTrackTheme())
                .progress("진행중")
                .currentMembersCount(crew.getCurrentMembersCount())
                .maxMembers(crew.getMaxMembers())
                .role(member.getRole())
                .isLeader(member.isLeader())
                .coverImageUrl(crew.getCoverImageUrl())
                .status(crew.getStatus())
                .startDate(crew.getStartDate())
                .recruitEndDate(crew.getRecruitEndDate())
                .build();
    }

    public List<CrewMyListResponse> getAllCrews(String trackTheme) {
        List<Crew> crews = (trackTheme != null && !trackTheme.isBlank())
                ? crewRepository.findByTrackThemeOrderByCreatedAtDesc(trackTheme)
                : crewRepository.findAllByOrderByCreatedAtDesc();
        return crews.stream().map(this::toMyListResponse).toList();
    }

    public List<CrewMyListResponse> getMyCrews(Long userId, String trackTheme) {
        List<CrewMyListResponse> all = crewMemberRepository.findByUserIdOrderByJoinedAtDesc(userId).stream()
                .map(this::toMyListResponse)
                .toList();
        if (trackTheme != null && !trackTheme.isBlank()) {
            return all.stream()
                    .filter(c -> trackTheme.equals(c.getTrackTheme()))
                    .toList();
        }
        return all;
    }

    public Long getMemberRaceGoalId(Long crewId, Long targetUserId, Long requesterId) {
        if (!crewMemberRepository.existsByWorkspaceIdAndUserId(crewId, requesterId)) {
            throw new BusinessException(ErrorCode.PERMISSION_DENIED);
        }
        return goalRepository.findByUserIdAndWorkspaceId(targetUserId, crewId)
                .orElseThrow(() -> new BusinessException(ErrorCode.GOAL_NOT_FOUND))
                .getId();
    }

    public CrewDetailResponse getCrewDetailResponse(Long crewId, Long currentUserId) {
        Crew crew = crewRepository.findById(crewId)
                .orElseThrow(() -> new RuntimeException("해당 크루를 찾을 수 없습니다."));

        List<CrewDetailResponse.MemberBrief> members = crewMemberRepository
                .findByWorkspaceIdOrderByJoinedAtAsc(crewId).stream()
                .map(m -> CrewDetailResponse.MemberBrief.builder()
                        .id(m.getUser().getId())
                        .name(m.getUser().getNickname())
                        .progress(m.getMemberCompletionRate() != null
                                ? m.getMemberCompletionRate().intValue() : 0)
                        .isMe(m.getUser().getId().equals(currentUserId))
                        .build())
                .collect(Collectors.toList());

        return CrewDetailResponse.builder()
                .crewId(crew.getId())
                .name(crew.getName())
                .description(crew.getDescription())
                .status(crew.getStatus().name())
                .coverImageUrl(crew.getCoverImageUrl())
                .crewType(crew.getCrewType() != null ? crew.getCrewType().name() : null)
                .trackTheme(crew.getTrackTheme())
                .isPublic(crew.getIsPublic())
                .maxMembers(crew.getMaxMembers())
                .currentMembersCount(crew.getCurrentMembersCount())
                .startDate(crew.getStartDate())
                .endDate(crew.getEndDate())
                .createdAt(crew.getCreatedAt())
                .members(members)
                .build();
    }

    public List<LeaderboardEntryResponse> getLeaderboard(Long crewId) {
        List<CrewMember> members = crewMemberRepository.findByWorkspaceIdOrderByJoinedAtAsc(crewId);

        members.sort((a, b) -> {
            int rateA = a.getMemberCompletionRate() != null ? a.getMemberCompletionRate().intValue() : 0;
            int rateB = b.getMemberCompletionRate() != null ? b.getMemberCompletionRate().intValue() : 0;
            return Integer.compare(rateB, rateA);
        });

        List<LeaderboardEntryResponse> result = new ArrayList<>();
        for (int i = 0; i < members.size(); i++) {
            result.add(LeaderboardEntryResponse.from(members.get(i), i + 1));
        }
        return result;
    }

    public List<CrewMemberResponse> getCrewMembers(Long crewId) {
        return crewMemberRepository.findByWorkspaceIdOrderByJoinedAtAsc(crewId).stream()
                .map(member -> {
                    List<MemberActionSummary> actions = new ArrayList<>();
                    goalRepository.findByUserIdAndWorkspaceId(member.getUser().getId(), crewId)
                            .ifPresent(goal -> {
                                actionRepository.findByGoalId(goal.getId()).stream()
                                        .map(action -> {
                                            boolean isCompleted = checkInRepository
                                                    .findByActionIdAndUserIdAndCheckinDate(
                                                            action.getId(),
                                                            member.getUser().getId(),
                                                            LocalDate.now()
                                                    ).isPresent();

                                            return MemberActionSummary.builder()
                                                    .title(action.getTitle())
                                                    .milestoneName(action.getMilestoneName())
                                                    .sequenceOrder(action.getSequenceOrder())
                                                    .kind(action.getKind().name())
                                                    .isCompleted(isCompleted)
                                                    .build();
                                        })
                                        .forEach(actions::add);
                            });
                    return CrewMemberResponse.from(member, actions);
                })
                .collect(Collectors.toList());
    }
}
