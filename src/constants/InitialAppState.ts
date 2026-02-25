import { IAppState } from "@/interfaces/IAppState";

const defaultState: IAppState = {
    currentPhoto: undefined,
    layers: [],
    history: [],
    historyIndex: -1,
};

const data = JSON.stringify(defaultState);

const key = "app_state";

const getState = (defaultValue: string): string => {
    try {
        if (typeof localStorage !== 'undefined' && localStorage.getItem(key)) {
            const storageData = localStorage.getItem(key) as string;
            return storageData;
        }
    } catch (e) {
        return defaultValue;
    }
    return defaultValue;
}

export const saveState = (value: IAppState) => {
    return localStorage.setItem(key, JSON.stringify(value));
}

const parsed = JSON.parse(getState(data)) as IAppState;
// Ensure history fields are always present even from old stored state
export const InitialAppState: IAppState = {
    ...parsed,
    history: parsed.history ?? [],
    historyIndex: parsed.historyIndex ?? -1,
};
