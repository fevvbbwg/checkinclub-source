package com.checkinclub.checkinclub_back.domain.personal.checkin.entity;

import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "checkin_reactions",
        uniqueConstraints = @UniqueConstraint(
                name = "uq_checkin_reaction_user_emoji",
                columnNames = {"checkin_id", "user_id", "emoji"}
        ),
        indexes = @Index(name = "idx_checkin_reaction_checkin", columnList = "checkin_id")
)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
@Builder
public class CheckInReaction extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "reaction_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "checkin_id", nullable = false)
    private CheckIn checkIn;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "emoji", nullable = false, length = 10)
    private String emoji;
}
