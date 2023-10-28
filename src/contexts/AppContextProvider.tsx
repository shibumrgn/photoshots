"use client";
import { InitialAppState } from "@/constants/InitialAppState";
import { AppReducer } from "@/constants/reducers/AppReducer";
import { IAppState } from "@/interfaces/IAppState";
import axios, { Axios, AxiosInstance } from "axios";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Dispatch, createContext, useContext, useEffect, useReducer } from "react";
import React, { useState } from "react";
import { v4 as uuidv4 } from 'uuid';

type ActionType = {
    type: string;
    payload: any
};

export const AppContext = createContext<{
    state: IAppState;
    dispatch: Dispatch<ActionType>;
  }>({ state: InitialAppState, dispatch: () => null});

export function AppContextProvider({ children }: any) {

    const router = useRouter();
    const pathName = usePathname();
    const searchParams = useSearchParams()

    const [state, dispatch] = useReducer(AppReducer, InitialAppState);

    useEffect(() => {
        axios.interceptors.request.use(request => {
            request.headers.Authorization = uuidv4();
            return request;
        }, async (error) => {

        })
    }, [state?.session])
    

    useEffect(() => {
        if(!state.session) {
            if(pathName !== "/auth") {
                router.push('/auth');
            }
        } else if(searchParams?.has('url')) {
            router.push(searchParams?.get('url') as string)
        } else if(pathName === '/auth') {
            router.push('/');
        }
    }, [
        state,
        router,
        pathName,
        searchParams
    ]);
    


    return (
        <AppContext.Provider value={{state, dispatch}}>
            {children}
        </AppContext.Provider>
    );
}

export function useAppContext() {
    return useContext(AppContext);
}