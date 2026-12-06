export type CheckinCarEmotion =
    | "happy"
    | "angry"
    | "sad"
    | "instruct"
    | "overjoyed"
    | "annoyed";

export interface CheckinCarCharacterProps {
    emotion?: CheckinCarEmotion;
    width?: number;
    height?: number;
    level?: number;
}