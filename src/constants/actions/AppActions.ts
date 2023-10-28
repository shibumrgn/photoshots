import { IUser } from "@/interfaces/IUser";
import axios from "axios";
import { API } from "../API";

export const loginWithGoogle = (user: IUser) => {
    return axios.post(API.GOOGLE_LOGIN, {user});
}