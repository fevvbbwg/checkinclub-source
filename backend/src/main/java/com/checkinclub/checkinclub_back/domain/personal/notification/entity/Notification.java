package com.checkinclub.checkinclub_back.domain.personal.notification.entity;

import com.checkinclub.checkinclub_back.domain.personal.notification.enums.NotificationType;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "notifications", indexes = {
        @Index(name = "idx_notification_user_created", columnList = "user_id, created_at")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Notification extends BaseEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "notification_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(name = "type", nullable = false, length = 30)
    private NotificationType type;
    @Column(nullable = false, length = 100)

    private String title;



    @Column(nullable = false, length = 500)

    private String body;



    @Column(name = "deep_link", length = 200)

    private String deepLink;



    @Column(name = "read_at")

    private LocalDateTime readAt;



    public void markAsRead() {

        if (this.readAt == null) {

            this.readAt = LocalDateTime.now();

        }

    }

}

