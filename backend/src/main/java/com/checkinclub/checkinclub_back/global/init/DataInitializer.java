package com.checkinclub.checkinclub_back.global.init;

import com.checkinclub.checkinclub_back.domain.personal.action.entity.Action;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionKind;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionStatus;
import com.checkinclub.checkinclub_back.domain.personal.action.repository.ActionRepository;
import com.checkinclub.checkinclub_back.domain.personal.aiDesign.entity.AIDesignHistory;
import com.checkinclub.checkinclub_back.domain.personal.aiDesign.repository.AIDesignHistoryRepository;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.entity.AIIntervention;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.entity.AIRecommendation;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.enums.InterventionType;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.repository.AIInterventionRepository;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.repository.AIRecommendationRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckIn;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.DailyCheckinTask;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.ActionTaskStatusType;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.CheckInStatus;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.DailyCheckinTaskRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalType;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import com.checkinclub.checkinclub_back.domain.personal.profile.entity.Profile;
import com.checkinclub.checkinclub_back.domain.personal.profile.repository.ProfileRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.social.CrewMember.entity.CrewMember;
import com.checkinclub.checkinclub_back.domain.social.CrewMember.enums.MemberRole;
import com.checkinclub.checkinclub_back.domain.social.CrewMember.repository.CrewMemberRepository;
import com.checkinclub.checkinclub_back.domain.social.crew.entity.Crew;
import com.checkinclub.checkinclub_back.domain.social.crew.enums.CrewStatus;
import com.checkinclub.checkinclub_back.domain.social.crew.enums.CrewType;
import com.checkinclub.checkinclub_back.domain.social.crew.repository.CrewRepository;
import jakarta.annotation.PostConstruct;
import com.checkinclub.checkinclub_back.domain.vehicle.VehicleLevel;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Map;

/**
 * local-seed 프로파일을 명시적으로 활성화했을 때만 실행되는 시나리오 시드 데이터 생성기
 * 3개 크루, 8명 사용자, 다양한 체크인 패턴을 생성합니다.
 */
@Slf4j
@Component
@org.springframework.context.annotation.Profile("local-seed")
@RequiredArgsConstructor
public class DataInitializer {

    private final UserRepository userRepository;
    private final ProfileRepository profileRepository;
    private final GoalRepository goalRepository;
    private final ActionRepository actionRepository;
    private final DailyCheckinTaskRepository dailyCheckinTaskRepository;
    private final CheckInRepository checkInRepository;
    private final CrewRepository crewRepository;
    private final CrewMemberRepository crewMemberRepository;
    private final AIInterventionRepository aiInterventionRepository;
    private final AIRecommendationRepository aiRecommendationRepository;
    private final AIDesignHistoryRepository aiDesignHistoryRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${local-seed.password:}")
    private String localSeedPassword;

    @PostConstruct
    @Transactional
    public void init() {
        if (localSeedPassword == null || localSeedPassword.isBlank()) {
            log.info("[DataInitializer] local-seed.password가 설정되지 않아 샘플 데이터 생성을 건너뜁니다.");
            return;
        }

        if (userRepository.existsByUsername("godlife_racer")) {
            log.info("[DataInitializer] 시드 데이터가 이미 존재합니다. 건너뜁니다.");
            return;
        }

        log.info("[DataInitializer] ===== 시나리오 시드 데이터 생성 시작 =====");

        // ── 사용자 8명 생성 ──────────────────────────────────────
        User u1 = createUser("godlife_racer","갓생레이서",      "godlife@test.com", "01011111111", "https://i.pravatar.cc/240?img=12");
        User u2 = createUser("lee_jiwon",   "작심삼일졸업생",  "jiwon@test.com",   "01022222222",  "https://i.pravatar.cc/240?img=5");
        User u3 = createUser("park_seoyeon","이불밖은위험해",  "seoyeon@test.com", "01033333333",  "https://i.pravatar.cc/240?img=49");
        User u4 = createUser("han_doyun",   "번아웃피트인",    "doyun@test.com",   "01044444444",  "https://i.pravatar.cc/240?img=33");
        User u5 = createUser("choi_junhyuk","토익만렙가즈아",  "junhyuk@test.com", "01055555555", "https://i.pravatar.cc/240?img=15");
        User u6 = createUser("jung_sua",    "단어암기탈주범",  "sua@test.com",     "01066666666",  "https://i.pravatar.cc/240?img=47");
        User u7 = createUser("oh_chaerin",  "리스닝귀호강",    "chaerin@test.com", "01077777777",  "https://i.pravatar.cc/240?img=44");
        User u8 = createUser("yun_jaeho",   "배포완료세리머니","jaeho@test.com",   "01088888888", "https://i.pravatar.cc/240?img=68");

        // ── 크루 3개 생성 ─────────────────────────────────────────
        // 크루1: 30일 다이어트 레이스 — 진행 중, 20일 경과
        LocalDate c1Start = LocalDate.of(2026, 4, 1);
        LocalDate c1End   = LocalDate.of(2026, 4, 30);
        Crew crew1 = createCrew(u1, "💪 30일 다이어트 레이스",
                "30일간 매일 운동+식단으로 건강한 몸을 만들어요!",
                CrewType.SQUAD, CrewStatus.IN_PROGRESS, c1Start, c1End,
                "매일 운동 30분+식단 기록으로 체중 5kg 감량", 4, "fitness",
                "https://picsum.photos/seed/crew_fitness/800/450");

        // 크루2: 영어 100일 챌린지 — 진행 중, 45일 경과
        LocalDate c2Start = LocalDate.of(2026, 3, 6);
        LocalDate c2End   = LocalDate.of(2026, 6, 13);
        Crew crew2 = createCrew(u5, "📚 영어 100일 완주 챌린지",
                "100일 동안 매일 1시간, 꾸준함이 실력이 됩니다.",
                CrewType.SQUAD, CrewStatus.IN_PROGRESS, c2Start, c2End,
                "100일 매일 영어 공부로 토익 900점 달성", 3, "study",
                "https://picsum.photos/seed/crew_study/800/450");

        // 크루3: 앱 개발 완주기 — 완료 (30일 전 종료)
        LocalDate c3Start = LocalDate.of(2026, 2, 19);
        LocalDate c3End   = LocalDate.of(2026, 3, 20);
        Crew crew3 = createCrew(u8, "🚀 1인 앱 개발 완주기",
                "30일 만에 사이드 프로젝트를 기획-개발-배포까지!",
                CrewType.SQUAD, CrewStatus.COMPLETED, c3Start, c3End,
                "30일 안에 앱 개발 완성 및 배포", 2, "development",
                "https://picsum.photos/seed/crew_dev/800/450");

        // ── 크루 멤버 등록 ────────────────────────────────────────
        joinCrew(crew1, u1, MemberRole.LEADER, c1Start);
        joinCrew(crew1, u2, MemberRole.RACER,  c1Start);
        joinCrew(crew1, u3, MemberRole.RACER,  c1Start);
        joinCrew(crew1, u4, MemberRole.RACER,  c1Start);

        joinCrew(crew2, u5, MemberRole.LEADER, c2Start);
        joinCrew(crew2, u6, MemberRole.RACER,  c2Start);
        joinCrew(crew2, u7, MemberRole.RACER,  c2Start);

        joinCrew(crew3, u8, MemberRole.LEADER, c3Start);
        joinCrew(crew3, u1, MemberRole.RACER,  c3Start);

        // ══════════════════════════════════════════════════════════
        // 크루1 시나리오 (20일 경과)
        // ══════════════════════════════════════════════════════════
        final int d1 = 20;

        // u1 김민준 — 모범생 (19/20 = 95%)
        Goal g1u1 = createGoal(u1, crew1, "30일 건강 습관 만들기",
                "매일 운동 30분+식단 기록으로 건강한 생활 습관 형성",
                GoalType.TYPE_D, GoalStatus.GOAL_ACTIVE, c1Start, c1End);
        Action a1u1 = makeAction(u1, g1u1, "매일 운동 30분",  "걷기·달리기·홈트 중 30분 이상", ActionKind.EXECUTION, 1);
        Action a2u1 = makeAction(u1, g1u1, "식단 기록하기",   "하루 세 끼 식단 기록",           ActionKind.EXECUTION, 2);
        boolean[] p1u1 = skipDays(d1, 15); // 15일만 미스
        applyCheckins(u1, g1u1, new Action[]{a1u1, a2u1}, c1Start, p1u1,
                new String[]{"완료! 오늘도 꾸준히", "습관이 되어가고 있어요", "힘들었지만 해냈다!"}, d1);

        // u2 이지원 — 평범 (12/20 = 60%)
        Goal g1u2 = createGoal(u2, crew1, "건강한 다이어트 습관",
                "매일 조깅으로 체중 감량 목표",
                GoalType.TYPE_D, GoalStatus.GOAL_ACTIVE, c1Start, c1End);
        Action a1u2 = makeAction(u2, g1u2, "아침 조깅 30분",   "기상 후 30분 조깅", ActionKind.EXECUTION,   1);
        Action a2u2 = makeAction(u2, g1u2, "매일 체중 기록",   "아침 체중 측정 기록", ActionKind.MEASUREMENT, 2);
        boolean[] p1u2 = skipDays(d1, 2, 5, 7, 9, 12, 14, 17, 20);
        applyCheckins(u2, g1u2, new Action[]{a1u2, a2u2}, c1Start, p1u2,
                new String[]{"조깅 완료!", "오늘 체중 체크 완료", "조금씩 줄고 있어요"}, d1);

        // u3 박서연 — 게으름 (5/20 = 25%)
        Goal g1u3 = createGoal(u3, crew1, "체중 5kg 감량",
                "체중 65kg → 60kg 감량 목표",
                GoalType.TYPE_A, GoalStatus.GOAL_ACTIVE, c1Start, c1End);
        Action a1u3 = makeAction(u3, g1u3, "저녁 산책 20분", "저녁 식사 후 20분 산책", ActionKind.EXECUTION, 1);
        boolean[] p1u3 = skipDays(d1, 1,2,4,5,6,7,9,10,12,13,14,16,17,18,20);
        applyCheckins(u3, g1u3, new Action[]{a1u3}, c1Start, p1u3,
                new String[]{"겨우 완료...", "오늘은 했어요", "힘드네요"}, d1);

        // u4 한도윤 — 번아웃 (초반 9/10, 후반 2/10 = 55%)
        Goal g1u4 = createGoal(u4, crew1, "운동 루틴 만들기",
                "홈트레이닝으로 체력 증진",
                GoalType.TYPE_D, GoalStatus.GOAL_ACTIVE, c1Start, c1End);
        Action a1u4 = makeAction(u4, g1u4, "홈트레이닝 20분",   "유튜브 홈트 영상 따라하기",  ActionKind.EXECUTION, 1);
        Action a2u4 = makeAction(u4, g1u4, "단백질 보충제 섭취", "운동 후 단백질 보충제 섭취", ActionKind.EXECUTION, 2);
        // 1~9일 체크인, 10일 미스, 11~12일 체크인, 13~20일은 대부분 미스 (13, 15일만)
        boolean[] p1u4 = {true,true,true,true,true,true,true,true,true,false,
                true,true,true,false,true,false,false,false,false,false};
        applyCheckins(u4, g1u4, new Action[]{a1u4, a2u4}, c1Start, p1u4,
                new String[]{"열심히 했어요!", "오늘도 완료", "지치기 시작했어요..."}, d1);

        // ══════════════════════════════════════════════════════════
        // 크루2 시나리오 (45일 경과)
        // ══════════════════════════════════════════════════════════
        final int d2 = 45;

        // u5 최준혁 — 꾸준 (41/45 ≈ 91%)
        Goal g2u5 = createGoal(u5, crew2, "토익 900점 달성",
                "100일 영어 공부로 토익 900점 목표",
                GoalType.TYPE_D, GoalStatus.GOAL_ACTIVE, c2Start, c2End);
        Action a1u5 = makeAction(u5, g2u5, "영어 단어 30개 암기", "매일 30개 단어+복습",       ActionKind.EXECUTION, 1);
        Action a2u5 = makeAction(u5, g2u5, "영어 듣기 30분",      "유튜브/팟캐스트 30분 듣기", ActionKind.EXECUTION, 2);
        boolean[] p2u5 = ratePattern(d2, 0.91);
        applyCheckins(u5, g2u5, new Action[]{a1u5, a2u5}, c2Start, p2u5,
                new String[]{"영어 공부 완료!", "실력이 늘고 있어요", "꾸준히 하면 돼요"}, d2);

        // u6 정수아 — 의지만 있는 타입 (초반↑ → 후반↓, 약 50%)
        Goal g2u6 = createGoal(u6, crew2, "영어 기초 마스터",
                "단어·문법 공부로 영어 기초 다지기",
                GoalType.TYPE_D, GoalStatus.GOAL_ACTIVE, c2Start, c2End);
        Action a1u6 = makeAction(u6, g2u6, "영어 단어 20개 암기", "영어 단어 앱으로 20개 암기", ActionKind.EXECUTION, 1);
        // 구간별 패턴: 0~19 높음, 20~34 중간, 35~44 낮음
        boolean[] p2u6 = new boolean[d2];
        for (int i=0;  i<20; i++) p2u6[i] = (i!=5 && i!=12 && i!=18);
        for (int i=20; i<35; i++) p2u6[i] = (i%3 != 0);
        for (int i=35; i<45; i++) p2u6[i] = (i==36 || i==40);
        applyCheckins(u6, g2u6, new Action[]{a1u6}, c2Start, p2u6,
                new String[]{"단어 완료", "열심히 했어요", "요즘 바빠서..."}, d2);

        // u7 오채린 — 중간 (70%)
        Goal g2u7 = createGoal(u7, crew2, "영어 단어 누적 4,500개",
                "100일간 매일 45개 단어 암기로 총 4,500개 달성",
                GoalType.TYPE_B, GoalStatus.GOAL_ACTIVE, c2Start, c2End);
        Action a1u7 = makeAction(u7, g2u7, "영어 단어 45개 암기", "매일 45개 새 단어 암기",   ActionKind.EXECUTION, 1);
        Action a2u7 = makeAction(u7, g2u7, "영어 원서 10페이지",  "영어 원서 10페이지 읽기",   ActionKind.EXECUTION, 2);
        boolean[] p2u7 = ratePattern(d2, 0.70);
        applyCheckins(u7, g2u7, new Action[]{a1u7, a2u7}, c2Start, p2u7,
                new String[]{"단어 완료!", "영어 원서 재미있어요", "오늘도 완료"}, d2);

        // ══════════════════════════════════════════════════════════
        // 크루3 시나리오 (완료, 30일)
        // ══════════════════════════════════════════════════════════
        final int d3 = 30;

        // u8 윤재호 — 완주 (29/30 ≈ 97%)
        Goal g3u8 = createGoal(u8, crew3, "첫 iOS 앱 출시",
                "30일 안에 앱 개발 완성 후 앱스토어 출시",
                GoalType.TYPE_C, GoalStatus.COMPLETED, c3Start, c3End);
        Action a1u8 = makeAction(u8, g3u8, "코딩 2시간",    "매일 2시간 이상 개발",     ActionKind.EXECUTION, 1);
        Action a2u8 = makeAction(u8, g3u8, "git 커밋 1개+", "매일 최소 1커밋",          ActionKind.EXECUTION, 2);
        boolean[] p3u8 = skipDays(d3, 8);
        applyCheckins(u8, g3u8, new Action[]{a1u8, a2u8}, c3Start, p3u8,
                new String[]{"커밋 완료! 앱 완성이 보인다", "오늘 기능 추가 완료", "배포 준비 중!"}, d3);

        // u1 김민준 — 크루3 게스트 참여 (80%)
        Goal g3u1 = createGoal(u1, crew3, "웹 포트폴리오 사이트 완성",
                "30일 안에 개인 포트폴리오 사이트 개발 및 배포",
                GoalType.TYPE_C, GoalStatus.COMPLETED, c3Start, c3End);
        Action a1u1c3 = makeAction(u1, g3u1, "코딩 1시간+", "매일 1시간 이상 포트폴리오 개발", ActionKind.EXECUTION, 1);
        boolean[] p3u1 = ratePattern(d3, 0.80);
        applyCheckins(u1, g3u1, new Action[]{a1u1c3}, c3Start, p3u1,
                new String[]{"오늘도 개발 완료!", "포트폴리오 점점 완성되네요", "배포 완료!"}, d3);

        // ══════════════════════════════════════════════════════════
        // AI 개입 시나리오
        // ══════════════════════════════════════════════════════════
        seedAiScenarios(u3, g1u3, a1u3,         // 박서연: 초반 연속 실패 → 재설계 → 여전히 저조
                u4, g1u4, a1u4, a2u4,   // 한도윤: 후반 번아웃 → 재설계 → 미회복
                u6, g2u6, a1u6,          // 정수아: 후반 급락 → 실패 패턴 경고 → 진행 중
                c1Start, c2Start);

        // ══════════════════════════════════════════════════════════
        // 개인 목표 (크루 외) — 과거 완주 기록 + 진행 중, 인증 사진 포함
        // ══════════════════════════════════════════════════════════

        // 갓생레이서(u1): 과거 완주 — 21일 미라클모닝
        Goal pg1 = createPersonalGoal(u1, "21일 미라클모닝 챌린지",
                "매일 아침 6시 기상 + 스트레칭으로 아침형 인간 되기",
                GoalType.TYPE_D, GoalStatus.COMPLETED, "습관",
                LocalDate.of(2026, 2, 1), LocalDate.of(2026, 2, 21));
        Action pg1a1 = makeAction(u1, pg1, "아침 6시 기상 인증", "기상 직후 인증샷 찍기", ActionKind.EXECUTION, 1);
        Action pg1a2 = makeAction(u1, pg1, "스트레칭 10분", "기상 후 스트레칭 10분", ActionKind.EXECUTION, 2);
        applyCheckins(u1, pg1, new Action[]{pg1a1, pg1a2}, LocalDate.of(2026, 2, 1), skipDays(21, 6, 13),
                new String[]{"오늘도 6시 기상 성공!", "상쾌한 아침이에요", "미라클모닝 완주 직전!"}, 21);

        // 갓생레이서(u1): 진행 중 — 하루 물 2L
        Goal pg2 = createPersonalGoal(u1, "30일 하루 물 2L 마시기",
                "하루 2L 수분 섭취로 건강 챙기기",
                GoalType.TYPE_A, GoalStatus.GOAL_ACTIVE, "건강",
                LocalDate.of(2026, 4, 5), LocalDate.of(2026, 5, 5));
        Action pg2a1 = makeAction(u1, pg2, "물 2L 마시기", "하루 2L 마시고 기록", ActionKind.MEASUREMENT, 1);
        applyCheckins(u1, pg2, new Action[]{pg2a1}, LocalDate.of(2026, 4, 5), skipDays(15, 4, 9, 12),
                new String[]{"2L 완료!", "물 마시기 습관화 중", "오늘도 채웠어요"}, 15);

        // 번아웃피트인(u4): 과거 완주 — 14일 금연 도전
        Goal pg3 = createPersonalGoal(u4, "14일 금연 도전",
                "2주간 담배 없이 버티기",
                GoalType.TYPE_D, GoalStatus.COMPLETED, "건강",
                LocalDate.of(2026, 3, 1), LocalDate.of(2026, 3, 14));
        Action pg3a1 = makeAction(u4, pg3, "금연 인증", "하루 무흡연 인증", ActionKind.EXECUTION, 1);
        Action pg3a2 = makeAction(u4, pg3, "산책 15분", "흡연 욕구 시 산책 15분", ActionKind.EXECUTION, 2);
        applyCheckins(u4, pg3, new Action[]{pg3a1, pg3a2}, LocalDate.of(2026, 3, 1), skipDays(14, 5),
                new String[]{"오늘도 금연 성공", "산책으로 버텼어요", "2주 완주!"}, 14);

        // 토익만렙가즈아(u5): 과거 완주 — 한 달 독서 5권
        Goal pg4 = createPersonalGoal(u5, "한 달 독서 5권 읽기",
                "매일 30페이지씩 읽어 한 달에 5권 완독",
                GoalType.TYPE_B, GoalStatus.COMPLETED, "공부",
                LocalDate.of(2026, 3, 10), LocalDate.of(2026, 3, 29));
        Action pg4a1 = makeAction(u5, pg4, "책 30페이지 읽기", "매일 30페이지 독서", ActionKind.EXECUTION, 1);
        applyCheckins(u5, pg4, new Action[]{pg4a1}, LocalDate.of(2026, 3, 10), ratePattern(20, 0.85),
                new String[]{"30페이지 완독", "오늘 한 챕터 끝!", "독서 습관 자리잡는 중"}, 20);

        // ══════════════════════════════════════════════════════════
        // 갓생레이서(u1): 코스 재설계 내역 (데모용 — 높은 완주율 유지 위한 최적화)
        // ══════════════════════════════════════════════════════════
        AIIntervention godlifeIntervention = aiInterventionRepository.save(AIIntervention.builder()
                .user(u1)
                .interventionType(InterventionType.RACE_COURSE_REDESIGN)
                .triggerReason("초반 5일 운동 강도 대비 회복 신호 감지. 지속 가능성 최적화 제안.")
                .analysisContent("갓생레이서님은 완주율이 높지만 운동 30분이 일부 날 부담으로 작용했어요. " +
                        "운동 시간을 20분으로 조정하고 식단 기록을 간소화해 페이스를 더 안정적으로 유지하도록 권고합니다.")
                .recommendationsCount(1)
                .userResponse("ACCEPTED")
                .wasSuccessful(true)
                .build());

        aiRecommendationRepository.save(AIRecommendation.builder()
                .intervention(godlifeIntervention)
                .user(u1)
                .recommendedTitle("매일 운동 20분 (강도 최적화)")
                .recommendedDescription("운동 30분 → 20분으로 조정. 짧고 굵게 매일 유지해 완주율을 더 끌어올려요.")
                .recommendedRecurrenceRule("DAILY")
                .aiReasoning("높은 완주율 유지를 위해 부담 구간을 줄이는 미세 조정.")
                .expectedSuccessRate(BigDecimal.valueOf(95.0))
                .status("ACCEPTED")
                .originalGoalId(g1u1.getId())
                .originalActionId(a1u1.getId())
                .build());

        aiDesignHistoryRepository.save(AIDesignHistory.builder()
                .user(u1).goal(g1u1).version(1).designType("INITIAL")
                .designReason("매일 운동 30분 + 식단 기록 루틴 최초 설계")
                .completionRateAtTime(0).wasEffective(true).effectivenessRate(95)
                .aiOutput(Map.of("actions", "[매일 운동 30분, 식단 기록하기]"))
                .build());

        aiDesignHistoryRepository.save(AIDesignHistory.builder()
                .user(u1).goal(g1u1).version(2).designType("REDESIGN")
                .designReason("완주율은 높으나 운동 30분 부담 신호 → 20분으로 강도 최적화.")
                .failureSummary("5·9일차 운동을 미루는 경미한 패턴 감지.")
                .completionRateAtTime(95).wasEffective(true).effectivenessRate(97)
                .aiOutput(Map.of("actions", "[매일 운동 20분, 식단 기록 간소화]"))
                .build());

        // ══════════════════════════════════════════════════════════
        // 추가 크루 (둘러보기/추천 + 크루 활동 미리보기용)
        // ══════════════════════════════════════════════════════════
        LocalDate may20 = LocalDate.of(2026, 5, 20);
        LocalDate jul15 = LocalDate.of(2026, 7, 15);
        LocalDate jun01 = LocalDate.of(2026, 6, 1);
        LocalDate aug01 = LocalDate.of(2026, 8, 1);

        seedExtraCrew(u2, java.util.List.of(u3, u7), "🏃 새벽 러닝 크루",
                "매일 아침 5km씩, 함께 달려요", CrewStatus.IN_PROGRESS, may20, jul15,
                "주 5회 5km 러닝 완주", "러닝", "https://picsum.photos/seed/crew_running/800/450",
                "매일 5km 러닝", "아침 5km 달리기", "기상 후 5km 러닝 인증", 16, 0.82);

        seedExtraCrew(u5, java.util.List.of(u6), "✍️ 30일 글쓰기 챌린지",
                "매일 한 편씩, 글쓰기 근육 키우기", CrewStatus.IN_PROGRESS, may20, jul15,
                "30일 매일 블로그 1편 발행", "글쓰기", "https://picsum.photos/seed/crew_writing/800/450",
                "블로그 글 1편 쓰기", "블로그 1편 작성", "주제 자유, 500자 이상", 18, 0.72);

        seedExtraCrew(u7, java.util.List.of(u4, u1), "🧘 매일 명상 클럽",
                "하루 10분 마음 챙김", CrewStatus.IN_PROGRESS, jun01, aug01,
                "매일 명상 10분 습관화", "명상", "https://picsum.photos/seed/crew_meditation/800/450",
                "명상 10분", "10분 명상하기", "조용한 곳에서 호흡 명상 10분", 12, 0.9);

        seedExtraCrew(u8, java.util.List.of(u1, u2, u3), "💰 짠테크 가계부 크루",
                "매일 가계부 쓰고 돈 모으기", CrewStatus.IN_PROGRESS, may20, jul15,
                "매일 가계부 작성으로 한 달 30만원 절약", "재테크", "https://picsum.photos/seed/crew_money/800/450",
                "가계부 작성", "오늘 지출 가계부 기록", "지출 항목·금액 모두 기록", 20, 0.85);

        seedExtraCrew(u3, java.util.List.of(u5, u6), "📷 하루 한 컷",
                "매일 사진 한 장으로 일상 기록", CrewStatus.RECRUITING, jun01, aug01,
                "매일 사진 1장 업로드", "사진", "https://picsum.photos/seed/crew_photo/800/450",
                null, null, null, 0, 0);

        seedExtraCrew(u6, java.util.List.of(u8), "🎸 기타 마스터 30일",
                "매일 20분, 한 곡 완주 도전", CrewStatus.RECRUITING, jun01, aug01,
                "30일 매일 기타 20분 연습", "음악", "https://picsum.photos/seed/crew_guitar/800/450",
                null, null, null, 0, 0);

        log.info("[DataInitializer] ===== 시드 데이터 생성 완료 =====");
    }

    // ── AI 개입 시나리오 일괄 생성 ─────────────────────────────────
    private void seedAiScenarios(
            User u3, Goal g1u3, Action a1u3,
            User u4, Goal g1u4, Action a1u4, Action a2u4,
            User u6, Goal g2u6, Action a1u6,
            LocalDate c1Start, LocalDate c2Start) {

        // ─ 박서연: 초반(4~6일) 연속 3회 실패 → 코스 재설계 개입 ─
        // 개입 시점: 크루1 7일차 (April 7)
        AIIntervention seoyeonIntervention = aiInterventionRepository.save(AIIntervention.builder()
                .user(u3)
                .interventionType(InterventionType.RACE_COURSE_REDESIGN)
                .triggerReason("4일 연속 미체크인 감지 (4/4~4/7). 현재 달성률 25% 미만.")
                .analysisContent("박서연님의 저녁 산책 루틴이 4일 연속 실패했습니다. " +
                        "저녁 시간대 실행 장벽이 높은 것으로 분석됩니다. " +
                        "시간대를 점심으로 변경하거나 목표량을 10분으로 줄이는 것을 권고합니다.")
                .recommendationsCount(2)
                .userResponse("ACCEPTED")
                .wasSuccessful(false)
                .build());

        aiRecommendationRepository.save(AIRecommendation.builder()
                .intervention(seoyeonIntervention)
                .user(u3)
                .recommendedTitle("점심 산책 10분")
                .recommendedDescription("점심 식사 후 짧게 10분만 걷기. 퇴근 후보다 훨씬 실행하기 쉬워요.")
                .recommendedRecurrenceRule("DAILY")
                .aiReasoning("저녁 루틴 실패 패턴 → 낮 시간대로 이동. 목표량을 절반으로 줄여 심리적 부담 감소.")
                .expectedSuccessRate(BigDecimal.valueOf(62.0))
                .status("ACCEPTED")
                .originalGoalId(g1u3.getId())
                .originalActionId(a1u3.getId())
                .build());

        aiRecommendationRepository.save(AIRecommendation.builder()
                .intervention(seoyeonIntervention)
                .user(u3)
                .recommendedTitle("계단 이용하기")
                .recommendedDescription("엘리베이터 대신 계단 사용. 별도 시간 없이 일상에서 운동 가능.")
                .recommendedRecurrenceRule("DAILY")
                .aiReasoning("시간 확보 어려운 생활 패턴에 맞는 최소 마찰 전략.")
                .expectedSuccessRate(BigDecimal.valueOf(71.0))
                .status("PENDING")
                .originalGoalId(g1u3.getId())
                .build());

        // 박서연 AIDesignHistory: v1 초기 설계
        aiDesignHistoryRepository.save(AIDesignHistory.builder()
                .user(u3)
                .goal(g1u3)
                .version(1)
                .designType("INITIAL")
                .designReason("사용자 목표(체중 감량) 기반 최초 코스 설계")
                .completionRateAtTime(0)
                .aiOutput(Map.of("actions", "[저녁 산책 20분]", "goalType", "TYPE_A"))
                .build());

        // 박서연 AIDesignHistory: v2 재설계 (개입 후)
        aiDesignHistoryRepository.save(AIDesignHistory.builder()
                .user(u3)
                .goal(g1u3)
                .version(2)
                .designType("REDESIGN")
                .designReason("4일 연속 저녁 산책 실패. 시간대·목표량 조정 재설계.")
                .failureSummary("저녁 시간대 실행률 0%. 퇴근 피로도 및 의지력 소진 패턴 감지.")
                .completionRateAtTime(10)
                .wasEffective(false)
                .effectivenessRate(20)
                .aiOutput(Map.of("actions", "[점심 산책 10분, 계단 이용하기]", "goalType", "TYPE_A"))
                .build());

        // ─ 한도윤: 후반(11일~) 번아웃 → 재설계 개입 ─
        // 개입 시점: 크루1 14일차 (April 14) — 연속 3일 실패 후
        AIIntervention doyunIntervention = aiInterventionRepository.save(AIIntervention.builder()
                .user(u4)
                .interventionType(InterventionType.RACE_COURSE_REDESIGN)
                .triggerReason("11~13일 연속 3일 미체크인. 초반 9일 연속 체크인 후 급격한 번아웃 패턴.")
                .analysisContent("한도윤님은 초반 9일간 모범적으로 수행했으나 이후 급격히 실행력이 저하되었습니다. " +
                        "강도 높은 루틴의 피로 누적으로 분석됩니다. " +
                        "운동 시간을 줄이고 주 5일로 빈도를 조정하거나, 더 가벼운 활동으로 전환을 권고합니다.")
                .recommendationsCount(2)
                .userResponse("ACCEPTED")
                .wasSuccessful(false)
                .build());

        aiRecommendationRepository.save(AIRecommendation.builder()
                .intervention(doyunIntervention)
                .user(u4)
                .recommendedTitle("홈트 10분 (경량화)")
                .recommendedDescription("기존 20분 → 10분으로 단축. 스트레칭 위주로 부담 없이 유지.")
                .recommendedRecurrenceRule("DAILY")
                .aiReasoning("번아웃 구간 이후 재진입 시 목표 하향 조정이 지속성에 더 효과적.")
                .expectedSuccessRate(BigDecimal.valueOf(55.0))
                .status("ACCEPTED")
                .originalGoalId(g1u4.getId())
                .originalActionId(a1u4.getId())
                .build());

        aiRecommendationRepository.save(AIRecommendation.builder()
                .intervention(doyunIntervention)
                .user(u4)
                .recommendedTitle("휴식일 허용 (주 2회)")
                .recommendedDescription("매일 강제 운동 대신 주 5일 운동 + 2일 자유. 죄책감 없이 쉴 수 있어요.")
                .recommendedRecurrenceRule("WEEKLY_5")
                .aiReasoning("완벽주의적 루틴이 번아웃의 원인. 유연한 일정으로 장기 지속성 확보.")
                .expectedSuccessRate(BigDecimal.valueOf(68.0))
                .status("PENDING")
                .originalGoalId(g1u4.getId())
                .build());

        // 한도윤 AIDesignHistory: v1 초기 설계
        aiDesignHistoryRepository.save(AIDesignHistory.builder()
                .user(u4)
                .goal(g1u4)
                .version(1)
                .designType("INITIAL")
                .designReason("매일 홈트 + 단백질 보충 루틴 최초 설계")
                .completionRateAtTime(0)
                .wasEffective(true)
                .effectivenessRate(90)
                .aiOutput(Map.of("actions", "[홈트레이닝 20분, 단백질 보충제 섭취]"))
                .build());

        // 한도윤 AIDesignHistory: v2 재설계 (번아웃 후)
        aiDesignHistoryRepository.save(AIDesignHistory.builder()
                .user(u4)
                .goal(g1u4)
                .version(2)
                .designType("REDESIGN")
                .designReason("9일 고강도 수행 후 급격한 번아웃. 지속 가능한 강도로 재설계.")
                .failureSummary("11~13일 3일 연속 미체크인. 초반 과부하로 인한 의지력 고갈 패턴.")
                .completionRateAtTime(55)
                .wasEffective(false)
                .effectivenessRate(30)
                .aiOutput(Map.of("actions", "[홈트 10분(경량화), 휴식일 허용]"))
                .build());

        // ─ 정수아: 후반 급락 → 실패 패턴 경고 ─
        // 개입 시점: 크루2 39일차 (April 13) — 35일 이후 급락 구간 진입 후
        AIIntervention suaIntervention = aiInterventionRepository.save(AIIntervention.builder()
                .user(u6)
                .interventionType(InterventionType.FAILURE_PATTERN)
                .triggerReason("35~38일 4일 연속 미체크인. 전반 달성률 80% → 현재 50%로 하락 중.")
                .analysisContent("정수아님의 초반 의욕 대비 후반 실행력이 현저히 낮아졌습니다. " +
                        "단어 암기 앱 사용 빈도가 줄고 있으며, 학습 루틴이 무너진 것으로 보입니다. " +
                        "목표를 20개 → 10개로 줄이거나 학습 시간을 고정하는 방법을 권고합니다.")
                .recommendationsCount(2)
                .userResponse("VIEWED")
                .wasSuccessful(null)
                .build());

        aiRecommendationRepository.save(AIRecommendation.builder()
                .intervention(suaIntervention)
                .user(u6)
                .recommendedTitle("영어 단어 10개 암기")
                .recommendedDescription("기존 20개 → 10개로 절반 축소. 양보다 꾸준함이 중요해요.")
                .recommendedRecurrenceRule("DAILY")
                .aiReasoning("목표량 과부하 → 완주 실패 반복 패턴. 절반으로 줄여 성취감 회복.")
                .expectedSuccessRate(BigDecimal.valueOf(72.0))
                .status("PENDING")
                .originalGoalId(g2u6.getId())
                .originalActionId(a1u6.getId())
                .build());

        aiRecommendationRepository.save(AIRecommendation.builder()
                .intervention(suaIntervention)
                .user(u6)
                .recommendedTitle("고정 시간 학습 (아침 7시)")
                .recommendedDescription("매일 아침 7시 10분, 기상 직후 단어 학습. 의지력이 필요 없는 루틴화.")
                .recommendedRecurrenceRule("DAILY")
                .aiReasoning("불규칙한 학습 시간이 실행 장벽을 높임. 습관 고리 형성을 위한 고정 시간 설정.")
                .expectedSuccessRate(BigDecimal.valueOf(65.0))
                .status("PENDING")
                .originalGoalId(g2u6.getId())
                .build());

        // 정수아 AIDesignHistory: v1 초기 설계
        aiDesignHistoryRepository.save(AIDesignHistory.builder()
                .user(u6)
                .goal(g2u6)
                .version(1)
                .designType("INITIAL")
                .designReason("영어 기초 마스터 목표 기반 최초 코스 설계")
                .completionRateAtTime(0)
                .wasEffective(true)
                .effectivenessRate(80)
                .aiOutput(Map.of("actions", "[영어 단어 20개 암기]"))
                .build());
    }

    // ── 사용자 생성 ───────────────────────────────────────────────
    private User createUser(String username, String nickname, String email,
                            String phone, String profileImageUrl) {
        // 시드 계정은 EXP 0 에서 시작하므로 차량도 표의 첫 단계로 맞춘다
        VehicleLevel startLevel = VehicleLevel.getLevelByExp(0);
        int vehicleLevel = startLevel.getLevel();
        String vehicleName = startLevel.getVehicleName();
        User user = userRepository.save(User.builder()
                .username(username)
                .passwordHash(passwordEncoder.encode(localSeedPassword))
                .email(email)
                .role("ROLE_USER")
                .status("ACTIVE")
                .nickname(nickname)
                .profileImageUrl(profileImageUrl)
                .vehicleLevel(vehicleLevel)
                .vehicleName(vehicleName)
                .energy(100)
                .totalDistance(0L)
                .currentStreak(0)
                .longestStreak(0)
                .consecutiveFailures(0)
                .recoveryMode(false)
                .aiAnalysisScore(BigDecimal.valueOf(1.00))
                .morningBriefingTime(LocalTime.of(8, 0))
                .phone(phone)
                .build());

        profileRepository.save(Profile.builder()
                .memberId(user.getId())
                .userHandle("@" + nickname)
                .vehicleLevel(vehicleLevel)
                .vehicleName(vehicleName)
                .currentXp(0)
                .maxXp(100)
                .currentStreak(0)
                .longestStreak(0)
                .completedCheckinsCount(0)
                .totalDistance(0.0)
                .build());

        return user;
    }

    // ── 크루 생성 ─────────────────────────────────────────────────
    private Crew createCrew(User creator, String name, String description,
                            CrewType type, CrewStatus status,
                            LocalDate startDate, LocalDate endDate,
                            String crewGoal, int memberCount, String trackTheme,
                            String coverImageUrl) {
        return crewRepository.save(Crew.builder()
                .creator(creator)
                .crewType(type)
                .name(name)
                .description(description)
                .coverImageUrl(coverImageUrl)
                .trackTheme(trackTheme)
                .isPublic(true)
                .maxMembers(10)
                .currentMembersCount(memberCount)
                .totalTeamDistance(0L)
                .averageCompletionRate(BigDecimal.ZERO)
                .recruitStartDate(startDate.minusDays(7))
                .recruitEndDate(startDate.minusDays(1))
                .startDate(startDate)
                .endDate(endDate)
                .status(status)
                .crewGoal(crewGoal)
                .build());
    }

    // ── 추가 크루 + 활동(체크인) 일괄 생성 ─────────────────────────
    private void seedExtraCrew(User leader, java.util.List<User> members, String name, String desc,
                               CrewStatus status, LocalDate start, LocalDate end, String crewGoal,
                               String theme, String cover, String goalTitle, String actionTitle,
                               String actionDesc, int days, double rate) {
        Crew crew = createCrew(leader, name, desc, CrewType.SQUAD, status, start, end,
                crewGoal, members.size() + 1, theme, cover);
        joinCrew(crew, leader, MemberRole.LEADER, start);
        for (User m : members) joinCrew(crew, m, MemberRole.RACER, start);

        if (days > 0) {
            Goal g = createGoal(leader, crew, goalTitle, crewGoal,
                    GoalType.TYPE_D, GoalStatus.GOAL_ACTIVE, start, end);
            Action a = makeAction(leader, g, actionTitle, actionDesc, ActionKind.EXECUTION, 1);
            applyCheckins(leader, g, new Action[]{a}, start, ratePattern(days, rate),
                    new String[]{"오늘도 완료!", "꾸준히 가는 중", "좋은 페이스에요"}, days);
        }
    }

    // ── 크루 멤버 등록 ─────────────────────────────────────────────
    private void joinCrew(Crew crew, User user, MemberRole role, LocalDate joinDate) {
        crewMemberRepository.save(CrewMember.builder()
                .workspace(crew)
                .user(user)
                .role(role)
                .memberTotalDistance(0L)
                .memberCompletionRate(BigDecimal.ZERO)
                .memberRank(0)
                .joinedAt(joinDate.atStartOfDay())
                .build());
    }

    // ── 목표 생성 ─────────────────────────────────────────────────
    private Goal createGoal(User user, Crew crew, String title, String description,
                            GoalType goalType, GoalStatus status,
                            LocalDate startDate, LocalDate targetDate) {
        return goalRepository.save(Goal.builder()
                .user(user)
                .crewId(crew == null ? null : crew.getId())
                .goalType(goalType)
                .title(title)
                .description(description)
                .category(categoryOf(crew))
                .status(status)
                .isAiGenerated(false)
                .completionRate(BigDecimal.ZERO)
                .actionCompletionRate(BigDecimal.ZERO)
                .outcomeProgressRate(BigDecimal.ZERO)
                .startDate(startDate)
                .targetDate(targetDate)
                .build());
    }

    // ── 개인 목표 생성 (크루 없이, 카테고리 지정) ──────────────────
    private Goal createPersonalGoal(User user, String title, String description,
                                    GoalType goalType, GoalStatus status, String category,
                                    LocalDate startDate, LocalDate targetDate) {
        return goalRepository.save(Goal.builder()
                .user(user)
                .goalType(goalType)
                .title(title)
                .description(description)
                .category(category)
                .status(status)
                .isAiGenerated(false)
                .completionRate(BigDecimal.ZERO)
                .actionCompletionRate(BigDecimal.ZERO)
                .outcomeProgressRate(BigDecimal.ZERO)
                .startDate(startDate)
                .targetDate(targetDate)
                .completedAt(status == GoalStatus.COMPLETED ? targetDate.atTime(20, 0) : null)
                .build());
    }

    // ── 액션 생성 ─────────────────────────────────────────────────
    private Action makeAction(User user, Goal goal, String title, String description,
                              ActionKind kind, int seq) {
        ActionStatus aStatus = (goal.getStatus() == GoalStatus.COMPLETED)
                ? ActionStatus.COMPLETED : ActionStatus.ACTIVE;
        return actionRepository.save(Action.builder()
                .user(user)
                .goal(goal)
                .title(title)
                .description(description)
                .kind(kind)
                .sequenceOrder(seq)
                .verificationMethod("CHECK_ONLY")
                .recurrenceRule("DAILY")
                .difficultyLevel(2)
                .status(aStatus)
                .currentStreak(0)
                .successfulCheckins(0)
                .totalCheckins(0)
                .completionRate(BigDecimal.ZERO)
                .consecutiveFailures(0)
                .nextCheckinDue(LocalDateTime.of(2026, 4, 20, 23, 59))
                .build());
    }

    // ── 체크인 일괄 생성 ───────────────────────────────────────────
    private void applyCheckins(User user, Goal goal, Action[] actions,
                               LocalDate startDate, boolean[] pattern,
                               String[] notes, int days) {
        int totalDone = 0;
        int total = 0;

        for (int day = 0; day < days; day++) {
            LocalDate date = startDate.plusDays(day);
            boolean done = pattern[day];

            for (Action action : actions) {
                DailyCheckinTask task = dailyCheckinTaskRepository.save(DailyCheckinTask.builder()
                        .action(action)
                        .goal(goal)
                        .user(user)
                        .taskDate(date)
                        .title(action.getTitle())
                        .description(action.getDescription())
                        .actionKind(action.getKind())
                        .verificationMethod(action.getVerificationMethod())
                        .status(done ? ActionTaskStatusType.COMPLETED : ActionTaskStatusType.MISSED)
                        .dueAt(date.atTime(23, 59))
                        .completedAt(done ? date.atTime(19 + (day % 4), 30) : null)
                        .build());

                if (done) {
                    String proof = (action == actions[0] && day % 2 == 0)
                            ? "https://picsum.photos/seed/proof_" + goal.getId() + "_" + day + "/600/600"
                            : null;
                    checkInRepository.save(CheckIn.builder()
                            .task(task)
                            .action(action)
                            .user(user)
                            .checkinDate(date)
                            .note(notes[day % notes.length])
                            .proofImageUrl(proof)
                            .status(CheckInStatus.VERIFIED)
                            .isLate(false)
                            .distanceEarned(10L)
                            .build());
                    totalDone++;
                    action.recordCheckIn(true);
                } else {
                    action.recordCheckIn(false);
                }
                total++;
                actionRepository.save(action);
            }
        }

        // 목표 완료율 반영
        if (total > 0) {
            BigDecimal rate = BigDecimal.valueOf(totalDone)
                    .divide(BigDecimal.valueOf(total), 2, RoundingMode.HALF_UP)
                    .multiply(BigDecimal.valueOf(100));
            goal.updateActionCompletionRate(rate);
            goal.updateCompletionRate(rate);
            goalRepository.save(goal);
        }
    }

    // ── 헬퍼: 크루 트랙 테마 → 목표 카테고리(한국어) ───────────────
    private String categoryOf(Crew crew) {
        String t = crew != null ? crew.getTrackTheme() : null;
        if (t == null) return "기타";
        return switch (t) {
            case "fitness" -> "운동";
            case "study" -> "공부";
            case "development" -> "개발";
            default -> t;
        };
    }

    // ── 헬퍼: 특정 날(1-based)을 미스로 만드는 패턴 ───────────────
    private boolean[] skipDays(int days, int... skipOnes) {
        boolean[] p = new boolean[days];
        java.util.Arrays.fill(p, true);
        for (int d : skipOnes) {
            if (d >= 1 && d <= days) p[d - 1] = false;
        }
        return p;
    }

    // ── 헬퍼: 목표 달성률로 균등 분포 패턴 생성 ──────────────────
    private boolean[] ratePattern(int days, double rate) {
        boolean[] p = new boolean[days];
        java.util.Arrays.fill(p, true);
        int missCount = days - (int) Math.round(days * rate);
        if (missCount > 0) {
            double step = (double) days / missCount;
            for (int i = 0; i < missCount; i++) {
                int idx = (int) (i * step + step / 2.0);
                if (idx < days) p[idx] = false;
            }
        }
        return p;
    }
}
