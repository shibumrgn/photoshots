"use client";
import { InitialAppState } from "@/constants/InitialAppState";
import { AppAction, AppReducer } from "@/constants/reducers/AppReducer";
import { IAppState } from "@/interfaces/IAppState";
import { Dispatch, createContext, useContext, useReducer } from "react";
import React from "react";

export const AppContext = createContext<{
  state: IAppState;
  dispatch: Dispatch<AppAction>;
}>({ state: InitialAppState, dispatch: () => null });

interface IProps {
  children: React.ReactNode;
}

export function AppContextProvider({ children }: IProps) {
  const [state, dispatch] = useReducer(AppReducer, InitialAppState);
  return (
    <AppContext.Provider value={{ state, dispatch }}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
    return useContext(AppContext);
}
