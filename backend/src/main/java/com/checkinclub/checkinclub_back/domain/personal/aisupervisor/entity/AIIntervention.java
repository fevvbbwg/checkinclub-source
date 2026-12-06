package com.checkinclub.checkinclub_back.domain.personal.aisupervisor.entity;

import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.enums.InterventionType;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;
@Entity
@Table(name = "ai_interventions", indexes = {
        @Index(name = "idx_intervention_user", columnList = "user_id"),
        @Index(name = "idx_intervention_type", columnList = "intervention_type")
})
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class AIIntervention extends BaseEntity {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "intervention_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(name = "intervention_type", nullable = false)
    private InterventionType interventionType;

    @Column(name = "trigger_reason", nullable = false, columnDefinition = "TEXT")
    private String triggerReason;

    @Column(name = "analysis_content", columnDefinition = "TEXT")
    private String analysisContent;

    @Column(name = "recommendations_count")
    @Builder.Default
    private Integer recommendationsCount = 0;

    @Column(name = "user_response", length = 20)
    private String userResponse;

    @Column(name = "was_successful")
    private Boolean wasSuccessful;


}