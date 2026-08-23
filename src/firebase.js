import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyC3nF5_C00gj0FSMniycX0hEyAcSBqsvUo",
  authDomain: "sistcap-2514c.firebaseapp.com",
  projectId: "sistcap-2514c",
  storageBucket: "sistcap-2514c.firebasestorage.app",
  messagingSenderId: "893242267365",
  appId: "1:893242267365:web:something"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
