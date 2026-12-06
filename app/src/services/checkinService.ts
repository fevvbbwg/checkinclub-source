// import * as FileSystem from 'expo-file-system';
// import { Platform } from 'react-native'; // ★ OS별 URI 처리를 위해 추가
// import { CheckInFeedItem, CheckInRequest, CheckInResponse } from '../types/goal';
// import apiClient from './api';
//
// interface CheckInService {
//     checkIn: (taskId: number, data?: CheckInRequest) => Promise<CheckInResponse>;
//     convertImageToBase64: (localUri: string) => Promise<string>;
//     checkInWithPhoto: (taskId: number, note?: string, photoUri?: string | null, valueReported?: number | null) => Promise<CheckInResponse>;
//     getCheckInFeed: (filter?: string) => Promise<CheckInFeedItem[]>;
//     getCheckInHistory: () => Promise<CheckInFeedItem[]>;
// }
//
// const checkInService: CheckInService = {
//     // 단순 체크인 (사진 없을 때를 위한 레거시 지원용)
//     checkIn: async (taskId, data) => {
//         const response = await apiClient.post(`/checkins/tasks/${taskId}`, data || {});
//         return response.data.data;
//     },
//
//     // (선택사항) 이미지를 Base64로 변환할 때 사용
//     convertImageToBase64: async (localUri) => {
//         try {
//             const base64 = await FileSystem.readAsStringAsync(localUri, {
//                 encoding: 'base64',
//             });
//             return `data:image/jpeg;base64,${base64}`;
//         } catch (error) {
//             console.error('이미지 변환 실패:', error);
//             throw new Error('이미지 변환에 실패했습니다.');
//         }
//     },
//
//     /**
//      * MainForm/useMain에서 실제로 호출하는 핵심 메인 함수.
//      */
//     checkInWithPhoto: async (taskId, note, photoUri, valueReported) => {
//         try {
//             const formData = new FormData();
//
//             // 1. 사진 파일 처리 (백엔드의 @RequestPart("image")와 매칭)
//             if (photoUri) {
//                 const filename = photoUri.split('/').pop();
//                 const match = /\.(\w+)$/.exec(filename || '');
//                 const type = match ? `image/${match[1]}` : `image/jpeg`;
//
//                 formData.append('image', {
//                     uri: Platform.OS === 'android' ? photoUri : photoUri.replace('file://', ''),
//                     name: filename || `checkin_${Date.now()}.jpg`,
//                     type: type,
//                 } as any);
//             }
//
//             // 2. 체크인 데이터 처리 (백엔드의 @RequestPart("data")와 매칭)
//             const checkInData = {
//                 taskId: taskId,
//                 note: note?.trim() || undefined,
//                 valueReported: valueReported ?? undefined,
//             };
//
//             // Spring Boot가 @RequestPart 객체를 잘 읽을 수 있도록 블롭 구조화
//             formData.append('data', {
//                 string: JSON.stringify(checkInData),
//                 type: 'application/json',
//             } as any);
//
//             // 3. 백엔드 전송 (Consumes: multipart/form-data)
//             const response = await apiClient.post(`/checkins/tasks/${taskId}`, formData, {
//                 headers: {
//                     'Content-Type': 'multipart/form-data',
//                 },
//                 transformRequest: (data) => data, // Axios가 FormData를 변형하지 않도록 방어
//             });
//
//             return response.data.data;
//         } catch (error) {
//             console.error('체크인 멀티파트 프로세스 실패:', error);
//             throw error;
//         }
//     },
//
//     getCheckInFeed: async (filter = 'ALL') => {
//         const response = await apiClient.get('/checkins/feed', {
//             params: { filter }
//         });
//         return response.data.data;
//     },
//
//     getCheckInHistory: async () => {
//         const response = await apiClient.get('/checkins/my');
//         return response.data.data;
//     },
// };
//
// export default checkInService;
import * as FileSystem from 'expo-file-system';
import { Platform } from 'react-native'; // ★ OS별 URI 처리를 위해 추가
import { CheckInFeedItem, CheckInRequest, CheckInResponse } from '../types/goal';
import apiClient from './api';

interface CheckInService {
    checkIn: (taskId: number, data?: CheckInRequest) => Promise<CheckInResponse>;
    convertImageToBase64: (localUri: string) => Promise<string>;
    checkInWithPhoto: (taskId: number, note?: string, photoUri?: string | null, valueReported?: number | null) => Promise<CheckInResponse>;
    getCheckInFeed: (filter?: string) => Promise<CheckInFeedItem[]>;
    getCheckInHistory: () => Promise<CheckInFeedItem[]>;
}

const checkInService: CheckInService = {
    // 단순 체크인 (사진 없을 때를 위한 레거시 지원용)
    checkIn: async (taskId, data) => {
        const response = await apiClient.post(`/checkins/tasks/${taskId}`, data || {});
        return response.data.data;
    },

    // (선택사항) 이미지를 Base64로 변환할 때 사용
    convertImageToBase64: async (localUri) => {
        try {
            const base64 = await FileSystem.readAsStringAsync(localUri, {
                encoding: 'base64',
            });
            return `data:image/jpeg;base64,${base64}`;
        } catch (error) {
            console.error('이미지 변환 실패:', error);
            throw new Error('이미지 변환에 실패했습니다.');
        }
    },

    /**
     * MainForm/useMain에서 실제로 호출하는 핵심 메인 함수.
     * * 백엔드로 이미지를 전송하면, 백엔드에서 Vision AI/OCR 등 엄격한 검증을 수행하고
     * 성공 시 EXP 획득 및 차량 업그레이드 정보가 포함된 CheckInResponse를 반환합니다.
     */
    checkInWithPhoto: async (taskId, note, photoUri, valueReported) => {
        try {
            const formData = new FormData();

            // 1. 사진 파일 처리 (백엔드의 @RequestPart("image")와 매칭)
            if (photoUri) {
                // URI에서 파일명 추출, 없을 경우 타임스탬프 기반 이름 생성 방어 로직 추가
                const filename = photoUri.split('/').pop() || `checkin_${Date.now()}.jpg`;
                const match = /\.(\w+)$/.exec(filename);
                const type = match ? `image/${match[1]}` : `image/jpeg`;

                formData.append('image', {
                    uri: Platform.OS === 'android' ? photoUri : photoUri.replace('file://', ''),
                    name: filename,
                    type: type,
                } as any);
            }

            // 2. 체크인 데이터 처리 (백엔드의 @RequestPart("data")와 매칭)
            const checkInData = {
                taskId: taskId,
                note: note?.trim() || undefined,
                valueReported: valueReported ?? undefined,
            };

            // Spring Boot가 @RequestPart 객체를 잘 읽을 수 있도록 블롭 구조화 (JSON 명시)
            formData.append('data', {
                string: JSON.stringify(checkInData),
                type: 'application/json',
            } as any);

            // 3. 백엔드 전송 (Consumes: multipart/form-data)
            const response = await apiClient.post(`/checkins/tasks/${taskId}`, formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
                // Axios가 FormData 객체를 직렬화(stringify)하는 것을 방지
                transformRequest: (data) => data,
            });

            // Vision AI 검증 결과와 차량 진화(EXP) 데이터가 포함된 객체 반환
            return response.data.data;
        } catch (error) {
            console.error('Vision AI 체크인 멀티파트 프로세스 실패:', error);
            throw error;
        }
    },

    getCheckInFeed: async (filter = 'ALL') => {
        const response = await apiClient.get('/checkins/feed', {
            params: { filter }
        });
        return response.data.data;
    },

    getCheckInHistory: async () => {
        const response = await apiClient.get('/checkins/my');
        return response.data.data;
    },
};

export default checkInService;