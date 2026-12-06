package com.checkinclub.checkinclub_back.scheduler;

import com.checkinclub.checkinclub_back.domain.social.crew.entity.Crew;
import com.checkinclub.checkinclub_back.domain.social.crew.enums.CrewStatus;
import com.checkinclub.checkinclub_back.domain.social.crew.repository.CrewRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class CrewLifecycleScheduler {

    private final CrewRepository crewRepository;

    @Scheduled(cron = "0 0 0 * * *") // 매일 자정 실행
    @Transactional
    public void processCrewLifecycles() {
        log.info("[CrewLifecycleScheduler] 크루 수명주기 스케줄러 실행 시작");
        LocalDate today = LocalDate.now();

        List<Crew> recruitingCrews = crewRepository.findByStatus(CrewStatus.RECRUITING);
        for (Crew crew : recruitingCrews) {
            if (crew.getRecruitEndDate() != null && crew.getRecruitEndDate().isBefore(today)) {
                if (crew.getStartDate() != null && crew.getStartDate().isAfter(today)) {
                    crew.setStatus(CrewStatus.WAITING_TO_START);
                    log.info("크루 모집 종료 (대기): {}", crew.getId());
                } else {
                    crew.setStatus(CrewStatus.IN_PROGRESS);
                    log.info("크루 모집 종료 (바로 시작): {}", crew.getId());
                }
            }
        }

        //  대기 중인 크루 -> 시작일 도래 시 진행 중으로 변경
        List<Crew> waitingCrews = crewRepository.findByStatus(CrewStatus.WAITING_TO_START);
        for (Crew crew : waitingCrews) {
            if (crew.getStartDate() != null && !crew.getStartDate().isAfter(today)) {
                crew.setStatus(CrewStatus.IN_PROGRESS);
                log.info("크루 시작일 도래 (진행 중): {}", crew.getId());
            }
        }

        // 진행 중인 크루 -> 종료일 도래 시 정산 및 완료 처리
        List<Crew> inProgressCrews = crewRepository.findByStatus(CrewStatus.IN_PROGRESS);
        for (Crew crew : inProgressCrews) {
            if (crew.getEndDate() != null && crew.getEndDate().isBefore(today)) {
                crew.setStatus(CrewStatus.COMPLETED);
                log.info("크루 종료일 초과 (완료): {}", crew.getId());
                // TODO: 랭킹 산정 및 정산
            }
        }

        log.info("[CrewLifecycleScheduler] 크루 수명주기 스케줄러 실행 종료");
    }
}
