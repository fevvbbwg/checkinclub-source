package com.checkinclub.checkinclub_back.domain.personal.aiChat.entity;

import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AIChatSession {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    private String title;

    private Boolean active;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}