import axios from "axios";
import retryRateLimitedRequest from "./retryRateLimitedRequest";

const API = axios.create({
    baseURL: "/api",
    withCredentials: true,
});

export const registerUser = (data) => {
    return API.post("/auth/register", data);
};

export const sendVerificationOtp = (email) => {
    return API.post("/auth/send-otp", { email });
};

export const loginUser = (data) => {
    return API.post("/auth/login", data);
};

export const logoutUser = () => {
    return API.post("/auth/logout");
};

export const getCurrentUser = () => {
    return retryRateLimitedRequest(() => API.get("/auth/me"));
};
