package com.checkinclub.checkinclub_back.domain.social.crewNotice.dto.response;

import com.checkinclub.checkinclub_back.domain.social.crewNotice.entity.CrewNotice;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class CrewNoticeResponse {

    private Long noticeId;
    private String title;
    private String content;
    private Boolean isPinned;
    private Long authorId;
    private String authorNickname;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public static CrewNoticeResponse from(CrewNotice notice) {
        return CrewNoticeResponse.builder()
                .noticeId(notice.getId())
                .title(notice.getTitle())
                .content(notice.getContent())
                .isPinned(notice.getIsPinned())
                .authorId(notice.getAuthor().getId())
                .authorNickname(notice.getAuthor().getNickname())
                .createdAt(notice.getCreatedAt())
                .updatedAt(notice.getUpdatedAt())
                .build();
    }
}
