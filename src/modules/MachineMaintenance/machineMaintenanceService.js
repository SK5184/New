// machineMaintenanceService.js
// Firestore service for Central Machine Maintenance Module (ISO 15189:2022 §6.4.6)

import { db } from "../../firebase";
import {
  collection, addDoc, getDocs, doc, deleteDoc, updateDoc, query, where, orderBy, serverTimestamp
} from "firebase/firestore";

// Seed default tasks list
export const DEFAULT_MAINTENANCE_TASKS = [
  { name: "Clean the Exterior surface", frequency: "Daily" },
  { name: "Clean the system & printer", frequency: "Daily" },
  { name: "Clean the solvent loading area", frequency: "Daily" },
  { name: "Empty & flush the waste container", frequency: "Daily" },
  { name: "Check the solvent level & update", frequency: "Daily" },
  { name: "Check the auto sampler (If any leak)", frequency: "Daily" },
  { name: "Check the column (If any leak)", frequency: "Daily" },
  { name: "Check the flow rate/pressure", frequency: "Daily" },
  { name: "Check the online signal", frequency: "Daily" },
  { name: "Check the column temperature (36°C)", frequency: "Daily" },
  { name: "Perform tube & Column washing", frequency: "Daily" },
  { name: "Check the detector setting", frequency: "Daily" },
  { name: "Deep clean exterior & calibration check", frequency: "Monthly" },
  { name: "Validate tubing alignment", frequency: "Monthly" },
  { name: "Empty, flush & sterilize waste container", frequency: "Monthly" },
  { name: "Verify detector settings with standard calibrators", frequency: "Monthly" },
  { name: "Post-maintenance diagnostics validation run", frequency: "After Maintenance" }
];

// Load tasks configured for an equipment
export const loadTasksMaster = async (equipmentId) => {
  try {
    const q = query(
      collection(db, "maintenanceTasksMaster"),
      where("equipmentId", "==", equipmentId)
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) {
    console.error("Error loading maintenance tasks master:", e);
    throw e;
  }
};

// Add task to master
export const saveTaskMasterItem = async (equipmentId, taskName, frequency) => {
  try {
    const payload = {
      equipmentId,
      taskName,
      frequency,
      status: "Active",
      createdAt: new Date().toISOString()
    };
    const docRef = await addDoc(collection(db, "maintenanceTasksMaster"), payload);
    return { id: docRef.id, ...payload };
  } catch (e) {
    console.error("Error saving task master item:", e);
    throw e;
  }
};

// Seed default tasks for equipment
export const seedDefaultTasks = async (equipmentId) => {
  try {
    const promises = DEFAULT_MAINTENANCE_TASKS.map(t =>
      saveTaskMasterItem(equipmentId, t.name, t.frequency)
    );
    return await Promise.all(promises);
  } catch (e) {
    console.error("Error seeding default maintenance tasks:", e);
    throw e;
  }
};

// Delete task from master
export const deleteTaskMasterItem = async (taskId) => {
  try {
    const ref = doc(db, "maintenanceTasksMaster", taskId);
    await deleteDoc(ref);
  } catch (e) {
    console.error("Error deleting task master item:", e);
    throw e;
  }
};

// Save a completed maintenance run checklist
export const saveMaintenanceRun = async (runData) => {
  try {
    const payload = {
      ...runData,
      status: "Pending Verification",
      loggedAt: new Date().toISOString(),
      createdAt: serverTimestamp()
    };
    const docRef = await addDoc(collection(db, "maintenanceRunLogs"), payload);
    return { id: docRef.id, ...payload };
  } catch (e) {
    console.error("Error saving maintenance run log:", e);
    throw e;
  }
};

// Load maintenance runs
export const loadMaintenanceRuns = async (department, equipmentId) => {
  try {
    let q = collection(db, "maintenanceRunLogs");
    if (department && equipmentId) {
      q = query(q, where("department", "==", department), where("equipmentId", "==", equipmentId));
    } else if (department) {
      q = query(q, where("department", "==", department));
    } else if (equipmentId) {
      q = query(q, where("equipmentId", "==", equipmentId));
    }
    const snap = await getDocs(query(q, orderBy("loggedAt", "desc")));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) {
    console.error("Error loading maintenance run logs:", e);
    // Fallback: query without order by first in case index is creating issues
    try {
      const snap = await getDocs(q);
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => new Date(b.loggedAt) - new Date(a.loggedAt));
      return list;
    } catch (err) {
      throw err;
    }
  }
};

// Biomedical Verification
export const verifyRunLog = async (logId, userName) => {
  try {
    const ref = doc(db, "maintenanceRunLogs", logId);
    const updatePayload = {
      status: "Verified",
      verifiedBy: userName,
      verifiedAt: new Date().toISOString()
    };
    await updateDoc(ref, updatePayload);
    return updatePayload;
  } catch (e) {
    console.error("Error verifying run log:", e);
    throw e;
  }
};

// Quality Monthly Verification
export const qualityVerifyRunLog = async (logId, userName) => {
  try {
    const ref = doc(db, "maintenanceRunLogs", logId);
    const updatePayload = {
      status: "Quality Verified",
      qualityVerifiedBy: userName,
      qualityVerifiedAt: new Date().toISOString()
    };
    await updateDoc(ref, updatePayload);
    return updatePayload;
  } catch (e) {
    console.error("Error performing Quality verification on run log:", e);
    throw e;
  }
};
