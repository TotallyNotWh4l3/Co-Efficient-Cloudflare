import { createMiddleware } from "hono/factory";
import { atLeast } from "../lib/permissions.js";

/** Use after authenticate. Checks the role in the active network. */
export const requireRole = (min) =>
    createMiddleware(async (c, next) => {
        if (!atLeast(c.get("access").role, min)) {
            return c.json({ message: "You do not have permission to perform this action." }, 403);
        }
        await next();
    });
