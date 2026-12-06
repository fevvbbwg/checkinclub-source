package com.checkinclub.checkinclub_back.domain.ai.coach;

import java.util.Map;

/** 규칙 문장의 조사. 마지막 글자를 읽었을 때 받침이 있는지로 고른다 */
public final class Josa {

    private Josa() {}

    /** 숫자를 읽었을 때 받침 여부 (영 일 이 삼 사 오 육 칠 팔 구) */
    private static final boolean[] DIGIT_BATCHIM = {true, true, false, true, false, false, true, true, true, false};
    /** 자주 쓰는 영문 단위를 읽었을 때 받침 여부 */
    private static final Map<String, Boolean> LATIN_BATCHIM = Map.of("kg", true, "g", true, "km", false, "m", false,
            "L", false, "l", false, "ml", false);

    public static boolean batchim(String word) {
        String w = stripQuote(word);
        if (w.isEmpty()) return false;
        for (Map.Entry<String, Boolean> e : LATIN_BATCHIM.entrySet()) {
            if (w.endsWith(e.getKey()) && (w.length() == e.getKey().length()
                    || !Character.isLetter(w.charAt(w.length() - e.getKey().length() - 1)))) {
                return e.getValue();
            }
        }
        char c = w.charAt(w.length() - 1);
        if (isHangul(c)) return (c - '가') % 28 != 0;
        if (c >= '0' && c <= '9') return DIGIT_BATCHIM[c - '0'];
        return false;
    }

    /** ㄹ 받침도 '로'를 쓴다 */
    public static String ro(String word) {
        String w = stripQuote(word);
        char c = w.isEmpty() ? ' ' : w.charAt(w.length() - 1);
        boolean rieul = (isHangul(c) && (c - '가') % 28 == 8) || c == '1' || c == '7' || c == '8';
        return word + (batchim(word) && !rieul ? "으로" : "로");
    }

    public static String ieyo(String word) {
        return word + (batchim(word) ? "이에요" : "예요");
    }

    public static String eul(String word) {
        return word + (batchim(word) ? "을" : "를");
    }

    public static String eun(String word) {
        return word + (batchim(word) ? "은" : "는");
    }

    public static String iga(String word) {
        return word + (batchim(word) ? "이" : "가");
    }

    private static boolean isHangul(char c) {
        return c >= '가' && c <= '힣';
    }

    private static String stripQuote(String word) {
        return word == null ? "" : word.replaceAll("['\"’”]+$", "");
    }
}
