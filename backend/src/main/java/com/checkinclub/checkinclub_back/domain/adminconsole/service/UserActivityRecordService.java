package com.checkinclub.checkinclub_back.domain.adminconsole.service;

import com.checkinclub.checkinclub_back.domain.adminconsole.entity.AdminConsoleRecord;
import com.checkinclub.checkinclub_back.domain.adminconsole.repository.AdminConsoleRecordRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class UserActivityRecordService {
    private final AdminConsoleRecordRepository records;
    private final AdminRecordRealtimeService realtime;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(String actorName, String action, String method, String path, Long relatedId) {
        AdminConsoleRecord record = new AdminConsoleRecord();
        record.setRecordType("USER_ACTIVITY");
        record.setTitle(action + " · " + actorName);
        record.setContent(method + " " + path);
        record.setStatus("RECORDED");
        record.setPriority("NORMAL");
        record.setActorName(actorName);
        record.setRelatedId(relatedId);
        AdminConsoleRecord saved = records.save(record);
        realtime.publishAfterCommit("USER_ACTIVITY", saved.getId());
    }
}
