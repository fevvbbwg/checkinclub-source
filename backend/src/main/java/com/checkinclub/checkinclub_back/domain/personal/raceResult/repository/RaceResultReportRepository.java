package com.checkinclub.checkinclub_back.domain.personal.raceResult.repository;

import com.checkinclub.checkinclub_back.domain.personal.raceResult.entity.RaceResultReport;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface RaceResultReportRepository extends JpaRepository<RaceResultReport, Long> {

    Optional<RaceResultReport> findByGoalId(Long goalId);
}
