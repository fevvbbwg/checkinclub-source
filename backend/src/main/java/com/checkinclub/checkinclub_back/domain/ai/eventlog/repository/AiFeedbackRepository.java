package com.checkinclub.checkinclub_back.domain.ai.eventlog.repository;

import com.checkinclub.checkinclub_back.domain.ai.eventlog.entity.AiFeedback;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AiFeedbackRepository extends JpaRepository<AiFeedback, Long> {
}
