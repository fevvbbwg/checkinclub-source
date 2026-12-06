-- 차량 레벨을 users.exp 와 VehicleLevel 표 기준으로 다시 맞춘다.
-- 여러 번 실행해도 결과가 같다.

WITH lv AS (
    SELECT * FROM (VALUES
        (1,  '낡은 장난감 카트', 0),
        (2,  '클래식 카트',     150),
        (3,  '스쿠터',          400),
        (4,  '소형 해치백',     800),
        (5,  '무난한 세단',     1400),
        (6,  '스포티한 쿠페',   2200),
        (7,  '오프로드 SUV',    3200),
        (8,  '최고급 스포츠카', 4500),
        (9,  '하이퍼카',        6000),
        (10, 'F1 머신',         8000)
    ) AS t(level, vehicle_name, required_exp)
),
target AS (
    SELECT u.user_id,
           (SELECT l.level FROM lv l WHERE COALESCE(u.exp, 0) >= l.required_exp ORDER BY l.level DESC LIMIT 1) AS level
    FROM users u
)
UPDATE users u
SET vehicle_level = t.level,
    vehicle_name  = (SELECT l.vehicle_name FROM lv l WHERE l.level = t.level)
FROM target t
WHERE u.user_id = t.user_id
  AND u.vehicle_level IS DISTINCT FROM t.level;

-- 옛 profile 테이블도 같은 값으로 맞춘다
UPDATE profile p
SET vehicle_level = u.vehicle_level,
    vehicle_name  = u.vehicle_name
FROM users u
WHERE p.member_id = u.user_id
  AND (p.vehicle_level IS DISTINCT FROM u.vehicle_level OR p.vehicle_name IS DISTINCT FROM u.vehicle_name);
