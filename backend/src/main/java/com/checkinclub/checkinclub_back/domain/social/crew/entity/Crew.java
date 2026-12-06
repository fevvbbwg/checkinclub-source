package com.checkinclub.checkinclub_back.domain.social.crew.entity;

import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.social.crew.enums.CrewType;
import com.checkinclub.checkinclub_back.domain.social.crew.enums.CrewStatus;
import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "workspaces", indexes = {
        @Index(name = "idx_workspace_type", columnList = "workspace_type"),
        @Index(name = "idx_creator", columnList = "creator_id"),
        @Index(name = "idx_is_public", columnList = "is_public")
})
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class Crew extends BaseEntity {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "workspace_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "creator_id", nullable = false, updatable = false)
    @JsonIgnore
    private User creator;

    @Enumerated(EnumType.STRING)
    @Column(name = "workspace_type", nullable = false)
    private CrewType crewType;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "track_theme", length = 50)
    private String trackTheme;

    @Column(name = "cover_image_url", length = 500)
    private String coverImageUrl;

    @Column(name = "is_public", nullable = false)
    @Builder.Default
    private Boolean isPublic = false;

    @Column(name = "max_members", nullable = false)
    @Builder.Default
    private Integer maxMembers = 50;

    @Column(name = "current_members_count", nullable = false)
    @Builder.Default
    private Integer currentMembersCount = 1;

    @Column(name = "total_team_distance", nullable = false)
    @Builder.Default
    private Long totalTeamDistance = 0L;

    @Column(name = "average_completion_rate", precision = 5, scale = 2)
    @Builder.Default
    private BigDecimal averageCompletionRate = BigDecimal.ZERO;

    @Column(name = "recruit_start_date")
    private LocalDate recruitStartDate;

    @Column(name = "recruit_end_date")
    private LocalDate recruitEndDate;

    @Column(name = "start_date")
    private LocalDate startDate;

    @Column(name = "end_date")
    private LocalDate endDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, columnDefinition = "varchar(255) default 'RECRUITING'")
    @Builder.Default
    private CrewStatus status = CrewStatus.RECRUITING;

    @Column(name = "crew_goal", length = 300)
    private String crewGoal;

    public void addTeamDistance(Long distance) {
        this.totalTeamDistance += distance;
    }

    public void incrementMemberCount() {
        this.currentMembersCount++;
    }

    public void decrementMemberCount() {
        if (this.currentMembersCount > 0) {
            this.currentMembersCount--;
        }
    }

    public boolean isFull() {
        return this.currentMembersCount >= this.maxMembers;
    }
}
