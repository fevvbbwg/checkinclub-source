package com.checkinclub.checkinclub_back.domain.personal.report.repository;

import com.checkinclub.checkinclub_back.domain.personal.report.entity.PersonalReport;
import com.checkinclub.checkinclub_back.domain.personal.report.enums.ReportType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface PersonalReportRepository extends JpaRepository<PersonalReport, Long> {

    @Query("""
            SELECT r FROM PersonalReport r
            LEFT JOIN FETCH r.goal
            WHERE r.user.id = :userId
            ORDER BY r.periodEnd DESC, r.id DESC
            """)
    List<PersonalReport> findAllByUser(@Param("userId") Long userId);

    Optional<PersonalReport> findByUserIdAndTypeAndPeriodStart(Long userId, ReportType type, LocalDate periodStart);

    Optional<PersonalReport> findFirstByUserIdAndTypeAndPeriodStartBetweenOrderByPeriodStartDesc(
            Long userId, ReportType type, LocalDate from, LocalDate to);

    Optional<PersonalReport> findByGoalIdAndType(Long goalId, ReportType type);

    boolean existsByGoalIdAndType(Long goalId, ReportType type);

    long countByUserIdAndReadFalse(Long userId);
}
