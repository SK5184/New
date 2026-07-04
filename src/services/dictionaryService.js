/**
 * dictionaryService.js
 * Firestore CRUD for the `medicalDictionaryCustom` collection.
 * Eden Melodies — AI Medical Dictation Assistant
 */

import { db } from '../firebase';
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDocs,
  query,
  where,
  orderBy,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';

const DICTIONARY_COLLECTION = 'medicalDictionaryCustom';

/**
 * Add a single custom medical term.
 * @param {Object} term
 * @param {string} term.term       — canonical display name (e.g. "Hemoglobin A1c")
 * @param {string[]} term.aliases  — acceptable alternative spellings / voice forms
 * @param {string} term.category   — e.g. "lab", "diagnosis", "medication"
 * @param {string} [term.scope]    — 'global' | 'department' | 'user'
 * @param {string} [term.department]
 * @param {string} [term.userId]
 * @returns {Promise<string>} — new document ID
 */
export async function addCustomTerm(term) {
  try {
    const docRef = await addDoc(collection(db, DICTIONARY_COLLECTION), {
      term: term.term,
      aliases: term.aliases || [],
      category: term.category || 'general',
      scope: term.scope || 'global',
      department: term.department || null,
      userId: term.userId || null,
      enabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    console.error('[dictionaryService] addCustomTerm error:', error);
    throw error;
  }
}

/**
 * Get custom terms filtered by scope / department / user.
 * @param {string} [scope]       — 'global' | 'department' | 'user'
 * @param {string} [department]  — required when scope === 'department'
 * @param {string} [userId]      — required when scope === 'user'
 * @returns {Promise<Array<Object>>}
 */
export async function getCustomTerms(scope, department, userId) {
  try {
    const constraints = [where('enabled', '==', true)];

    if (scope === 'global') {
      constraints.push(where('scope', '==', 'global'));
    } else if (scope === 'department' && department) {
      constraints.push(where('scope', 'in', ['global', 'department']));
      constraints.push(where('department', '==', department));
    } else if (scope === 'user' && userId) {
      // User scope: return global terms + terms created by this user
      // We do two queries and merge because Firestore doesn't support OR across fields
      const globalQ = query(
        collection(db, DICTIONARY_COLLECTION),
        where('enabled', '==', true),
        where('scope', '==', 'global'),
        orderBy('term')
      );
      const userQ = query(
        collection(db, DICTIONARY_COLLECTION),
        where('enabled', '==', true),
        where('userId', '==', userId),
        orderBy('term')
      );

      const [globalSnap, userSnap] = await Promise.all([
        getDocs(globalQ),
        getDocs(userQ),
      ]);

      const seen = new Set();
      const results = [];

      const addDocs = (snap) => {
        snap.docs.forEach((d) => {
          if (!seen.has(d.id)) {
            seen.add(d.id);
            results.push({ id: d.id, ...d.data() });
          }
        });
      };

      addDocs(globalSnap);
      addDocs(userSnap);

      results.sort((a, b) => (a.term || '').localeCompare(b.term || ''));
      return results;
    }

    constraints.push(orderBy('term'));

    const q = query(collection(db, DICTIONARY_COLLECTION), ...constraints);
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (error) {
    console.error('[dictionaryService] getCustomTerms error:', error);
    throw error;
  }
}

/**
 * Update an existing custom term.
 * @param {string} id
 * @param {Object} data — partial fields to update
 */
export async function updateCustomTerm(id, data) {
  try {
    const docRef = doc(db, DICTIONARY_COLLECTION, id);
    await updateDoc(docRef, {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('[dictionaryService] updateCustomTerm error:', error);
    throw error;
  }
}

/**
 * Delete a custom term (hard delete).
 * @param {string} id
 */
export async function deleteCustomTerm(id) {
  try {
    const docRef = doc(db, DICTIONARY_COLLECTION, id);
    await deleteDoc(docRef);
  } catch (error) {
    console.error('[dictionaryService] deleteCustomTerm error:', error);
    throw error;
  }
}

/**
 * Batch-import an array of term objects.
 * Firestore writeBatch supports up to 500 operations, so we chunk automatically.
 * @param {Array<Object>} terms — array of term objects (same shape as addCustomTerm input)
 * @returns {Promise<number>} — count of terms imported
 */
export async function importTerms(terms) {
  try {
    const BATCH_LIMIT = 500;
    let imported = 0;

    for (let i = 0; i < terms.length; i += BATCH_LIMIT) {
      const chunk = terms.slice(i, i + BATCH_LIMIT);
      const batch = writeBatch(db);

      chunk.forEach((term) => {
        const newDocRef = doc(collection(db, DICTIONARY_COLLECTION));
        batch.set(newDocRef, {
          term: term.term,
          aliases: term.aliases || [],
          category: term.category || 'general',
          scope: term.scope || 'global',
          department: term.department || null,
          userId: term.userId || null,
          enabled: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      await batch.commit();
      imported += chunk.length;
    }

    return imported;
  } catch (error) {
    console.error('[dictionaryService] importTerms error:', error);
    throw error;
  }
}

/**
 * Export all terms for a given scope (or all terms if no scope specified).
 * @param {string} [scope] — 'global' | 'department' | 'user', omit for everything
 * @returns {Promise<Array<Object>>}
 */
export async function exportTerms(scope) {
  try {
    let q;

    if (scope) {
      q = query(
        collection(db, DICTIONARY_COLLECTION),
        where('scope', '==', scope),
        where('enabled', '==', true),
        orderBy('term')
      );
    } else {
      q = query(
        collection(db, DICTIONARY_COLLECTION),
        where('enabled', '==', true),
        orderBy('term')
      );
    }

    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        term: data.term,
        aliases: data.aliases,
        category: data.category,
        scope: data.scope,
        department: data.department,
      };
    });
  } catch (error) {
    console.error('[dictionaryService] exportTerms error:', error);
    throw error;
  }
}
