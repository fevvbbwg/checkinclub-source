package com.checkinclub.checkinclub_back.domain.ai.eventlog.entity;

import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

/** 답변이나 사실에 대한 사용자 의견 */
@Entity
@Table(name = "ai_feedback")
@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
public class AiFeedback extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "feedback_id")
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "event_id")
    private Long eventId;

    @Column(name = "memory_id")
    private Long memoryId;

    @Column(nullable = false, length = 30)
    private String verdict;

    @Column(length = 200)
    private String reason;
}
