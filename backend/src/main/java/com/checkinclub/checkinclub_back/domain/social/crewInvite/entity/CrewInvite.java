package com.checkinclub.checkinclub_back.domain.social.crewInvite.entity;

import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.social.crew.entity.Crew;
import com.checkinclub.checkinclub_back.domain.social.crewInvite.enums.InviteStatus;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "crew_invites", indexes = {
        @Index(name = "idx_invite_code", columnList = "invite_code"),
        @Index(name = "idx_invite_workspace", columnList = "workspace_id")
})
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class CrewInvite {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "invite_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workspace_id", nullable = false)
    private Crew crew;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "inviter_id", nullable = false)
    private User inviter;

    @Column(name = "invite_code", nullable = false, unique = true, length = 20)
    @Builder.Default
    private String inviteCode = UUID.randomUUID().toString().substring(0, 8).toUpperCase();

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    @Builder.Default
    private InviteStatus status = InviteStatus.PENDING;

    @Column(name = "expires_at", nullable = false)
    @Builder.Default
    private LocalDateTime expiresAt = LocalDateTime.now().plusDays(7);

    @Column(name = "created_at", nullable = false)
    @Builder.Default
    private LocalDateTime createdAt = LocalDateTime.now();

    public boolean isExpired() {
        return LocalDateTime.now().isAfter(this.expiresAt);
    }

    public boolean isValid() {
        return InviteStatus.PENDING.equals(this.status) && !isExpired();
    }
}