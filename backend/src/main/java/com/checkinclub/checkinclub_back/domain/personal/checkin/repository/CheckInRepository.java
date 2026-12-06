package com.checkinclub.checkinclub_back.domain.personal.checkin.repository;

import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionKind;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckIn;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.CheckInStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface CheckInRepository extends JpaRepository<CheckIn, Long> {

    Optional<CheckIn> findByTaskId(Long taskId);

    boolean existsByTaskId(Long taskId);

    Optional<CheckIn> findByActionIdAndUserIdAndCheckinDate(Long actionId, Long userId, LocalDate date);

    List<CheckIn> findByUserIdAndCheckinDate(Long userId, LocalDate date);

    List<CheckIn> findByActionId(Long actionId);

    List<CheckIn> findByActionIdOrderByCheckinDateDesc(Long actionId);

    List<CheckIn> findByUserIdAndCheckinDateBetween(
            Long userId, LocalDate startDate, LocalDate endDate
    );

    List<CheckIn> findByUserIdAndCheckinDateBetweenOrderByCheckinDateAsc(
            Long userId, LocalDate startDate, LocalDate endDate
    );

    long countByUserId(Long userId);

    long countByCheckinDate(LocalDate checkinDate);

    @Query("SELECT c.checkinDate, COUNT(c) FROM CheckIn c WHERE c.checkinDate BETWEEN :startDate AND :endDate GROUP BY c.checkinDate ORDER BY c.checkinDate")
    List<Object[]> countByCheckinDateBetween(
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );

    long countByUserIdAndStatus(Long userId, CheckInStatus status);

    long countByUserIdAndIsLate(Long userId, boolean isLate);

    // 🚀 관리자 대시보드용: 특정 날짜의 총 체크인 수 카운트

    List<CheckIn> findByUserIdOrderByCreatedAtDesc(Long userId);

    /** 통합 검색: 메모나 할 일 이름에 검색어가 들어간 내 체크인 */
    @Query("""
            SELECT c FROM CheckIn c JOIN FETCH c.action a
            WHERE c.user.id = :userId
              AND (LOWER(c.note) LIKE LOWER(CONCAT('%', :q, '%')) ESCAPE '\\'
                   OR LOWER(a.title) LIKE LOWER(CONCAT('%', :q, '%')) ESCAPE '\\')
            ORDER BY c.checkinDate DESC, c.id DESC
            """)
    List<CheckIn> searchMine(@Param("userId") Long userId, @Param("q") String q, Pageable pageable);

    List<CheckIn> findByUserIdAndAction_Goal_IdOrderByCreatedAtDesc(Long userId, Long goalId);

    List<CheckIn> findTop10ByUserIdAndAction_Goal_IdOrderByCreatedAtDesc(Long userId, Long goalId);

    List<CheckIn> findByUserIdAndAction_KindOrderByCreatedAtDesc(Long userId, ActionKind kind);

    List<CheckIn> findByUserIdAndAction_Goal_IdAndAction_KindOrderByCreatedAtDesc(
            Long userId,
            Long goalId,
            com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionKind kind
    );

    List<CheckIn> findByAction_Goal_CrewIdOrderByCreatedAtDesc(Long workspaceId);

    // 🚀 관리자(Admin) 페이징 조회용 메서드 추가
    Page<CheckIn> findByAction_Kind(ActionKind kind, Pageable pageable);

    Page<CheckIn> findAllByUserIdOrderByCreatedAtDesc(Long userId, Pageable pageable);

    Page<CheckIn> findAllByAction_Goal_CrewIdOrderByCreatedAtDesc(Long workspaceId, Pageable pageable);

    @Query("""
            SELECT COUNT(DISTINCT c.checkinDate)
            FROM CheckIn c
            WHERE c.action.goal.id = :goalId
              AND c.user.id = :userId
              AND c.checkinDate BETWEEN :startDate AND :endDate
              AND c.status = com.checkinclub.checkinclub_back.domain.personal.checkin.enums.CheckInStatus.VERIFIED
            """)
    long countDistinctVerifiedDaysByGoal(
            @Param("goalId") Long goalId,
            @Param("userId") Long userId,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );
}
