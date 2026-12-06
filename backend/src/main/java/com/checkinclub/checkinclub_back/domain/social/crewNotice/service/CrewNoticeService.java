package com.checkinclub.checkinclub_back.domain.social.crewNotice.service;

import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.social.CrewMember.entity.CrewMember;
import com.checkinclub.checkinclub_back.domain.social.CrewMember.repository.CrewMemberRepository;
import com.checkinclub.checkinclub_back.domain.social.crew.entity.Crew;
import com.checkinclub.checkinclub_back.domain.social.crew.repository.CrewRepository;
import com.checkinclub.checkinclub_back.domain.social.crewNotice.dto.request.CrewNoticeCreateRequest;
import com.checkinclub.checkinclub_back.domain.social.crewNotice.dto.request.CrewNoticeUpdateRequest;
import com.checkinclub.checkinclub_back.domain.social.crewNotice.dto.response.CrewNoticeResponse;
import com.checkinclub.checkinclub_back.domain.social.crewNotice.entity.CrewNotice;
import com.checkinclub.checkinclub_back.domain.social.crewNotice.repository.CrewNoticeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class CrewNoticeService {

    private final CrewNoticeRepository crewNoticeRepository;
    private final CrewRepository crewRepository;
    private final CrewMemberRepository crewMemberRepository;
    private final UserRepository userRepository;

    public CrewNoticeResponse createNotice(Long userId, Long crewId, CrewNoticeCreateRequest request) {
        User author = getUser(userId);
        Crew crew = getCrew(crewId);
        validateLeader(crewId, userId);

        CrewNotice notice = crewNoticeRepository.save(CrewNotice.builder()
                .crew(crew)
                .author(author)
                .title(request.getTitle())
                .content(request.getContent())
                .isPinned(Boolean.TRUE.equals(request.getIsPinned()))
                .build());

        return CrewNoticeResponse.from(notice);
    }

    public CrewNoticeResponse updateNotice(Long userId, Long crewId, Long noticeId, CrewNoticeUpdateRequest request) {
        validateLeader(crewId, userId);

        CrewNotice notice = crewNoticeRepository.findById(noticeId)
                .orElseThrow(() -> new RuntimeException("공지사항을 찾을 수 없습니다."));

        if (!notice.getCrew().getId().equals(crewId)) {
            throw new RuntimeException("해당 크루의 공지사항이 아닙니다.");
        }

        if (request.getTitle() != null) {
            notice.setTitle(request.getTitle());
        }
        if (request.getContent() != null) {
            notice.setContent(request.getContent());
        }
        if (request.getIsPinned() != null) {
            notice.setIsPinned(request.getIsPinned());
        }

        return CrewNoticeResponse.from(notice);
    }

    public void deleteNotice(Long userId, Long crewId, Long noticeId) {
        validateLeader(crewId, userId);

        CrewNotice notice = crewNoticeRepository.findById(noticeId)
                .orElseThrow(() -> new RuntimeException("공지사항을 찾을 수 없습니다."));

        if (!notice.getCrew().getId().equals(crewId)) {
            throw new RuntimeException("해당 크루의 공지사항이 아닙니다.");
        }

        crewNoticeRepository.delete(notice);
    }

    @Transactional(readOnly = true)
    public List<CrewNoticeResponse> getNotices(Long userId, Long crewId) {
        if (!crewMemberRepository.existsByWorkspaceIdAndUserId(crewId, userId)) {
            throw new RuntimeException("크루 멤버만 공지사항을 볼 수 있습니다.");
        }

        return crewNoticeRepository.findByCrewIdOrderByIsPinnedDescCreatedAtDesc(crewId)
                .stream()
                .map(CrewNoticeResponse::from)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<CrewNoticeResponse> getNoticesForAdmin(Long crewId) {
        getCrew(crewId);
        return crewNoticeRepository.findByCrewIdOrderByIsPinnedDescCreatedAtDesc(crewId)
                .stream()
                .map(CrewNoticeResponse::from)
                .collect(Collectors.toList());
    }

    private void validateLeader(Long crewId, Long userId) {
        CrewMember member = crewMemberRepository.findByWorkspaceIdAndUserId(crewId, userId)
                .orElseThrow(() -> new RuntimeException("크루 멤버만 공지사항을 관리할 수 있습니다."));
        if (!member.isLeader()) {
            throw new RuntimeException("팀장만 공지사항을 관리할 수 있습니다.");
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
}
