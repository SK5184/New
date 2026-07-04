/**
 * templateService.js
 * Firestore CRUD for the `dictationTemplates` collection.
 * Eden Melodies — AI Medical Dictation Assistant
 */

import { db } from '../firebase';
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';

const TEMPLATES_COLLECTION = 'dictationTemplates';

/**
 * Save a new dictation template.
 * @param {Object} data
 * @param {string} data.name         — template display name
 * @param {string} data.department   — associated department
 * @param {string} data.content      — template body text with placeholders
 * @param {string} [data.description]
 * @param {string[]} [data.fields]   — list of placeholder field names
 * @param {string} [data.createdBy]  — userId of creator
 * @returns {Promise<string>} — new document ID
 */
export async function saveTemplate(data) {
  try {
    const docRef = await addDoc(collection(db, TEMPLATES_COLLECTION), {
      name: data.name,
      department: data.department || 'general',
      content: data.content || '',
      description: data.description || '',
      fields: data.fields || [],
      createdBy: data.createdBy || null,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    console.error('[templateService] saveTemplate error:', error);
    throw error;
  }
}

/**
 * Get all templates for a department, ordered by name.
 * If no department is specified, returns all active templates.
 * @param {string} [department]
 * @returns {Promise<Array<Object>>}
 */
export async function getTemplates(department) {
  try {
    const constraints = [where('active', '==', true)];

    if (department) {
      constraints.push(where('department', '==', department));
    }

    constraints.push(orderBy('name', 'asc'));

    const q = query(collection(db, TEMPLATES_COLLECTION), ...constraints);
    const snapshot = await getDocs(q);

    return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (error) {
    console.error('[templateService] getTemplates error:', error);
    throw error;
  }
}

/**
 * Get a single template by ID.
 * @param {string} id
 * @returns {Promise<Object|null>}
 */
export async function getTemplate(id) {
  try {
    const docRef = doc(db, TEMPLATES_COLLECTION, id);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() };
  } catch (error) {
    console.error('[templateService] getTemplate error:', error);
    throw error;
  }
}

/**
 * Update an existing template.
 * @param {string} id
 * @param {Object} data — partial fields to update
 */
export async function updateTemplate(id, data) {
  try {
    const docRef = doc(db, TEMPLATES_COLLECTION, id);
    await updateDoc(docRef, {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('[templateService] updateTemplate error:', error);
    throw error;
  }
}

/**
 * Delete a template (soft delete — marks as inactive).
 * @param {string} id
 */
export async function deleteTemplate(id) {
  try {
    const docRef = doc(db, TEMPLATES_COLLECTION, id);
    await updateDoc(docRef, {
      active: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('[templateService] deleteTemplate error:', error);
    throw error;
  }
}
