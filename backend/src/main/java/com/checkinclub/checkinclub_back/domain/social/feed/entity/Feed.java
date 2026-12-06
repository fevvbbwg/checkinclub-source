package com.checkinclub.checkinclub_back.domain.social.feed.entity;

import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckIn;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.social.crew.entity.Crew;
import com.checkinclub.checkinclub_back.domain.social.feed.enums.FeedType;
import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "feeds", indexes = {
        @Index(name = "idx_feed_workspace", columnList = "workspace_id"),
        @Index(name = "idx_feed_user", columnList = "user_id"),
        @Index(name = "idx_feed_type", columnList = "feed_type")
})
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class Feed extends BaseEntity {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "feed_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workspace_id")
    private Crew crew;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "checkin_id")
    private CheckIn checkIn;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "goal_id")
    private Goal goal;

    @Enumerated(EnumType.STRING)
    @Column(name = "feed_type", nullable = false)
    private FeedType feedType;

    @Column(columnDefinition = "TEXT")
    private String content;

    @Column(name = "race_message", length = 200)
    private String raceMessage;

    @Column(name = "likes_count", nullable = false)
    @Builder.Default
    private Integer likesCount = 0;

    @Column(name = "comments_count", nullable = false)
    @Builder.Default
    private Integer commentsCount = 0;

    @Column(name = "is_pinned", nullable = false)
    @Builder.Default
    private Boolean isPinned = false;

    public void incrementLikes() { this.likesCount++; }
    public void decrementLikes() {
        if (this.likesCount > 0) this.likesCount--;
    }
    public void incrementComments() { this.commentsCount++; }
    public void decrementComments() {
        if (this.commentsCount > 0) this.commentsCount--;
    }
}