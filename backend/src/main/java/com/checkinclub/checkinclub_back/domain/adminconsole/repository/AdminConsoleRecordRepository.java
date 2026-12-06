package com.checkinclub.checkinclub_back.domain.adminconsole.repository;

import com.checkinclub.checkinclub_back.domain.adminconsole.entity.AdminConsoleRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.List;

public interface AdminConsoleRecordRepository extends JpaRepository<AdminConsoleRecord, Long>, JpaSpecificationExecutor<AdminConsoleRecord> {
    long countByRecordType(String recordType);
    long countByRecordTypeAndStatusNot(String recordType, String status);
    long countByRecordTypeAndStatusIn(String recordType, List<String> statuses);
}