export interface AsyncState<T>{
    data: T|null;
    loading: boolean;
    error: Error | null;

}

export type LoadingState = 'idle' | 'pending' | 'success' | 'error';

