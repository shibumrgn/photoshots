import { useAppContext } from '@/contexts/AppContextProvider'
import { IAppState } from '@/interfaces/IAppState';
import { useEffect, useState } from 'react'

const useSelector = (fn: any) => {

    const {state} = useAppContext();

    const [appState, setAppState] = useState<IAppState>();

    useEffect(() => {
        setAppState(state);
    }, [state])
    

  return fn(appState);
}

export default useSelector