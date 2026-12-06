package com.checkinclub.checkinclub_back.domain.social.CrewMember.entity;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.social.CrewMember.enums.MemberRole;
import com.checkinclub.checkinclub_back.domain.social.crew.entity.Crew;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "workspace_members",
        uniqueConstraints = @UniqueConstraint(
                columnNames = {"workspace_id", "user_id"}
        ),
        indexes = {
                @Index(name = "idx_wm_workspace", columnList = "workspace_id"),
                @Index(name = "idx_wm_user", columnList = "user_id")
        }
)
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class CrewMember {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "member_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workspace_id", nullable = false)
    private Crew workspace;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    @Builder.Default
    private MemberRole role = MemberRole.RACER;

    @Column(name = "member_total_distance", nullable = false)
    @Builder.Default
    private Long memberTotalDistance = 0L;

    @Column(name = "member_completion_rate", precision = 5, scale = 2)
    @Builder.Default
    private BigDecimal memberCompletionRate = BigDecimal.ZERO;

    @Column(name = "member_rank")
    @Builder.Default
    private Integer memberRank = 0;

    @Column(name = "joined_at", nullable = false)
    @Builder.Default
    private LocalDateTime joinedAt = LocalDateTime.now();

    public boolean isLeader() {
        return MemberRole.LEADER.equals(this.role);
    }
}