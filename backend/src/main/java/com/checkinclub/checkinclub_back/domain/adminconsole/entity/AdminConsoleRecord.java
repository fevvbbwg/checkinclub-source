package com.checkinclub.checkinclub_back.domain.adminconsole.entity;

import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "admin_console_records", indexes = {
        @Index(name = "idx_admin_record_type_created", columnList = "record_type, created_at"),
        @Index(name = "idx_admin_record_type_status", columnList = "record_type, status")
})
@Getter
@Setter
@NoArgsConstructor
public class AdminConsoleRecord extends BaseEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "record_id")
    private Long id;

    @Column(name = "record_type", nullable = false, length = 40)
    private String recordType;

    @Column(nullable = false, length = 250)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String content;

    @Column(nullable = false, length = 40)
    private String status = "OPEN";

    @Column(nullable = false, length = 20)
    private String priority = "NORMAL";

    @Column(length = 120)
    private String assignee;

    @Column(name = "related_id")
    private Long relatedId;

    @Column(name = "actor_name", length = 120)
    private String actorName;

    @Column(columnDefinition = "TEXT")
    private String metadata;

    @Column(name = "resolution_at")
    private LocalDateTime resolutionAt;
}
