import * as functions from "firebase-functions/v1";
import * as admin from "firebase-admin";
import fetch from "node-fetch";
admin.initializeApp();

export const notifyOrderAccepted = functions.firestore
  .document("orders/{orderId}")
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();

    if (before.status !== after.status && ["confirmed", "processing"].includes(after.status)) {
      const userId = after.customerId;
      const userDoc = await admin.firestore().collection("users").doc(userId).get();
      const expoPushToken = userDoc.data()?.expoPushToken;

      if (expoPushToken) {
        await fetch("https://exp.host/--/api/v2/push/send", {
          method: "POST",
          headers: {"Content-Type": "application/json"},
          body: JSON.stringify({
            to: expoPushToken,
            title: "Order Accepted!",
            body: `Your order from ${after.merchantName || "the merchant"} has been accepted!`,
            data: {orderId: context.params.orderId},
          }),
        });
      }
    }
  });
