package com.checkinclub.checkinclub_back.domain.adminconsole.service;

import com.checkinclub.checkinclub_back.domain.adminconsole.entity.AdminConsoleRecord;
import com.checkinclub.checkinclub_back.domain.adminconsole.repository.AdminConsoleRecordRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AdminActionAuditService {
    private final AdminConsoleRecordRepository records;
    private final AdminRecordRealtimeService realtime;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(String action, String targetType, Long targetId) {
        record(action, targetType, targetId, null);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(String action, String targetType, Long targetId, String reason) {
        AdminConsoleRecord audit = new AdminConsoleRecord();
        audit.setRecordType("ADMIN_AUDIT");
        audit.setTitle(action + " · " + targetType + (targetId == null ? "" : " #" + targetId));
        String target = targetId == null ? action : targetType + " ID " + targetId;
        audit.setContent(reason == null || reason.isBlank() ? target : target + " · 사유: " + reason.trim());
        audit.setStatus("RECORDED");
        audit.setPriority("NORMAL");
        audit.setRelatedId(targetId);
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        audit.setActorName(authentication == null ? "unknown" : authentication.getName());
        AdminConsoleRecord saved = records.save(audit);
        realtime.publishAfterCommit("ADMIN_AUDIT", saved.getId());
        realtime.publishAfterCommit("USER_ACTIVITY", null);
    }
}
