package com.checkinclub.checkinclub_back.domain.adminconsole.service;

import com.checkinclub.checkinclub_back.domain.adminconsole.entity.AdminConsoleRecord;
import com.checkinclub.checkinclub_back.domain.adminconsole.repository.AdminConsoleRecordRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import jakarta.persistence.criteria.Predicate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.ArrayList;
import java.util.Locale;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
@Transactional
public class AdminConsoleRecordService {
    private final AdminConsoleRecordRepository repository;
    private final CheckInRepository checkInRepository;
    private final AdminRecordRealtimeService realtime;

    @Transactional(readOnly = true)
    public Page<AdminConsoleRecord> list(String type, String status, String search, Pageable pageable) {
        String recordType = normalizeType(type);
        String normalizedStatus = status == null || status.isBlank() ? null : status.trim().toLowerCase(Locale.ROOT);
        String normalizedSearch = search == null || search.isBlank() ? null : search.trim().toLowerCase(Locale.ROOT);

        Specification<AdminConsoleRecord> specification = (root, query, builder) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(builder.equal(root.get("recordType"), recordType));
            if (normalizedStatus != null) {
                predicates.add(builder.equal(builder.lower(root.get("status")), normalizedStatus));
            }
            if (normalizedSearch != null) {
                String pattern = "%" + normalizedSearch + "%";
                predicates.add(builder.or(
                        builder.like(builder.lower(root.get("title")), pattern),
                        builder.like(builder.lower(root.get("content")), pattern),
                        builder.like(builder.lower(root.get("assignee")), pattern)
                ));
            }
            return builder.and(predicates.toArray(Predicate[]::new));
        };

        return repository.findAll(specification, pageable);
    }
    public AdminConsoleRecord create(RecordInput input) {
        AdminConsoleRecord row = new AdminConsoleRecord();
        String type = normalizeType(input.type());
        if (List.of("FEATURED_CHECKIN", "ABNORMAL_CHECKIN").contains(type)) {
            if (input.relatedId() == null || !checkInRepository.existsById(input.relatedId())) throw new IllegalArgumentException("실제 체크인 ID를 입력하세요.");
        }
        row.setRecordType(type);
        row.setTitle(required(input.title(), "제목"));
        row.setContent(input.content());
        row.setStatus(blank(input.status(), "OPEN"));
        row.setPriority(blank(input.priority(), "NORMAL"));
        row.setAssignee(input.assignee());
        row.setRelatedId(input.relatedId());
        row.setMetadata(input.metadata());
        row.setActorName(currentActor());
        AdminConsoleRecord saved = repository.save(row);
        realtime.publishAfterCommit(saved.getRecordType(), saved.getId());
        realtime.publishAfterCommit("USER_ACTIVITY", null);
        audit("CREATE", saved);
        return saved;
    }

    public AdminConsoleRecord update(Long id, RecordInput input) {
        AdminConsoleRecord row = repository.findById(id).orElseThrow(() -> new IllegalArgumentException("관리자 데이터를 찾을 수 없습니다."));
        if (input.title() != null && !input.title().isBlank()) row.setTitle(input.title().trim());
        if (input.content() != null) row.setContent(input.content());
        if (input.status() != null) {
            String nextStatus = input.status().trim();
            if ("REPORT".equals(row.getRecordType()) && List.of("RESOLVED", "CLOSED").contains(nextStatus.toUpperCase(Locale.ROOT)) && row.getResolutionAt() == null) {
                row.setResolutionAt(LocalDateTime.now());
            }
            row.setStatus(nextStatus);
        }
        if (input.priority() != null) row.setPriority(input.priority().trim());
        if (input.assignee() != null) row.setAssignee(input.assignee().trim());
        if (input.relatedId() != null) row.setRelatedId(input.relatedId());
        if (input.metadata() != null) row.setMetadata(input.metadata());
        row.setActorName(currentActor());
        AdminConsoleRecord saved = repository.save(row);
        realtime.publishAfterCommit(saved.getRecordType(), saved.getId());
        realtime.publishAfterCommit("USER_ACTIVITY", null);
        audit("UPDATE", saved);
        return saved;
    }

    public AdminConsoleRecord archive(Long id) {
        AdminConsoleRecord row = repository.findById(id).orElseThrow(() -> new IllegalArgumentException("관리자 데이터를 찾을 수 없습니다."));
        row.setStatus("ARCHIVED");
        row.setActorName(currentActor());
        AdminConsoleRecord saved = repository.save(row);
        realtime.publishAfterCommit(saved.getRecordType(), saved.getId());
        realtime.publishAfterCommit("USER_ACTIVITY", null);
        audit("ARCHIVE", saved);
        return saved;
    }

    private void audit(String action, AdminConsoleRecord target) {
        if ("ADMIN_AUDIT".equals(target.getRecordType())) return;
        AdminConsoleRecord audit = new AdminConsoleRecord();
        audit.setRecordType("ADMIN_AUDIT");
        audit.setTitle(action + " · " + target.getRecordType() + " #" + target.getId());
        audit.setContent(target.getTitle());
        audit.setStatus("RECORDED");
        audit.setPriority("NORMAL");
        audit.setRelatedId(target.getId());
        audit.setActorName(currentActor());
        AdminConsoleRecord saved = repository.save(audit);
        realtime.publishAfterCommit("ADMIN_AUDIT", saved.getId());
    }

    private static String normalizeType(String value) {
        if (value == null || !value.matches("[A-Za-z0-9_]{1,40}")) throw new IllegalArgumentException("올바르지 않은 데이터 유형입니다.");
        return value.toUpperCase(Locale.ROOT);
    }
    private static String required(String value, String name) {
        if (value == null || value.isBlank()) throw new IllegalArgumentException(name + "을 입력하세요.");
        return value.trim();
    }
    private static String blank(String value, String fallback) { return value == null || value.isBlank() ? fallback : value.trim(); }
    private static String currentActor() {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication == null ? "unknown" : authentication.getName();
    }

    public record RecordInput(String type, String title, String content, String status, String priority, String assignee, Long relatedId, String metadata) {}
}
