import axios from "axios";

const api = axios.create({
    baseURL: "https://api.kiyalearningtestseries.com/api/v1",
    timeout: 30000,
    headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
    },
});

export default api;
