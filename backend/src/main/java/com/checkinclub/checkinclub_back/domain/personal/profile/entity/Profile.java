package com.checkinclub.checkinclub_back.domain.personal.profile.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Profile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long memberId;

    private String userHandle;    // 유저 고유 핸들
    private int vehicleLevel;     // 엔진 등급
    private String vehicleName;   // 차량 이름
    private int currentXp;        // 현재 경험치
    private int maxXp;            // 필요 경험치

    private int currentStreak;           // 연속 체크인 일수
    private int longestStreak;           // 🏆 [추가] 최고 연속 체크인 기록
    private int completedCheckinsCount;  // 완료된 목표 수
    private double totalDistance;        // 총 주행 거리
}