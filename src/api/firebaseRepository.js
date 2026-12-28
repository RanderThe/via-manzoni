import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  setDoc,
} from 'firebase/firestore';
import { db } from './firebase';

export const getCollection = async (collectionName) => {
  const snapshot = await getDocs(collection(db, collectionName));
  return snapshot.docs.map((item) => ({ ...item.data(), id: item.id }));
};

export const getDocByIDFirebase = async (collectionName, docID) => {
  const snapshot = await getDoc(doc(db, collectionName, docID));
  return snapshot.exists() ? snapshot.data() : null;
};

export const postDoc = (collectionName, docID, object) =>
  setDoc(doc(db, collectionName, docID), object);

export const replaceDoc = (collectionName, docID, object) =>
  setDoc(doc(db, collectionName, docID), object);

export const createDocIfNotExists = (collectionName, docID, object) =>
  runTransaction(db, async (transaction) => {
    const reference = doc(db, collectionName, docID);
    const snapshot = await transaction.get(reference);
    if (snapshot.exists()) return false;
    transaction.set(reference, object);
    return true;
  });

export const removeDoc = (collectionName, docID) =>
  deleteDoc(doc(db, collectionName, docID));

export const updtDoc = (collectionName, docID, object) =>
  setDoc(doc(db, collectionName, docID), object, { merge: true });
