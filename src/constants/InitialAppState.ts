import { IAppState } from "@/interfaces/IAppState";
import Cryptr from "cryptr";

const data = JSON.stringify({
    session: undefined
});

const key = "app_state";

const getState = (defaultValue: string) => {
    try {
        if(localStorage.getItem(key)) {
            const storageData = localStorage.getItem(key) as string;
            // const data = cryptr.decrypt(storageData);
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


export const InitialAppState: IAppState = JSON.parse(getState(data)) as IAppState;
