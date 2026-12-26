import { randomUUID } from "node:crypto";
import type { Document } from "mongodb";
import { db } from "../../config/db.js";
import { env } from "../../config/env.js";
import { stripe } from "../../config/stripe.js";
import type { Role } from "../../middlewares/auth.js";
import { ApiError } from "../../utils/ApiError.js";
import { toObjectId } from "../../utils/objectId.js";
import { notify } from "../notifications/notification.service.js";

type Session = Awaited<ReturnType<typeof stripe.checkout.sessions.retrieve>>;
const bookings = () => db.collection("bookings");
const transactions = () => db.collection("transactions");

export async function checkout(bookingId: string, userId: string, email: string) {
    const booking = await bookings().findOne({ _id: toObjectId(bookingId), customerId: toObjectId(userId) });
    if (!booking) throw new ApiError(404, "Booking not found");
    if (booking.status !== "completed") throw new ApiError(409, "Payment opens after the event is completed");
    if (booking.paymentStatus === "paid") throw new ApiError(409, "Already paid");

    // Reuse an open session so one booking never has two active payments
    const previous = await transactions().find({ bookingId: booking._id }).sort({ createdAt: -1 }).toArray();
    if (previous[0]) {
        const old = await stripe.checkout.sessions.retrieve(previous[0].sessionId);
        if (old.status === "open") return old.url;
        if (old.payment_status === "paid") {
            await fulfil(old);
            throw new ApiError(409, "Already paid");
        }
    }

    const session = await stripe.checkout.sessions.create(
        {
            mode: "payment",
            customer_email: email,
            line_items: [
                {
                    quantity: 1,
                    price_data: {
                        currency: "bdt",
                        unit_amount: Math.round(booking.totalAmount * 100),
                        product_data: { name: booking.packageSnapshot.name },
                    },
                },
            ],
            metadata: { bookingId, customerId: userId },
            success_url: `${env.clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${env.clientUrl}/payment/cancel`,
        },
        { idempotencyKey: `${bookingId}-${previous.length}` },
    );

    await transactions().updateOne(
        { sessionId: session.id },
        {
            $setOnInsert: {
                transactionId: `TXN-${randomUUID()}`,
                bookingId: booking._id,
                customerId: booking.customerId,
                managerId: booking.managerId,
                amount: booking.totalAmount,
                method: "stripe",
                status: "pending",
                createdAt: new Date(),
            },
        },
        { upsert: true },
    );
    return session.url;
}

// Called by the webhook and the verify route, safe to run many times
export async function fulfil(session: Session) {
    if (session.payment_status !== "paid") return false;
    const tx = await transactions().findOne({ sessionId: session.id });
    if (!tx) throw new ApiError(404, "Transaction not found");
    if (session.amount_total !== Math.round(tx.amount * 100)) throw new ApiError(400, "Amount mismatch");

    const booking = await bookings().findOneAndUpdate(
        { _id: tx.bookingId, paymentStatus: { $ne: "paid" } },
        { $set: { paymentStatus: "paid", paidSessionId: session.id, paidAt: new Date() } },
    );
    if (!booking) {
        const current = await bookings().findOne({ _id: tx.bookingId });
        if (current?.paidSessionId !== session.id) return false;
    }
    await transactions().updateOne({ _id: tx._id }, { $set: { status: "paid" } });
    if (booking) {
        await notify(booking.customerId, `Payment successful for ${booking.packageSnapshot.name}`);
        await notify(booking.managerId, `Payment received for ${booking.packageSnapshot.name}`);
    }
    return true;
}

export async function verify(sessionId: string, userId: string) {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.metadata?.customerId !== userId) throw new ApiError(404, "Payment not found");
    return fulfil(session);
}

export const markFailed = (sessionId: string) =>
    transactions().updateOne({ sessionId, status: "pending" }, { $set: { status: "failed" } });

export function history(user: { id: string; role: Role }) {
    const filter: Document =
        user.role === "admin" ? {} : { [user.role === "manager" ? "managerId" : "customerId"]: toObjectId(user.id) };
    return transactions()
        .aggregate([
            { $match: filter },
            { $sort: { createdAt: -1 } },
            { $lookup: { from: "bookings", localField: "bookingId", foreignField: "_id", as: "booking" } },
            { $lookup: { from: "user", localField: "customerId", foreignField: "_id", as: "customer" } },
            { $set: { packageName: { $first: "$booking.packageSnapshot.name" }, customerName: { $first: "$customer.name" } } },
            { $unset: ["booking", "customer"] },
        ])
        .toArray();
}