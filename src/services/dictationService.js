/**
 * dictationService.js
 * Firestore CRUD for the `dictations` collection + audio upload to Firebase Storage.
 * Eden Melodies — AI Medical Dictation Assistant
 */

import { db, storage } from '../firebase';
import {
  collection,
  addDoc,
  updateDoc,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

const DICTATIONS_COLLECTION = 'dictations';

/**
 * Save a new dictation document.
 * @param {Object} data — dictation payload (userId, rawText, processedText, etc.)
 * @returns {Promise<string>} — the new document ID
 */
export async function saveDictation(data) {
  try {
    const docRef = await addDoc(collection(db, DICTATIONS_COLLECTION), {
      ...data,
      status: data.status || 'draft',
      archived: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    console.error('[dictationService] saveDictation error:', error);
    throw error;
  }
}

/**
 * Update an existing dictation document.
 * @param {string} id — document ID
 * @param {Object} data — fields to merge-update
 */
export async function updateDictation(id, data) {
  try {
    const docRef = doc(db, DICTATIONS_COLLECTION, id);
    await updateDoc(docRef, {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('[dictationService] updateDictation error:', error);
    throw error;
  }
}

/**
 * Get a single dictation by ID.
 * @param {string} id
 * @returns {Promise<Object|null>}
 */
export async function getDictation(id) {
  try {
    const docRef = doc(db, DICTATIONS_COLLECTION, id);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() };
  } catch (error) {
    console.error('[dictationService] getDictation error:', error);
    throw error;
  }
}

/**
 * Query dictations for a specific user with optional filters.
 * @param {string} userId
 * @param {Object} [filters]
 * @param {string}  [filters.status]      — e.g. 'draft', 'finalized'
 * @param {string}  [filters.department]   — department key
 * @param {Date}    [filters.startDate]    — createdAt >= startDate
 * @param {Date}    [filters.endDate]      — createdAt <= endDate
 * @param {number}  [filters.maxResults]   — cap number of results (default 50)
 * @returns {Promise<Array<Object>>}
 */
export async function getUserDictations(userId, filters = {}) {
  try {
    const constraints = [
      where('userId', '==', userId),
      where('archived', '==', false),
    ];

    if (filters.status) {
      constraints.push(where('status', '==', filters.status));
    }

    if (filters.department) {
      constraints.push(where('department', '==', filters.department));
    }

    if (filters.startDate) {
      constraints.push(where('createdAt', '>=', filters.startDate));
    }

    if (filters.endDate) {
      constraints.push(where('createdAt', '<=', filters.endDate));
    }

    constraints.push(orderBy('createdAt', 'desc'));
    constraints.push(limit(filters.maxResults || 50));

    const q = query(collection(db, DICTATIONS_COLLECTION), ...constraints);
    const snapshot = await getDocs(q);

    return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (error) {
    console.error('[dictationService] getUserDictations error:', error);
    throw error;
  }
}

/**
 * Finalize a dictation — locks it from further edits.
 * @param {string} id
 * @param {string} userId — the user finalizing (for audit trail)
 */
export async function finalizeDictation(id, userId) {
  try {
    const docRef = doc(db, DICTATIONS_COLLECTION, id);
    await updateDoc(docRef, {
      status: 'finalized',
      finalizedAt: serverTimestamp(),
      finalizedBy: userId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('[dictationService] finalizeDictation error:', error);
    throw error;
  }
}

/**
 * Soft-delete a dictation by marking it as archived.
 * @param {string} id
 */
export async function archiveDictation(id) {
  try {
    const docRef = doc(db, DICTATIONS_COLLECTION, id);
    await updateDoc(docRef, {
      archived: true,
      archivedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('[dictationService] archiveDictation error:', error);
    throw error;
  }
}

/**
 * Aggregate statistics for a user's dictations.
 * @param {string} userId
 * @returns {Promise<Object>} — { total, thisMonth, avgDurationSec }
 */
export async function getDictationStats(userId) {
  try {
    // Fetch all non-archived dictations for the user
    const q = query(
      collection(db, DICTATIONS_COLLECTION),
      where('userId', '==', userId),
      where('archived', '==', false)
    );
    const snapshot = await getDocs(q);
    const docs = snapshot.docs.map((d) => d.data());

    const total = docs.length;

    // This-month boundary
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    let thisMonth = 0;
    let totalDuration = 0;
    let durationCount = 0;

    docs.forEach((d) => {
      // createdAt may be a Firestore Timestamp
      const created = d.createdAt?.toDate ? d.createdAt.toDate() : new Date(d.createdAt);
      if (created >= monthStart) {
        thisMonth++;
      }
      if (typeof d.durationSec === 'number' && d.durationSec > 0) {
        totalDuration += d.durationSec;
        durationCount++;
      }
    });

    const avgDurationSec = durationCount > 0 ? Math.round(totalDuration / durationCount) : 0;

    return { total, thisMonth, avgDurationSec };
  } catch (error) {
    console.error('[dictationService] getDictationStats error:', error);
    throw error;
  }
}

/**
 * Upload an audio blob to Firebase Storage and return the download URL.
 * Path: dictations/{userId}/{timestamp}.webm
 * @param {string} userId
 * @param {Blob} audioBlob
 * @returns {Promise<string>} — public download URL
 */
export async function uploadAudio(userId, audioBlob) {
  try {
    const timestamp = Date.now();
    const storagePath = `dictations/${userId}/${timestamp}.webm`;
    const storageRef = ref(storage, storagePath);

    const metadata = {
      contentType: 'audio/webm',
      customMetadata: {
        userId,
        uploadedAt: new Date().toISOString(),
      },
    };

    await uploadBytes(storageRef, audioBlob, metadata);
    const downloadURL = await getDownloadURL(storageRef);
    return downloadURL;
  } catch (error) {
    console.error('[dictationService] uploadAudio error:', error);
    throw error;
  }
}
