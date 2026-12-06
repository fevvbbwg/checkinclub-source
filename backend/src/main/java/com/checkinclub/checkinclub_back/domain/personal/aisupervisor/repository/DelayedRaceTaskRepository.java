package com.checkinclub.checkinclub_back.domain.personal.aisupervisor.repository;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.entity.DelayedRaceTask;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.enums.TaskStatus;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.enums.TaskType;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDateTime;
import java.util.List;

public interface DelayedRaceTaskRepository
        extends JpaRepository<DelayedRaceTask, Long> {

    List<DelayedRaceTask> findByStatusAndScheduledAtBefore(
            TaskStatus status, LocalDateTime now
    );

    boolean existsByUserIdAndTaskTypeAndStatus(
            Long userId, TaskType taskType, TaskStatus status
    );
}