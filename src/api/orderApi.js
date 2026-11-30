import { apiRequest } from "./client";

export function createOrder(payload) {
    return apiRequest("/api/v1/orders/create", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}