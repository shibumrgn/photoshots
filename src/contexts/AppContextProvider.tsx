"use client";
import { InitialAppState } from "@/constants/InitialAppState";
import { AppReducer } from "@/constants/reducers/AppReducer";
import { IAppState } from "@/interfaces/IAppState";
import { Dispatch, createContext, useContext, useReducer } from "react";
import React from "react";

type ActionType = {
    type: string;
    payload: any
};

export const AppContext = createContext<{
    state: IAppState;
    dispatch: Dispatch<ActionType>;
  }>({ state: InitialAppState, dispatch: () => null});

export function AppContextProvider({ children }: any) {

    const [state, dispatch] = useReducer(AppReducer, InitialAppState);
    return (
        <AppContext.Provider value={{state, dispatch}}>
            {children}
        </AppContext.Provider>
    );
}

export function useAppContext() {
    return useContext(AppContext);
}