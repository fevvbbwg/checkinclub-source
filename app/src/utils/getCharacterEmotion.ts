import type { CheckinCarEmotion } from '@/components/character/characterTypes';


export function getCharacterEmotion(
    successRate: number,
    hasConsecutiveFailures: boolean,
): CheckinCarEmotion {
    if (hasConsecutiveFailures) return 'sad';
    if (successRate >= 90) return 'overjoyed';
    if (successRate >= 70) return 'happy';
    if (successRate >= 40) return 'annoyed';
    return 'angry';
}
