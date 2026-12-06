package com.checkinclub.checkinclub_back.domain.social.crew.dto.response;

import com.checkinclub.checkinclub_back.domain.social.CrewMember.entity.CrewMember;
import com.checkinclub.checkinclub_back.domain.social.CrewMember.enums.MemberRole;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class CrewMemberResponse {
    private Long userId;
    private String username;
    private String nickname;
    private String profileImageUrl;
    private MemberRole role;
    private LocalDateTime joinedAt;
    private java.util.List<MemberActionSummary> courseActions;

    public static CrewMemberResponse from(CrewMember member) {
        return CrewMemberResponse.builder()
                .userId(member.getUser().getId())
                .username(member.getUser().getUsername())
                .nickname(member.getUser().getNickname())
                .profileImageUrl(member.getUser().getProfileImageUrl())
                .role(member.getRole())
                .joinedAt(member.getJoinedAt())
                .courseActions(new java.util.ArrayList<>())
                .build();
    }

    public static CrewMemberResponse from(CrewMember member, java.util.List<MemberActionSummary> actions) {
        CrewMemberResponse response = from(member);
        response.courseActions = actions;
        return response;
    }

    // 일반 사용자에게 보내는 응답에서는 로그인 아이디를 뺀다. 관리자 화면만 아이디를 본다.
    public CrewMemberResponse withoutLoginId() {
        this.username = null;
        return this;
    }
}
