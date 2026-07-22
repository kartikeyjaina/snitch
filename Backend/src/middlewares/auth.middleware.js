import jwt from "jsonwebtoken";
import { config } from "../config/config.js";
import userModel from "../models/user.model.js";

async function verifyUser(req) {
    const token = req.cookies.token;

    if (!token) {
        return null;
    }

    const decoded = jwt.verify(token, config.JWT_SECRET);

    return await userModel.findById(decoded.id);
}

export async function authenticateUser(req,res,next){

    const user = await verifyUser(req);

    if(!user){
        return res.status(401).json({
            message:"Unauthorized"
        });
    }

    req.user=user;

    next();
}

export async function authenticateSeller(req,res,next){

    const user = await verifyUser(req);

    if(!user){
        return res.status(401).json({
            message:"Unauthorized"
        });
    }

    if(user.role!=="seller"){
        return res.status(403).json({
            message:"Forbidden"
        });
    }

    req.user=user;

    next();
}