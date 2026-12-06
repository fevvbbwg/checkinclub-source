package com.checkinclub.checkinclub_back.domain.social.crew.service;

import com.checkinclub.checkinclub_back.domain.personal.activityLog.enums.ActivityType;
import com.checkinclub.checkinclub_back.domain.personal.activityLog.service.ActivityLogService;
import com.checkinclub.checkinclub_back.domain.personal.goal.service.GoalService;
import com.checkinclub.checkinclub_back.domain.personal.notification.enums.NotificationType;
import com.checkinclub.checkinclub_back.domain.personal.notification.service.NotificationCommandService;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.social.CrewMember.entity.CrewMember;
import com.checkinclub.checkinclub_back.domain.social.CrewMember.enums.MemberRole;
import com.checkinclub.checkinclub_back.domain.social.CrewMember.repository.CrewMemberRepository;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.request.CrewCreateRequest;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.request.CrewInviteCreateRequest;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.request.CrewJoinByInviteRequest;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.request.CrewJoinRequest;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.response.CrewCreateResponse;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.response.CrewInviteResponse;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.response.CrewJoinResponse;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.response.CrewLeaveResponse;
import com.checkinclub.checkinclub_back.domain.social.crew.dto.response.CrewSummaryResponse;
import com.checkinclub.checkinclub_back.domain.social.crew.entity.Crew;
import com.checkinclub.checkinclub_back.domain.social.crew.repository.CrewRepository;
import com.checkinclub.checkinclub_back.domain.social.crewInvite.entity.CrewInvite;
import com.checkinclub.checkinclub_back.domain.social.crewInvite.enums.InviteStatus;
import com.checkinclub.checkinclub_back.domain.social.crewInvite.repository.CrewInviteRepository;
import com.checkinclub.checkinclub_back.domain.social.crewNotice.repository.CrewNoticeRepository;
import com.checkinclub.checkinclub_back.domain.social.feed.repository.FeedRepository;
import com.checkinclub.checkinclub_back.domain.social.ranking.repository.RankingRepository;
import com.checkinclub.checkinclub_back.infra.image.UnsplashImageService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional
public class CrewCommandService {

    private final CrewRepository crewRepository;
    private final CrewMemberRepository crewMemberRepository;
    private final CrewInviteRepository crewInviteRepository;
    private final FeedRepository feedRepository;
    private final RankingRepository rankingRepository;
    private final UserRepository userRepository;
    private final ActivityLogService activityLogService;
    private final GoalService goalService;
    private final UnsplashImageService unsplashImageService;
    private final CrewNoticeRepository crewNoticeRepository;
    private final NotificationCommandService notificationCommandService;

    private void notifyCrewMembersOnJoin(Crew crew, User newMember) {
        try {
            String nick = newMember.getNickname() != null ? newMember.getNickname() : "새 멤버";
            List<CrewMember> members = crewMemberRepository.findByWorkspaceIdOrderByJoinedAtAsc(crew.getId());
            for (CrewMember m : members) {
                User u = m.getUser();
                if (u == null || u.getId().equals(newMember.getId())) {
                    continue;
                }
                notificationCommandService.notify(
                        u,
                        NotificationType.CREW_ACTIVITY,
                        crew.getName() + " 새 소식",
                        nick + "님이 크루에 합류했어요! 환영해주세요 🎉",
                        "/crew"
                );
            }
        } catch (Exception ignored) {
        }
    }

    public CrewCreateResponse createCrew(Long userId, CrewCreateRequest request) {
        User creator = getUser(userId);

        String coverImageUrl = request.getCoverImageUrl();
        if (coverImageUrl == null || coverImageUrl.isBlank()) {
            String keyword = request.getCrewGoal() != null && !request.getCrewGoal().isBlank()
                    ? request.getCrewGoal()
                    : request.getName();
            coverImageUrl = unsplashImageService.fetchImageByKeyword(keyword);
        }

        Crew crew = crewRepository.save(Crew.builder()
                .creator(creator)
                .crewType(request.getCrewType())
                .name(request.getName())
                .description(request.getDescription())
                .trackTheme(request.getTrackTheme())
                .coverImageUrl(coverImageUrl)
                .isPublic(Boolean.TRUE.equals(request.getIsPublic()))
                .maxMembers(request.getMaxMembers() != null ? request.getMaxMembers() : 50)
                .currentMembersCount(1)
                .recruitStartDate(request.getRecruitStartDate())
                .recruitEndDate(request.getRecruitEndDate())
                .startDate(request.getStartDate())
                .endDate(request.getEndDate())
                .crewGoal(request.getCrewGoal())
                .build());

        crewMemberRepository.save(CrewMember.builder()
                .workspace(crew)
                .user(creator)
                .role(MemberRole.LEADER)
                .build());

        CrewInvite invite = createInviteEntity(crew, creator, 7);

        notificationCommandService.notify(
                creator,
                NotificationType.CREW_CREATED,
                "새 크루 생성",
                "'" + crew.getName() + "' 크루를 만들었어요!",
                "/crew/DetailCrewScreen?id=" + crew.getId()
        );

        return CrewCreateResponse.builder()
                .crewId(crew.getId())
                .name(crew.getName())
                .inviteCode(invite.getInviteCode())
                .inviteExpiresAt(invite.getExpiresAt())
                .build();
    }

    public CrewInviteResponse createInvite(Long userId, Long crewId, CrewInviteCreateRequest request) {
        Crew crew = getCrew(crewId);
        User inviter = getUser(userId);

        validateLeader(crew.getId(), inviter.getId());

        int expiresInDays = request.getExpiresInDays() != null ? request.getExpiresInDays() : 7;
        CrewInvite invite = createInviteEntity(crew, inviter, expiresInDays);

        return CrewInviteResponse.builder()
                .inviteCode(invite.getInviteCode())
                .expiresAt(invite.getExpiresAt())
                .build();
    }

    public CrewJoinResponse joinByInvite(Long userId, CrewJoinByInviteRequest request) {
        User user = getUser(userId);
        CrewInvite invite = crewInviteRepository.findByInviteCode(request.getInviteCode())
                .orElseThrow(() -> new RuntimeException("초대 코드를 찾을 수 없습니다."));

        if (!invite.isValid()) {
            throw new RuntimeException("사용할 수 없는 초대 코드입니다.");
        }

        Crew crew = invite.getCrew();
        if (crewMemberRepository.existsByWorkspaceIdAndUserId(crew.getId(), userId)) {
            throw new RuntimeException("이미 가입한 크루입니다.");
        }
        if (crew.isFull()) {
            throw new RuntimeException("크루 정원이 가득 찼습니다.");
        }

        CrewMember member = crewMemberRepository.save(CrewMember.builder()
                .workspace(crew)
                .user(user)
                .role(MemberRole.RACER)
                .build());

        crew.incrementMemberCount();
        invite.setStatus(InviteStatus.ACCEPTED);

        goalService.createCrewGoal(userId, crew.getId(), null);

        notifyCrewMembersOnJoin(crew, user);

        return CrewJoinResponse.builder()
                .crewId(crew.getId())
                .crewName(crew.getName())
                .memberId(member.getId())
                .role(member.getRole())
                .build();
    }

    public CrewJoinResponse joinCrew(Long userId, Long crewId, CrewJoinRequest request) {
        User user = getUser(userId);
        Crew crew = getCrew(crewId);

        if (crewMemberRepository.existsByWorkspaceIdAndUserId(crew.getId(), userId)) {
            throw new RuntimeException("이미 가입한 크루입니다.");
        }
        if (crew.isFull()) {
            throw new RuntimeException("크루 정원이 가득 찼습니다.");
        }
        if (!Boolean.TRUE.equals(crew.getIsPublic())) {
            throw new RuntimeException("비공개 크루는 초대 코드로만 가입 가능합니다.");
        }

        CrewMember member = crewMemberRepository.save(CrewMember.builder()
                .workspace(crew)
                .user(user)
                .role(MemberRole.RACER)
                .build());
        crew.incrementMemberCount();

        goalService.createCrewGoal(userId, crew.getId(), request != null ? request.getSurvey() : null);

        activityLogService.logActivity(user, ActivityType.CREW_JOIN, Map.of(
                "crewId", crew.getId(),
                "crewName", crew.getName()
        ));

        notifyCrewMembersOnJoin(crew, user);

        return CrewJoinResponse.builder()
                .crewId(crew.getId())
                .crewName(crew.getName())
                .memberId(member.getId())
                .role(member.getRole())
                .build();
    }

    public CrewLeaveResponse leaveCrew(Long userId, Long crewId) {
        CrewMember member = crewMemberRepository.findByWorkspaceIdAndUserId(crewId, userId)
                .orElseThrow(() -> new RuntimeException("가입한 크루가 아닙니다."));

        if (member.isLeader()) {
            deleteCrew(crewId);
            return new CrewLeaveResponse("크루를 삭제했습니다.");
        }

        Crew crew = member.getWorkspace();
        crewMemberRepository.delete(member);
        crew.decrementMemberCount();

        return new CrewLeaveResponse("크루를 탈퇴했습니다.");
    }

    public void kickMember(Long leaderId, Long crewId, Long targetUserId) {
        validateLeader(crewId, leaderId);

        if (leaderId.equals(targetUserId)) {
            throw new RuntimeException("본인을 추방할 수 없습니다. 탈퇴 기능을 이용해주세요.");
        }

        CrewMember targetMember = crewMemberRepository.findByWorkspaceIdAndUserId(crewId, targetUserId)
                .orElseThrow(() -> new RuntimeException("해당 멤버를 찾을 수 없습니다."));

        if (targetMember.isLeader()) {
            throw new RuntimeException("다른 리더를 추방할 수 없습니다.");
        }

        Crew crew = targetMember.getWorkspace();
        crewMemberRepository.delete(targetMember);
        crew.decrementMemberCount();

        User leader = getUser(leaderId);
        User kickedUser = targetMember.getUser();
        activityLogService.logActivity(leader, ActivityType.CREW_LEAVE, Map.of(
                "subType", "KICK",
                "crewId", crew.getId(),
                "kickedUserId", kickedUser.getId(),
                "kickedUserName", kickedUser.getUsername()
        ));
    }

    private void deleteCrew(Long crewId) {
        Crew crew = getCrew(crewId);

        feedRepository.detachCrewByCrewId(crewId);
        rankingRepository.deleteByCrewId(crewId);
        crewNoticeRepository.deleteByCrewId(crewId);
        crewInviteRepository.deleteByCrewId(crewId);
        crewMemberRepository.deleteByWorkspaceId(crewId);
        crewRepository.delete(crew);
    }

    private CrewInvite createInviteEntity(Crew crew, User inviter, int expiresInDays) {
        CrewInvite invite = CrewInvite.builder()
                .crew(crew)
                .inviter(inviter)
                .expiresAt(LocalDateTime.now().plusDays(expiresInDays))
                .status(InviteStatus.PENDING)
                .build();
        return crewInviteRepository.save(invite);
    }

    private void validateLeader(Long crewId, Long userId) {
        CrewMember member = crewMemberRepository.findByWorkspaceIdAndUserId(crewId, userId)
                .orElseThrow(() -> new RuntimeException("크루 멤버만 초대 코드를 만들 수 있습니다."));
        if (!member.isLeader()) {
            throw new RuntimeException("리더만 초대 코드를 만들 수 있습니다.");
        }
    }

    private User getUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("사용자를 찾을 수 없습니다."));
    }

    private Crew getCrew(Long crewId) {
        return crewRepository.findById(crewId)
                .orElseThrow(() -> new RuntimeException("크루를 찾을 수 없습니다."));
    }

    // 🚀 --- 관리자(Admin) 전용 서비스 메서드 ---

    @Transactional(readOnly = true)
    public Page<CrewSummaryResponse> getAdminCrewList(String search, Pageable pageable) {
        Page<Crew> crews;
        if (search != null && !search.isBlank()) {
            crews = crewRepository.findByNameContaining(search, pageable);
        } else {
            crews = crewRepository.findAll(pageable);
        }
        return crews.map(CrewSummaryResponse::from);
    }

    public void deleteCrewByAdmin(Long crewId) {
        deleteCrew(crewId);
    }
}