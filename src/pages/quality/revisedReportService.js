// revisedReportService.js
import { db } from "../../firebase";
import { 
  collection, addDoc, getDocs, doc, getDoc, 
  updateDoc, query, where, orderBy, serverTimestamp 
} from "firebase/firestore";

// Helper to check next revision number (e.g. LAB-2026-001245 -> LAB-2026-001245-R1)
export const getNextRevisionNumber = async (originalReportNumber) => {
  try {
    const colRef = collection(db, "revisedReports");
    const q = query(colRef, where("originalReportNumber", "==", originalReportNumber));
    const snap = await getDocs(q);
    const count = snap.size;
    return `${originalReportNumber}-R${count + 1}`;
  } catch (err) {
    console.error("Error getting next revision number:", err);
    return `${originalReportNumber}-R1`;
  }
};

// Create a new revised report request
export const createRevisionRequest = async (requestData) => {
  const newReportNo = await getNextRevisionNumber(requestData.originalReportNumber);
  
  const docPayload = {
    ...requestData,
    newReportNumber: newReportNo,
    status: "Pending Authorization",
    createdAt: serverTimestamp(),
    revisionDate: "",
    authorizedBy: "",
    notifiedPerson: "",
    notificationDate: "",
    notificationMethod: ""
  };

  const docRef = await addDoc(collection(db, "revisedReports"), docPayload);
  
  // Log to Audit Trail
  await addDoc(collection(db, "revisionAuditTrail"), {
    reportId: docRef.id,
    action: "Request Created",
    performedBy: requestData.revisedBy,
    timestamp: serverTimestamp(),
    details: {
      originalResult: requestData.originalResult,
      revisedResult: requestData.revisedResult,
      reason: requestData.reason,
      newReportNumber: newReportNo
    }
  });

  return docRef.id;
};

// Authorize a pending request
export const authorizeRevision = async (reportId, authorizerName) => {
  const docRef = doc(db, "revisedReports", reportId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) throw new Error("Revised report record not found");

  const data = snap.data();

  await updateDoc(docRef, {
    status: "Authorized",
    authorizedBy: authorizerName,
    revisionDate: new Date().toISOString()
  });

  // Log to Audit Trail
  await addDoc(collection(db, "revisionAuditTrail"), {
    reportId: reportId,
    action: "Authorized",
    performedBy: authorizerName,
    timestamp: serverTimestamp(),
    details: {
      originalReportNumber: data.originalReportNumber,
      newReportNumber: data.newReportNumber,
      reason: data.reason
    }
  });
};

// Log clinician/user notification (changes status to Closed)
export const logRevisionNotification = async (reportId, notificationData) => {
  const docRef = doc(db, "revisedReports", reportId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) throw new Error("Revised report record not found");

  const data = snap.data();

  // 1. Add notification doc
  await addDoc(collection(db, "notifications"), {
    reportId,
    recipient: notificationData.recipient,
    method: notificationData.method,
    dateTime: notificationData.dateTime,
    loggedBy: notificationData.loggedBy,
    timestamp: serverTimestamp()
  });

  // 2. Update status to Closed
  await updateDoc(docRef, {
    status: "Closed",
    notifiedPerson: notificationData.recipient,
    notificationDate: notificationData.dateTime,
    notificationMethod: notificationData.method
  });

  // 3. Log to Audit Trail
  await addDoc(collection(db, "revisionAuditTrail"), {
    reportId: reportId,
    action: "Closed",
    performedBy: notificationData.loggedBy,
    timestamp: serverTimestamp(),
    details: {
      notifiedPerson: notificationData.recipient,
      notificationMethod: notificationData.method,
      notificationDate: notificationData.dateTime
    }
  });
};

// Fetch revisions filtered by department if specified
export const getRevisedReports = async (department) => {
  try {
    const colRef = collection(db, "revisedReports");
    let q = colRef;
    if (department && department !== "All") {
      q = query(colRef, where("department", "==", department));
    }
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.error("Error loading revised reports:", err);
    return [];
  }
};

// Fetch audit trail logs
export const getRevisionAuditTrail = async () => {
  try {
    const colRef = collection(db, "revisionAuditTrail");
    const snap = await getDocs(colRef);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.error("Error loading revision audit trail:", err);
    return [];
  }
};
