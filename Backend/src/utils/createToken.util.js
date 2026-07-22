import jwt from "jsonwebtoken";
import { config } from "../config/config.js";

export function createToken(user) {
    return jwt.sign(
        {
            id: user._id,
        },
        config.JWT_SECRET,
        {
            issuer: "snitch-api",
            audience: "snitch-client",
            expiresIn: "7d",
        }
    );
}