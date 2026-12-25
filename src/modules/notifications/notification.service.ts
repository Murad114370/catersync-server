import { ObjectId } from "mongodb";
import { db } from "../../config/db.js";

const notifications = () => db.collection("notifications");

export const notify = (userId: ObjectId, message: string) =>
  notifications().insertOne({ userId, message, isRead: false, createdAt: new Date() });

export const listFor = (userId: string) =>
  notifications().find({ userId: new ObjectId(userId) }).sort({ createdAt: -1 }).limit(20).toArray();

export const markRead = (userId: string) =>
  notifications().updateMany({ userId: new ObjectId(userId) }, { $set: { isRead: true } });