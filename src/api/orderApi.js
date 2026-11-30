import { apiRequest } from "./client";

export function createOrder(payload) {
    return apiRequest("/api/orders", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}