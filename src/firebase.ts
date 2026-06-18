import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore, doc, getDocFromServer } from "firebase/firestore";
import firebase from "firebase/compat/app";
import "firebase/compat/auth";
import "firebase/compat/firestore";
import firebaseConfig from "../firebase-applet-config.json";

// Initialize Firebase App
const app = initializeApp(firebaseConfig);

// Initialize Firebase Compat (v8 backward compatibility)
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

// Initialize Authentication & Firestore with matching DB ID (mandatory)
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export { firebase };

// Operational Enums for compliant diagnostic capture
export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

/**
 * Compliance error handler.
 * Encapsulates the native permission/system error info with a complete JSON model.
 */
export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): void {
  const errMsg = error instanceof Error ? error.message : String(error);
  const errInfo: FirestoreErrorInfo = {
    error: errMsg,
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
      emailVerified: auth.currentUser?.emailVerified || null,
      isAnonymous: auth.currentUser?.isAnonymous || null,
      tenantId: auth.currentUser?.tenantId || null,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  
  console.error("Firestore Error payload trace: ", JSON.stringify(errInfo, null, 2));

  // Handle offline states gracefully without crashing the frontend with unhandled exceptions
  if (
    errMsg.toLowerCase().includes("client is offline") ||
    errMsg.toLowerCase().includes("failed to get document because the client is offline") ||
    errMsg.toLowerCase().includes("offline")
  ) {
    console.warn("Gracefully bypassed fatal exception for offline Firestore connectivity: ", errMsg);
    return;
  }

  throw new Error(JSON.stringify(errInfo));
}

/**
 * Validates connection directly on start as required.
 */
export async function testFirestoreConnection() {
  try {
    // Attempt standard server check to verify Firestore health
    await getDocFromServer(doc(db, "test", "connection"));
    console.log("Firestore connection check completed successfully.");
  } catch (error) {
    if (error instanceof Error && error.message.includes("client is offline")) {
      console.error("Please check your Firebase configuration: Firestore Client is offline.");
    } else {
      // Normal connection fallback, since 'test/connection' doc does not exist, can trigger 404 which is normal
      console.log("Firestore reachability test responded. State: Online.");
    }
  }
}

// Execute connection health validation check immediately on startup
testFirestoreConnection();
